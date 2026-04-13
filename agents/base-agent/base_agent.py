"""
BaseAgent — Shared base class for all Casper micro-agents.

Every micro-agent inherits from BaseAgent and gets:
- self.orchestration_client: Orchestration V2 wrapper (LLM calls with data masking)
- self.sap_adapter: Dual-path log access (Cloud ALM → RFC fallback) + ECC/S4 protocol adapter
- self.vector_store: HANA Cloud Vector Engine for RAG (knowledge base search)
- self.config: Tenant-specific agent configuration
- self.execute(incident): Abstract method each agent implements
- self.report_status(status, details): Push execution trace back to orchestrator
"""

import os
import json
import time
import logging
from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional
from dataclasses import dataclass, field

logger = logging.getLogger(__name__)


@dataclass
class ToolCall:
    """Record of a tool invocation by the agent."""
    name: str
    params: Dict[str, Any]
    result: Any = None
    duration_ms: int = 0
    error: Optional[str] = None


@dataclass
class AgentResult:
    """Standardized result returned by every agent."""
    root_cause: Optional[str] = None
    recommendation: Optional[str] = None
    business_impact: Optional[Dict[str, Any]] = None
    affected_objects: Optional[Dict[str, Any]] = None
    confidence: float = 0.0
    tools_called: List[ToolCall] = field(default_factory=list)
    llm_model: str = ""
    tokens_used: int = 0
    raw_output: Optional[str] = None


