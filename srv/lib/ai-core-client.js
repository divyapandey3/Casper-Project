/**
 * SAP AI Core Client
 * Wraps AI Core Serving API for agent invocation and
 * Orchestration Service V2 for LLM calls (routing, data masking, RAG)
 */

const AI_CORE_BASE_URL = process.env.AI_CORE_URL || 'https://api.ai.prod.us-east-1.aws.ml.hana.ondemand.com';
const RESOURCE_GROUP = process.env.AI_CORE_RESOURCE_GROUP || 'casper-prod';

/**
 * Agent deployment IDs on AI Core Serving
 * Each agent runs as a Docker container with its own serving endpoint
 */
const AGENT_DEPLOYMENTS = {
  'triage-agent': process.env.DEPLOY_TRIAGE || 'placeholder-triage',
  'integration-agent': process.env.DEPLOY_INTEGRATION || 'placeholder-integration',
  'pricing-agent': process.env.DEPLOY_PRICING || 'placeholder-pricing',
  'kpi-analyst-agent': process.env.DEPLOY_KPI_ANALYST || 'placeholder-kpi-analyst',
  'basis-agent': process.env.DEPLOY_BASIS || 'placeholder-basis',
  'functional-agent': process.env.DEPLOY_FUNCTIONAL || 'placeholder-functional',
  'saas-agent': process.env.DEPLOY_SAAS || 'placeholder-saas',
  'monitoring-agent': process.env.DEPLOY_MONITORING || 'placeholder-monitoring'
};

/**
 * Get OAuth token from AI Core service binding
 */
async function getAICoreToken() {
  const cds = require('@sap/cds');
  // In production, use BTP service binding
  const aiCoreCredentials = cds.env.requires?.['sap-ai-core']?.credentials;
  if (aiCoreCredentials) {
    const tokenUrl = `${aiCoreCredentials.url}/oauth/token`;
    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: aiCoreCredentials.clientid,
        client_secret: aiCoreCredentials.clientsecret
      })
    });
    const data = await response.json();
    return data.access_token;
  }
  // For local development, use env variable
  return process.env.AI_CORE_TOKEN || 'dev-token';
}

/**
 * Invoke a micro-agent via AI Core Serving endpoint
 *
 * @param {string} tenantId - Tenant ID for context
 * @param {string} agentId - Agent identifier (e.g., 'triage-agent')
 * @param {object} context - Input context for the agent
 * @returns {object} Agent response with output, toolsCalled, llmModel, tokensUsed
 */
