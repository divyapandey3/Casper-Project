const cds = require('@sap/cds');

/**
 * Orchestrator Service Implementation
 * Central brain: receives incidents (top-down or bottom-up),
 * invokes micro-agents via AI Core, streams status via WebSocket
 */
module.exports = class OrchestratorService extends cds.ApplicationService {

  async init() {
    const { Incidents, AgentExecutions, KPIValues, KPIThresholds } = this.entities;

    // Import library modules
    this.aiCoreClient = require('./lib/ai-core-client');
    this.eventMeshClient = require('./lib/event-mesh-client');
    this.websocket = require('./lib/websocket');
    this.metering = require('./lib/metering');
    this.sapAdapter = require('./lib/sap-adapter');

    // ---- TOP-DOWN FLOW: KPI Drill-Down ----
    this.on('investigateKPI', async (req) => {
      const { kpiId, systemId } = req.data;
      const tenantId = req.tenant;

      // 1. Create incident from KPI breach
      const kpiValue = await SELECT.one.from(KPIValues)
        .where({ tenant_ID: tenantId, kpiId, systemId });

      if (!kpiValue || kpiValue.ragStatus === 'Green') {
        return req.error(400, 'KPI is not in Red or Amber state');
      }

      const threshold = await SELECT.one.from(KPIThresholds)
        .where({ tenant_ID: tenantId, kpiId });

      const incident = await INSERT.into(Incidents).entries({
        tenant_ID: tenantId,
        systemId,
        incidentNumber: `CASPER-INC-${Date.now()}`,
        source: 'TopDown',
        domain: threshold?.domain || 'Other',
        category: `KPI Breach: ${kpiId}`,
        summary: `${threshold?.kpiName || kpiId} is ${kpiValue.ragStatus} (${kpiValue.currentValue}${threshold?.unit || ''})`,
        status: 'New',
        priority: kpiValue.ragStatus === 'Red' ? 'P2' : 'P3',
        affectedKPIs: JSON.stringify([kpiId])
      });

      const incidentId = incident?.req?.data?.ID || incident;

      // 2. Start agent chain (async — results stream via WebSocket)
      this._startAgentChain(tenantId, incidentId, 'TopDown', {
        kpiId, systemId, kpiValue, threshold
      });

      return { incidentId };
    });

    // ---- BOTTOM-UP FLOW: Incident Reported ----
    this.on('reportIncident', async (req) => {
      const { source, domain, summary, details, systemId, priority, sreEventId } = req.data;
      const tenantId = req.tenant;

      // Check quota
      const quotaCheck = await this.metering.checkQuota(tenantId, 'resolution');
      if (!quotaCheck.allowed) {
        return req.error(429, `Monthly resolution limit reached. Overage: €${quotaCheck.overagePrice}/resolution`);
      }

      const incident = await INSERT.into(Incidents).entries({
        tenant_ID: tenantId,
        systemId,
        incidentNumber: `CASPER-INC-${Date.now()}`,
        source: source === 'sre_webhook' ? 'SREWebhook' : 'BottomUp',
        domain: domain || 'Other',
        summary,
        description: details,
        status: 'New',
        priority: priority || 'P3',
        sreEventId
      });

      const incidentId = incident?.req?.data?.ID || incident;

      // Start agent chain
      this._startAgentChain(tenantId, incidentId, 'BottomUp', {
        domain, summary, details, systemId, sreEventId
      });

      return { incidentId };
    });

    // ---- ENGINEER ACTIONS ----
    this.on('acceptResolution', async (req) => {
      const { incidentId } = req.data;
      const tenantId = req.tenant;

      const incident = await SELECT.one.from(Incidents).where({ ID: incidentId, tenant_ID: tenantId });
      if (!incident) return req.error(404, 'Incident not found');

      // Check approval matrix
      const canAutoExecute = await this._checkApproval(tenantId, incident);

      await UPDATE(Incidents).where({ ID: incidentId }).set({
        status: 'Accepted',
        engineerAction: 'Accepted',
        resolvedBy: req.user?.id || 'engineer',
        resolvedAt: new Date()
      });

      // If auto-execute approved, trigger remediation agent
      if (canAutoExecute) {
        await this._executeRemediation(tenantId, incidentId, incident);
      }

      // Update ServiceNow if configured
      await this._syncToServiceNow(tenantId, incidentId, 'resolve');

      // Update metering
      await this.metering.incrementResolution(tenantId);

      // Push WebSocket update
      this.websocket.pushToTenant(tenantId, 'incident_updated', {
        incidentId, status: 'Accepted'
      });

      return { success: true, message: canAutoExecute ? 'Fix executed automatically' : 'Resolution accepted, manual execution required' };
    });

    this.on('denyResolution', async (req) => {
      const { incidentId, reason } = req.data;
      await UPDATE(Incidents).where({ ID: incidentId }).set({
        status: 'Denied',
        engineerAction: 'Denied',
        resolutionNotes: reason
      });
      await this._syncToServiceNow(req.tenant, incidentId, 'update', `Fix denied: ${reason}`);
      return { success: true };
    });

    this.on('escalateIncident', async (req) => {
      const { incidentId, notes } = req.data;
      await UPDATE(Incidents).where({ ID: incidentId }).set({
        status: 'Escalated',
        engineerAction: 'Escalated',
        resolutionNotes: notes
      });
      await this._syncToServiceNow(req.tenant, incidentId, 'escalate', notes);
      return { success: true };
    });

    this.on('manualHandle', async (req) => {
      const { incidentId, assignTo } = req.data;
      await UPDATE(Incidents).where({ ID: incidentId }).set({
        status: 'ManualHandle',
        engineerAction: 'ManualHandle',
        resolvedBy: assignTo
      });
      await this._syncToServiceNow(req.tenant, incidentId, 'update', `Assigned for manual handling: ${assignTo}`);
      return { success: true };
    });

    this.on('refreshKPIs', async (req) => {
      // Trigger KPI recalculation for a system
      const refreshed = await this._calculateKPIs(req.tenant, req.data.systemId);
      return { refreshed };
    });

    await super.init();
  }

  /**
   * Start the agent chain for an incident
   * Creates orchestrator execution, then spawns child agents
   */
  async _startAgentChain(tenantId, incidentId, flowType, context) {
    const { AgentExecutions, Incidents } = this.entities;

    // Update incident status
    await UPDATE(Incidents).where({ ID: incidentId }).set({ status: 'Triaged' });

    // Create orchestrator execution (root node in agent tree)
    const orchestratorExec = await INSERT.into(AgentExecutions).entries({
      tenant_ID: tenantId,
      incident_ID: incidentId,
      agentId: 'orchestrator',
      agentName: 'Casper Orchestrator',
      status: 'Running',
      startedAt: new Date()
    });

    const orchExecId = orchestratorExec?.req?.data?.ID || orchestratorExec;

    // Push initial tree state via WebSocket
    this.websocket.pushToTenant(tenantId, 'agent_status', {
      incidentId,
      executionId: orchExecId,
      agentId: 'orchestrator',
      status: 'Running'
    });

    // Step 1: Triage Agent
    const triageResult = await this._invokeAgent(tenantId, incidentId, orchExecId, 'triage-agent', {
      flowType,
      ...context
    });

    // Step 2: Domain-specific agents (parallel based on triage result)
    const domainAgents = this._selectDomainAgents(triageResult);
    const domainPromises = domainAgents.map(agentId =>
      this._invokeAgent(tenantId, incidentId, orchExecId, agentId, {
        ...context,
        triageResult
      })
    );

    // Step 3: KPI Analyst (parallel with domain agents)
    domainPromises.push(
      this._invokeAgent(tenantId, incidentId, orchExecId, 'kpi-analyst-agent', {
        ...context,
        triageResult
      })
    );

    // Wait for all parallel agents
    const results = await Promise.allSettled(domainPromises);

    // Step 4: Merge findings and update incident
    const findings = results
      .filter(r => r.status === 'fulfilled')
      .map(r => r.value);

    await this._mergeFindings(tenantId, incidentId, findings);

    // Complete orchestrator
    await UPDATE(AgentExecutions).where({ ID: orchExecId }).set({
      status: 'Success',
      completedAt: new Date(),
      output: JSON.stringify({ findings })
    });

    this.websocket.pushToTenant(tenantId, 'agent_status', {
      incidentId,
      executionId: orchExecId,
      agentId: 'orchestrator',
      status: 'Success'
    });

    // Create ServiceNow ticket if configured
    await this._syncToServiceNow(tenantId, incidentId, 'create');
  }

  /**
   * Invoke a micro-agent via AI Core Serving endpoint
   */
  async _invokeAgent(tenantId, incidentId, parentExecId, agentId, context) {
    const { AgentExecutions } = this.entities;

    // Create execution record (triggers WebSocket push for tree animation)
    const execEntry = await INSERT.into(AgentExecutions).entries({
      tenant_ID: tenantId,
      incident_ID: incidentId,
      agentId,
      agentName: this._getAgentDisplayName(agentId),
      parentExecution_ID: parentExecId,
      status: 'Running',
      startedAt: new Date(),
      input: JSON.stringify(context)
    });

    const execId = execEntry?.req?.data?.ID || execEntry;

    this.websocket.pushToTenant(tenantId, 'agent_status', {
      incidentId, executionId: execId, agentId, status: 'Running'
    });

    try {
      // Call AI Core serving endpoint for this agent
      const startTime = Date.now();
      const result = await this.aiCoreClient.invokeAgent(tenantId, agentId, context);
      const durationMs = Date.now() - startTime;

      // Update execution with result
      await UPDATE(AgentExecutions).where({ ID: execId }).set({
        status: 'Success',
        completedAt: new Date(),
        durationMs,
        output: JSON.stringify(result.output),
        toolsCalled: JSON.stringify(result.toolsCalled || []),
        llmModel: result.llmModel,
        tokensUsed: result.tokensUsed
      });

      this.websocket.pushToTenant(tenantId, 'agent_status', {
        incidentId, executionId: execId, agentId, status: 'Success',
        output: result.output
      });

      return { agentId, ...result };
    } catch (error) {
      await UPDATE(AgentExecutions).where({ ID: execId }).set({
        status: 'Failed',
        completedAt: new Date(),
        errorMessage: error.message
      });

      this.websocket.pushToTenant(tenantId, 'agent_status', {
        incidentId, executionId: execId, agentId, status: 'Failed',
        error: error.message
      });

      throw error;
    }
  }

  /**
   * Select which domain agents to invoke based on triage result
   */
  _selectDomainAgents(triageResult) {
    const agents = [];
    const domain = triageResult?.domain || 'Other';

    switch (domain) {
      case 'Integration':
        agents.push('integration-agent');
        break;
      case 'PricingOrderFlow':
        agents.push('pricing-agent');
        agents.push('integration-agent'); // pricing issues often involve IDocs
        break;
      case 'BatchProcessing':
        agents.push('basis-agent');
        break;
      case 'SystemHealth':
        agents.push('basis-agent');
        break;
      default:
        agents.push('integration-agent'); // fallback to most common
    }

    return agents;
  }

  /**
   * Merge findings from all agents into the incident
   */
  async _mergeFindings(tenantId, incidentId, findings) {
    const { Incidents } = this.entities;

    const rootCauses = findings.map(f => f.output?.rootCause).filter(Boolean);
    const recommendations = findings.map(f => f.output?.recommendation).filter(Boolean);
    const impacts = findings.map(f => f.output?.businessImpact).filter(Boolean);

    await UPDATE(Incidents).where({ ID: incidentId }).set({
      status: 'AwaitingAction',
      rootCause: rootCauses.join('\n\n---\n\n'),
      recommendation: recommendations.join('\n\n'),
      businessImpact: JSON.stringify(impacts),
      description: findings.map(f => `[${f.agentId}]: ${JSON.stringify(f.output)}`).join('\n')
    });

    this.websocket.pushToTenant(tenantId, 'incident_updated', {
      incidentId,
      status: 'AwaitingAction',
      rootCause: rootCauses.join('\n'),
      recommendation: recommendations.join('\n')
    });
  }

  /**
   * Check approval matrix for auto-execution
   */
  async _checkApproval(tenantId, incident) {
    const { ApprovalMatrix } = cds.entities;
    const approval = await SELECT.one.from(ApprovalMatrix)
      .where({ tenant_ID: tenantId, actionType: incident.category });

    if (!approval) return false;
    return approval.approvalMode === 'auto';
  }

  /**
   * Execute remediation (called when engineer accepts and auto-execute is approved)
   */
  async _executeRemediation(tenantId, incidentId, incident) {
    // TODO: Invoke the domain agent with 'execute' mode
    // This will use write-access RFC/OData calls via sap-adapter
    console.log(`[Orchestrator] Executing remediation for incident ${incidentId}`);
  }

  /**
   * Sync incident to ServiceNow
   */
  async _syncToServiceNow(tenantId, incidentId, action, notes) {
    try {
      const servicenowClient = require('./lib/servicenow-client');
      await servicenowClient.syncIncident(tenantId, incidentId, action, notes);
    } catch (error) {
      console.warn(`[ServiceNow Sync] Failed for incident ${incidentId}: ${error.message}`);
    }
  }

  /**
   * Calculate KPI values for a system
   */
  async _calculateKPIs(tenantId, systemId) {
    // TODO: Query SAP system via sap-adapter, calculate KPI values
    console.log(`[KPI] Calculating KPIs for tenant ${tenantId}, system ${systemId}`);
    return 0;
  }

  _getAgentDisplayName(agentId) {
    const names = {
      'orchestrator': 'Casper Orchestrator',
      'triage-agent': 'Triage Agent',
      'integration-agent': 'Integration Agent',
      'pricing-agent': 'Pricing Error Agent',
      'kpi-analyst-agent': 'KPI Analyst Agent',
      'basis-agent': 'SAP Basis Agent',
      'functional-agent': 'Functional Agent',
      'saas-agent': 'SaaS/COTS Agent',
      'monitoring-agent': 'Monitoring Agent'
    };
    return names[agentId] || agentId;
  }
};