class BaseAgent(ABC):
    """
    Base class for all Casper micro-agents.
    Deployed as Docker containers on SAP AI Core Serving.
    """

    def __init__(self, agent_id: str, agent_name: str, default_model: str = "claude-sonnet"):
        self.agent_id = agent_id
        self.agent_name = agent_name
        self.default_model = default_model
        self.tools_called: List[ToolCall] = []
        self.total_tokens = 0

        # Initialize clients (lazy — connected on first use)
        self._orchestration_client = None
        self._sap_adapter = None
        self._vector_store = None

        logger.info(f"[{self.agent_id}] Agent initialized")

    # ---- Abstract method — every agent implements this ----

    @abstractmethod
    async def execute(self, context: Dict[str, Any]) -> AgentResult:
        """
        Execute the agent's primary task.

        Args:
            context: Dict containing:
                - tenant_id: str
                - system_id: str
                - incident_id: str
                - flow_type: 'TopDown' | 'BottomUp'
                - domain: str (from triage)
                - Additional context from orchestrator

        Returns:
            AgentResult with root cause, recommendation, and business impact
        """
        pass

    # ---- LLM Access (via Orchestration V2) ----

    async def call_llm(
        self,
        system_prompt: str,
        user_message: str,
        model: Optional[str] = None,
        temperature: float = 0.3,
        max_tokens: int = 4096
    ) -> str:
        """
        Call LLM via SAP AI Core Orchestration Service V2.
        Includes automatic data masking and content filtering.
        """
        model = model or self.default_model
        logger.info(f"[{self.agent_id}] Calling LLM ({model}): {user_message[:100]}...")

        try:
            # In production, use gen_ai_hub orchestration client
            from gen_ai_hub.orchestration import OrchestrationClient
            from gen_ai_hub.orchestration.models import (
                OrchestrationConfig, LLMModuleConfig,
                TemplatingModuleConfig, MaskingModuleConfig,
                FilteringModuleConfig, Template, Message
            )

            client = OrchestrationClient()

            config = OrchestrationConfig(
                llm=LLMModuleConfig(
                    model_name=self._resolve_model_name(model),
                    model_params={"max_tokens": max_tokens, "temperature": temperature}
                ),
                templating=TemplatingModuleConfig(
                    template=Template(messages=[
                        Message(role="system", content=system_prompt),
                        Message(role="user", content="{{?user_message}}")
                    ])
                ),
                masking=MaskingModuleConfig(
                    masking_providers=[{
                        "type": "sap_data_privacy_integration",
                        "method": "pseudonymization",
                        "entities": [
                            {"type": "profile-person"},
                            {"type": "profile-org"},
                            {"type": "profile-email"},
                            {"type": "profile-phone"}
                        ]
                    }]
                )
            )

            response = client.run(
                config=config,
                input_params={"user_message": user_message}
            )

            content = response.orchestration_result.choices[0].message.content
            self.total_tokens += response.orchestration_result.usage.total_tokens

            return content

        except ImportError:
            # Fallback for development without gen_ai_hub SDK
            logger.warning(f"[{self.agent_id}] gen_ai_hub not available, using mock LLM")
            return f"[Mock LLM ({model})]: Analysis of input data complete. This is a development placeholder."

    # ---- SAP System Access ----

    async def read_sap_logs(
        self,
        tenant_id: str,
        system_id: str,
        log_type: str,
        filters: Optional[Dict] = None
    ) -> List[Dict]:
        """
        Read SAP system logs via dual-path access.
        Tries Cloud ALM first, falls back to RFC via Cloud Connector.
        """
        tool = ToolCall(name=f"read_sap_logs_{log_type}", params={
            "system_id": system_id, "log_type": log_type, "filters": filters
        })
        start = time.time()

        try:
            # In production, this calls the Node.js sap-adapter via HTTP
            result = await self._call_sap_adapter("getLogs", {
                "tenantId": tenant_id,
                "systemId": system_id,
                "logType": log_type,
                "filters": filters or {}
            })
            tool.result = result
            tool.duration_ms = int((time.time() - start) * 1000)
            self.tools_called.append(tool)
            return result

        except Exception as e:
            tool.error = str(e)
            tool.duration_ms = int((time.time() - start) * 1000)
            self.tools_called.append(tool)
            logger.error(f"[{self.agent_id}] SAP log read failed: {e}")
            return []

    async def call_sap(
        self,
        tenant_id: str,
        system_id: str,
        operation: str,
        params: Optional[Dict] = None
    ) -> Any:
        """
        Call SAP system — auto-selects OData (S/4HANA) or RFC (ECC).
        """
        tool = ToolCall(name=f"call_sap_{operation}", params={
            "system_id": system_id, "operation": operation, "params": params
        })
        start = time.time()

        try:
            result = await self._call_sap_adapter("callSAP", {
                "tenantId": tenant_id,
                "systemId": system_id,
                "operation": operation,
                "params": params or {}
            })
            tool.result = result
            tool.duration_ms = int((time.time() - start) * 1000)
            self.tools_called.append(tool)
            return result

        except Exception as e:
            tool.error = str(e)
            tool.duration_ms = int((time.time() - start) * 1000)
            self.tools_called.append(tool)
            raise

    # ---- Vector Search (Knowledge Base) ----

    async def search_knowledge_base(self, query: str, top_k: int = 5) -> List[Dict]:
        """
        Search the knowledge base using HANA Cloud Vector Engine.
        Used for matching known error patterns and retrieving runbooks.
        """
        tool = ToolCall(name="search_knowledge_base", params={"query": query, "top_k": top_k})
        start = time.time()

        try:
            # In production, use hdbcli with COSINE_SIMILARITY
            # SELECT * FROM CASPER_ERROR_PATTERNS
            # ORDER BY COSINE_SIMILARITY(embedding, TO_REAL_VECTOR(?)) DESC
            # LIMIT ?
            logger.info(f"[{self.agent_id}] Vector search: '{query[:80]}...' (top_k={top_k})")

            # Mock for development
            results = [{
                "pattern_id": "PAT-001",
                "error_code": "51",
                "error_message": "Error passing to port",
                "severity": "high",
                "linked_runbook": "RB-INT-001",
                "similarity_score": 0.92
            }]
            tool.result = results
            tool.duration_ms = int((time.time() - start) * 1000)
            self.tools_called.append(tool)
            return results

        except Exception as e:
            tool.error = str(e)
            self.tools_called.append(tool)
            return []

    # ---- Status Reporting ----

    def report_status(self, status: str, details: Optional[Dict] = None):
        """Push execution status back to orchestrator via HTTP callback."""
        logger.info(f"[{self.agent_id}] Status: {status} {json.dumps(details or {})[:200]}")
        # In production, POST to orchestrator WebSocket push endpoint

    # ---- Helper Methods ----

    async def _call_sap_adapter(self, method: str, params: Dict) -> Any:
        """Call the Node.js SAP adapter service."""
        import aiohttp
        adapter_url = os.environ.get("SAP_ADAPTER_URL", "http://localhost:4004/api")

        async with aiohttp.ClientSession() as session:
            async with session.post(f"{adapter_url}/{method}", json=params) as resp:
                if resp.status != 200:
                    raise Exception(f"SAP adapter {method} failed: {resp.status}")
                return await resp.json()

    def _resolve_model_name(self, friendly_name: str) -> str:
        """Map friendly model names to GenAI Hub model identifiers."""
        model_map = {
            "claude-sonnet": "anthropic--claude-3.5-sonnet",
            "claude-haiku": "anthropic--claude-3.5-haiku",
            "gpt-4o": "azure-openai--gpt-4o",
        }
        return model_map.get(friendly_name, friendly_name)

    def get_result_summary(self) -> Dict:
        """Get a summary of this agent's execution for the orchestrator."""
        return {
            "agent_id": self.agent_id,
            "agent_name": self.agent_name,
            "tools_called": [
                {"name": t.name, "duration_ms": t.duration_ms, "error": t.error}
                for t in self.tools_called
            ],
            "llm_model": self.default_model,
            "tokens_used": self.total_tokens
        }