async function invokeAgent(tenantId, agentId, context) {
  const deploymentId = AGENT_DEPLOYMENTS[agentId];
  if (!deploymentId) {
    throw new Error(`Unknown agent: ${agentId}`);
  }

  // In development/demo mode, use mock responses
  if (process.env.NODE_ENV === 'development' || deploymentId.startsWith('placeholder-')) {
    return _getMockAgentResponse(agentId, context);
  }

  const token = await getAICoreToken();
  const url = `${AI_CORE_BASE_URL}/v2/inference/deployments/${deploymentId}/v1/invoke`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'AI-Resource-Group': RESOURCE_GROUP
    },
    body: JSON.stringify({
      tenantId,
      agentId,
      context
    })
  });

  if (!response.ok) {
    throw new Error(`AI Core agent invocation failed: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

/**
 * Call LLM via Orchestration Service V2 (for chat, classification, etc.)
 *
 * @param {string} model - Model identifier (e.g., 'claude-sonnet', 'claude-haiku')
 * @param {string} systemPrompt - System prompt
 * @param {string} userMessage - User message
 * @param {object} options - Additional options (data masking, content filtering, etc.)
 */
async function callLLM(model, systemPrompt, userMessage, options = {}) {
  const token = await getAICoreToken();

  // Map friendly names to GenAI Hub model IDs
  const modelMap = {
    'claude-sonnet': 'anthropic--claude-3.5-sonnet',
    'claude-haiku': 'anthropic--claude-3.5-haiku',
    'gpt-4o': 'azure-openai--gpt-4o'
  };

  const orchestrationConfig = {
    module_configurations: {
      llm_module_config: {
        model_name: modelMap[model] || model,
        model_params: {
          max_tokens: options.maxTokens || 4096,
          temperature: options.temperature || 0.3
        }
      },
      templating_module_config: {
        template: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: '{{?userMessage}}' }
        ]
      }
    },
    input_params: {
      userMessage
    }
  };

  // Add data masking if requested
  if (options.dataMasking !== false) {
    orchestrationConfig.module_configurations.masking_module_config = {
      masking_providers: [{
        type: 'sap_data_privacy_integration',
        method: 'pseudonymization',
        entities: [
          { type: 'profile-person' },
          { type: 'profile-org' },
          { type: 'profile-email' },
          { type: 'profile-phone' }
        ]
      }]
    };
  }

  // Add content filtering
  if (options.contentFilter !== false) {
    orchestrationConfig.module_configurations.filtering_module_config = {
      input: { filters: [{ type: 'azure_content_safety', config: { Hate: 2, SelfHarm: 2, Sexual: 4, Violence: 2 } }] },
      output: { filters: [{ type: 'azure_content_safety', config: { Hate: 2, SelfHarm: 2, Sexual: 4, Violence: 2 } }] }
    };
  }

  // In development mode, return mock response
  if (process.env.NODE_ENV === 'development') {
    return {
      content: `[Mock LLM Response for model ${model}]: Analysis of: ${userMessage.substring(0, 100)}...`,
      tokensUsed: 150,
      model
    };
  }

  const url = `${AI_CORE_BASE_URL}/v2/inference/deployments/orchestration/v1/completion`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'AI-Resource-Group': RESOURCE_GROUP
    },
    body: JSON.stringify(orchestrationConfig)
  });

  if (!response.ok) {
    throw new Error(`Orchestration V2 call failed: ${response.status}`);
  }

  const result = await response.json();
  return {
    content: result.orchestration_result?.choices?.[0]?.message?.content || '',
    tokensUsed: result.orchestration_result?.usage?.total_tokens || 0,
    model
  };
}

/**
 * Mock agent responses for development and demo
 */
function _getMockAgentResponse(agentId, context) {
  const mocks = {
    'triage-agent': {
      output: {
        domain: context.domain || 'Integration',
        category: 'IDoc Failure',
        subcategory: 'Partner Profile Error',
        priority: 'P1',
        knownError: false,
        confidence: 0.92,
        reasoning: 'High volume of IDoc failures detected matching pattern: status 51 with partner profile misconfiguration'
      },
      toolsCalled: ['classify_incident', 'check_known_errors', 'assign_priority'],
      llmModel: 'claude-haiku',
      tokensUsed: 250
    },
    'integration-agent': {
      output: {
        rootCause: 'Partner profile for VENDOR_XYZ missing output type ZE01. 30 outbound delivery IDocs failed with status 51 (Error passing to port). The partner profile was modified on 2026-04-09 and the output type was accidentally removed.',
        recommendation: 'Add output type ZE01 to partner profile VENDOR_XYZ in transaction WE20. Then reprocess 30 failed IDocs via BD87 with message type DESADV.',
        affectedObjects: { idocs: 30, partner: 'VENDOR_XYZ', messageType: 'DESADV' },
        businessImpact: { blockedDeliveries: 30, estimatedRevenue: '€450,000' }
      },
      toolsCalled: ['read_idoc_status', 'analyze_idoc_errors', 'check_partner_profile'],
      llmModel: 'claude-sonnet',
      tokensUsed: 850
    },
    'pricing-agent': {
      output: {
        rootCause: 'Pricing condition ZPR1 for material group ELECTRONICS expired on 2026-04-09. 45 sales orders created after expiry have no valid pricing condition, causing them to be blocked in billing.',
        recommendation: 'Extend pricing condition ZPR1 validity to 2026-12-31 in transaction VK11 for material group ELECTRONICS. 45 blocked orders will auto-reprice on next billing run.',
        affectedObjects: { orders: 45, conditionType: 'ZPR1', materialGroup: 'ELECTRONICS' },
        businessImpact: { blockedRevenue: '€2,300,000', affectedCustomers: 12 }
      },
      toolsCalled: ['check_pricing_conditions', 'find_stuck_orders', 'calculate_revenue_impact'],
      llmModel: 'claude-sonnet',
      tokensUsed: 920
    },
    'kpi-analyst-agent': {
      output: {
        affectedKPIs: [
          { kpiId: 'integration.idoc_success_rate', impact: 'Dropped from 98% to 87%' },
          { kpiId: 'pricing.orders_stuck', impact: 'Increased from 2 to 45' },
          { kpiId: 'pricing.blocked_revenue', impact: 'Increased to €2.3M' }
        ],
        businessImpact: {
          revenue: '€2,300,000 blocked',
          sla: 'Order fulfillment SLA breached for 12 customers',
          customers: '12 customers affected, 3 are strategic accounts'
        },
        impactSummary: 'Critical: €2.3M in revenue blocked across 45 orders affecting 12 customers including 3 strategic accounts. Order fulfillment SLA breached.'
      },
      toolsCalled: ['map_incident_to_kpis', 'calculate_business_impact'],
      llmModel: 'claude-haiku',
      tokensUsed: 350
    },
    'basis-agent': {
      output: {
        rootCause: 'System log analysis reveals memory pressure on application server sap-prd-01. Work process utilization at 92%. Multiple ABAP dumps of type RABAX_STATE recorded.',
        recommendation: 'Restart ICM on application server sap-prd-01 to release cached memory. Schedule a background job to clean up expired sessions.',
        businessImpact: { affectedUsers: 50, systemAvailability: '98.2%' }
      },
      toolsCalled: ['read_sm21_logs', 'read_st22_dumps', 'check_system_health'],
      llmModel: 'claude-sonnet',
      tokensUsed: 680
    }
  };

  // Default mock for any agent not explicitly defined
  const defaultMock = {
    output: {
      rootCause: `Agent ${agentId} analysis complete. Issue identified in system context.`,
      recommendation: 'Review system logs and apply standard remediation procedure.',
      businessImpact: { severity: 'medium' }
    },
    toolsCalled: ['generic_analysis'],
    llmModel: 'claude-haiku',
    tokensUsed: 200
  };

  // Simulate processing delay (1-3 seconds)
  return new Promise(resolve => {
    setTimeout(() => resolve(mocks[agentId] || defaultMock), 1000 + Math.random() * 2000);
  });
}

module.exports = { invokeAgent, callLLM, getAICoreToken };
