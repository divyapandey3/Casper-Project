const cds = require('@sap/cds');

/**
 * Chat Service Implementation
 * Handles conversational AI between engineers and agents
 */
module.exports = class ChatService extends cds.ApplicationService {

  async init() {
    const { Messages } = this.entities;
    const aiCoreClient = require('./lib/ai-core-client');
    const metering = require('./lib/metering');
    const websocket = require('./lib/websocket');

    this.on('sendMessage', async (req) => {
      const { incidentId, message } = req.data;
      const tenantId = req.tenant;

      // Check chat quota
      const quotaCheck = await metering.checkQuota(tenantId, 'chat');
      if (!quotaCheck.allowed) {
        return req.error(429, 'Chat message limit reached for this month');
      }

      // Get incident context
      const { Incidents, AgentExecutions, ChatMessages } = cds.entities;
      const incident = await SELECT.one.from(Incidents).where({ ID: incidentId, tenant_ID: tenantId });
      if (!incident) return req.error(404, 'Incident not found');

      // Get previous chat history for context
      const history = await SELECT.from(ChatMessages)
        .where({ incident_ID: incidentId, tenant_ID: tenantId })
        .orderBy('createdAt asc')
        .limit(20);

      // Get agent execution context
      const executions = await SELECT.from(AgentExecutions)
        .where({ incident_ID: incidentId })
        .orderBy('createdAt asc');

      // Build context-rich system prompt
      const systemPrompt = _buildChatSystemPrompt(incident, executions);

      // Build conversation history for LLM
      const conversationHistory = history.map(m => ({
        role: m.role === 'engineer' ? 'user' : 'assistant',
        content: m.message
      }));

      // Determine which agent model to use (use the primary domain agent's model)
      const domainAgent = executions.find(e => e.agentId !== 'orchestrator' && e.agentId !== 'triage-agent');
      const model = domainAgent?.llmModel || 'claude-sonnet';

      // Save engineer message
      await INSERT.into(ChatMessages).entries({
        tenant_ID: tenantId,
        incident_ID: incidentId,
        role: 'engineer',
        message,
        timestamp: new Date()
      });

      // Call LLM with full context
      const fullPrompt = [
        ...conversationHistory.map(m => `${m.role}: ${m.content}`),
        `user: ${message}`
      ].join('\n');

      const llmResponse = await aiCoreClient.callLLM(
        model,
        systemPrompt,
        fullPrompt,
        { dataMasking: true, temperature: 0.3 }
      );

      // Save agent response
      await INSERT.into(ChatMessages).entries({
        tenant_ID: tenantId,
        incident_ID: incidentId,
        role: 'agent',
        message: llmResponse.content,
        agentId: domainAgent?.agentId || 'orchestrator',
        tokensUsed: llmResponse.tokensUsed,
        timestamp: new Date()
      });

      // Update metering
      await metering.incrementChatMessage(tenantId);

      // Push via WebSocket for real-time display
      websocket.pushToIncident(incidentId, 'chat_message', {
        role: 'agent',
        message: llmResponse.content,
        agentId: domainAgent?.agentId
      });

      return {
        response: llmResponse.content,
        agentId: domainAgent?.agentId || 'orchestrator',
        tokensUsed: llmResponse.tokensUsed
      };
    });

    this.on('getSuggestedPrompts', async (req) => {
      const { incidentId } = req.data;
      const { Incidents } = cds.entities;
      const incident = await SELECT.one.from(Incidents).where({ ID: incidentId });

      if (!incident) return [];

      // Context-aware suggestions based on incident type
      const basePrompts = [
        { prompt: 'What caused this issue?', category: 'diagnosis' },
        { prompt: "What's the business impact?", category: 'impact' },
        { prompt: 'Show me similar past incidents', category: 'history' },
        { prompt: 'What are the risks of the recommended fix?', category: 'risk' },
        { prompt: 'Generate a change request description', category: 'action' }
      ];

      // Add domain-specific prompts
      const domainPrompts = {
        Integration: [
          { prompt: 'Which IDocs are affected and what are their statuses?', category: 'details' },
          { prompt: 'Can the failed IDocs be safely reprocessed?', category: 'action' },
          { prompt: 'Is the partner profile correctly configured?', category: 'diagnosis' }
        ],
        PricingOrderFlow: [
          { prompt: 'Which customers are affected by the pricing error?', category: 'impact' },
          { prompt: 'What happens if I create a new condition type instead?', category: 'alternatives' },
          { prompt: 'Will the stuck orders auto-reprice after the fix?', category: 'action' }
        ],
        SystemHealth: [
          { prompt: 'Which work processes are consuming the most memory?', category: 'details' },
          { prompt: 'Is this a recurring pattern?', category: 'history' },
          { prompt: 'What SAP Notes are relevant?', category: 'reference' }
        ],
        BatchProcessing: [
          { prompt: 'What was the job chain and where did it fail?', category: 'details' },
          { prompt: 'Can the failed job be safely restarted?', category: 'action' },
          { prompt: 'Are there dependent jobs affected?', category: 'impact' }
        ]
      };

      return [...basePrompts, ...(domainPrompts[incident.domain] || [])];
    });

    this.on('getChatHistory', async (req) => {
      const { incidentId } = req.data;
      const { ChatMessages } = cds.entities;

      const messages = await SELECT.from(ChatMessages)
        .where({ incident_ID: incidentId })
        .orderBy('createdAt asc');

      return messages.map(m => ({
        role: m.role,
        message: m.message,
        agentId: m.agentId,
        timestamp: m.createdAt
      }));
    });

    await super.init();
  }
};

function _buildChatSystemPrompt(incident, executions) {
  const agentFindings = executions
    .filter(e => e.status === 'Success' && e.output)
    .map(e => `[${e.agentName}]: ${e.output}`)
    .join('\n\n');

  return `You are an AI assistant for Project Casper, an IT application support platform.
You are helping an engineer understand and resolve an SAP system incident.

INCIDENT CONTEXT:
- Number: ${incident.incidentNumber}
- Domain: ${incident.domain}
- Category: ${incident.category}
- Priority: ${incident.priority}
- Status: ${incident.status}
- Summary: ${incident.summary}

ROOT CAUSE ANALYSIS:
${incident.rootCause || 'Not yet determined'}

RECOMMENDED FIX:
${incident.recommendation || 'Not yet determined'}

BUSINESS IMPACT:
${incident.businessImpact || 'Not yet assessed'}

AGENT FINDINGS:
${agentFindings || 'No agent findings available yet'}

INSTRUCTIONS:
- Answer the engineer's questions based on the incident context and agent findings
- Be specific about SAP transactions, tables, and technical details
- If asked about alternatives, analyze pros/cons of each approach
- If you don't have enough information, say so clearly
- Always consider business impact when recommending actions
- Reference specific SAP transactions (e.g., VK11, WE20, BD87, SM37) when applicable`;
}
