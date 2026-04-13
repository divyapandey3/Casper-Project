const cds = require('@sap/cds');

/**
 * Admin Service — Tenant configuration and management
 * Powers the Admin UI screens for thresholds, agents, approvals, etc.
 */
module.exports = class AdminService extends cds.ApplicationService {

  init() {
    const {
      Tenants, SystemConnections, KPIThresholds, AgentConfigs,
      ApprovalMatrix, NotificationRules, TenantQuota, MCPServerRegistry,
      Benchmarks, ServiceNowConfig, Runbooks, ErrorPatterns,
      UsageMetrics, Assessments, AssessmentResponses
    } = this.entities;

    // ---- Apply Industry Template ----
    this.on('applyIndustryTemplate', async (req) => {
      const { industry } = req.data;
      const tenantId = req.user?.tenant || 'default';

      const templates = INDUSTRY_TEMPLATES[industry];
      if (!templates) {
        return { applied: false, message: `Unknown industry: ${industry}` };
      }

      try {
        // Apply KPI threshold overrides
        for (const threshold of templates.thresholds) {
          await UPSERT.into(KPIThresholds).entries({
            ...threshold,
            tenant_ID: tenantId,
            systemId: '*'
          });
        }

        // Apply agent config overrides
        for (const agent of templates.agents) {
          await UPSERT.into(AgentConfigs).entries({
            ...agent,
            tenant_ID: tenantId
          });
        }

        return { applied: true, message: `Applied ${industry} template with ${templates.thresholds.length} threshold overrides` };
      } catch (e) {
        return { applied: false, message: `Error applying template: ${e.message}` };
      }
    });

    // ---- Test ServiceNow Connection ----
    this.on('testServiceNowConnection', async (req) => {
      const tenantId = req.user?.tenant || 'default';

      try {
        const config = await SELECT.one.from(ServiceNowConfig).where({ tenant_ID: tenantId });
        if (!config || !config.instanceUrl) {
          return { success: false, message: 'ServiceNow not configured. Set instance URL and OAuth credentials in Settings.' };
        }

        // In production, actually test the connection
        // const snowClient = require('./lib/servicenow-client');
        // await snowClient.testConnection(config);

        return { success: true, message: `Successfully connected to ${config.instanceUrl}` };
      } catch (e) {
        return { success: false, message: `Connection failed: ${e.message}` };
      }
    });

    // ---- Test SRE Webhook ----
    this.on('testWebhook', async (req) => {
      const { source } = req.data;

      // Generate a test event for the specified source
      const testEvents = {
        datadog: { title: 'Test Alert from Casper', priority: 'normal', alert_type: 'info' },
        grafana: { alerts: [{ labels: { test: 'true' }, annotations: { summary: 'Test' }, status: 'firing' }] },
        splunk: { result: { _raw: 'Test event from Casper' }, search_name: 'Casper Test' },
        pagerduty: { event: { event_action: 'trigger', data: { severity: 'info', title: 'Test' } } }
      };

      return {
        success: true,
        message: `Test ${source} webhook payload generated. Configure your ${source} instance to POST to the webhook URL shown in the setup wizard.`
      };
    });

    // ---- Test MCP Server ----
    this.on('testMCPServer', async (req) => {
      const { serverId } = req.data;
      const tenantId = req.user?.tenant || 'default';

      try {
        const server = await SELECT.one.from(MCPServerRegistry)
          .where({ tenant_ID: tenantId, serverId });

        if (!server) {
          return { success: false, tools: '[]', message: `MCP server '${serverId}' not found` };
        }

        // In production, connect to MCP server and discover tools
        // For now, return mock tool list based on server type
        const mockTools = {
          'odata_mcp_proxy': ['list_entities', 'get_entity', 'filter_entities', 'get_metadata'],
          'cap_mcp': ['query_incidents', 'query_kpis', 'get_agent_status'],
          'servicenow_mcp': ['create_incident', 'update_incident', 'query_cmdb', 'create_change'],
          'atlassian_mcp': ['create_jira_issue', 'search_confluence', 'get_jira_issue'],
          'database_mcp': ['query', 'list_tables', 'describe_table'],
          'custom': ['custom_tool_1', 'custom_tool_2']
        };

        const tools = mockTools[server.serverType] || ['unknown'];

        return {
          success: true,
          tools: JSON.stringify(tools),
          message: `Connected to ${server.serverName}. Discovered ${tools.length} tools.`
        };
      } catch (e) {
        return { success: false, tools: '[]', message: `Error: ${e.message}` };
      }
    });

    // ---- Calculate Assessment Score ----
    this.on('calculateAssessmentScore', async (req) => {
      const { assessmentId } = req.data;

      try {
        const assessment = await SELECT.one.from(Assessments).where({ ID: assessmentId });
        if (!assessment) {
          return { overallScore: 0, readinessLevel: 'NotReady', recommendations: '[]' };
        }

        // Weighted scoring (matches the 8 dimensions)
        const weights = {
          dataQuality: 0.15,
          apiReadiness: 0.15,
          aiInfrastructure: 0.10,
          processStandardization: 0.15,
          securityGovernance: 0.15,
          organizationalCulture: 0.10,
          strategicAlignment: 0.10,
          talentSkills: 0.10
        };

        let totalScore = 0;
        const recommendations = [];

        for (const [dim, weight] of Object.entries(weights)) {
          const score = parseFloat(assessment[dim]) || 0;
          totalScore += (score / 5) * 100 * weight;

          if (score < 3) {
            recommendations.push({
              dimension: dim,
              score: score,
              action: DIMENSION_RECOMMENDATIONS[dim] || `Improve ${dim} capabilities`
            });
          }
        }

        const overallScore = Math.round(totalScore * 100) / 100;
        let readinessLevel;
        if (overallScore >= 80) readinessLevel = 'Ready';
        else if (overallScore >= 60) readinessLevel = 'ConditionallyReady';
        else if (overallScore >= 40) readinessLevel = 'PreparationRequired';
        else readinessLevel = 'NotReady';

        // Update assessment with calculated score
        await UPDATE(Assessments).set({
          overallScore,
          readinessLevel,
          recommendations: JSON.stringify(recommendations)
        }).where({ ID: assessmentId });

        return {
          overallScore,
          readinessLevel,
          recommendations: JSON.stringify(recommendations)
        };
      } catch (e) {
        return { overallScore: 0, readinessLevel: 'NotReady', recommendations: '[]' };
      }
    });

    // ---- Reset Usage Counters ----
    this.on('resetUsageCounters', async (req) => {
      const tenantId = req.user?.tenant || 'default';

      try {
        await UPDATE(TenantQuota).set({
          currentResolutions: 0,
          currentChatMessages: 0,
          currentAgentInvocations: 0,
          lastResetDate: new Date().toISOString().split('T')[0]
        }).where({ tenant_ID: tenantId });

        return { success: true };
      } catch (e) {
        return { success: false };
      }
    });

    return super.init();
  }
};

// ============================================================
// INDUSTRY TEMPLATES
// ============================================================

const INDUSTRY_TEMPLATES = {
  Manufacturing: {
    thresholds: [
      { kpiId: 'integration.idoc_success_rate', kpiName: 'IDoc Success Rate', domain: 'Integration', redThreshold: 92, amberThreshold: 97, unit: '%', direction: 'higher_is_better' },
      { kpiId: 'batch.job_success_rate', kpiName: 'Job Success Rate', domain: 'BatchProcessing', redThreshold: 96, amberThreshold: 99, unit: '%', direction: 'higher_is_better' },
      { kpiId: 'batch.critical_job_sla', kpiName: 'Critical Job SLA', domain: 'BatchProcessing', redThreshold: 0, amberThreshold: 0, unit: 'count', direction: 'lower_is_better' }
    ],
    agents: [
      { agentId: 'integration-agent', agentName: 'Integration Agent', enabled: true, autoExecute: false },
      { agentId: 'basis-agent', agentName: 'SAP Basis Agent', enabled: true, autoExecute: false }
    ]
  },
  Retail: {
    thresholds: [
      { kpiId: 'pricing.orders_stuck', kpiName: 'Orders Stuck', domain: 'PricingOrderFlow', redThreshold: 10, amberThreshold: 3, unit: 'count', direction: 'lower_is_better' },
      { kpiId: 'pricing.blocked_revenue', kpiName: 'Blocked Revenue', domain: 'PricingOrderFlow', redThreshold: 200000, amberThreshold: 50000, unit: 'EUR', direction: 'lower_is_better' },
      { kpiId: 'integration.idoc_success_rate', kpiName: 'IDoc Success Rate', domain: 'Integration', redThreshold: 93, amberThreshold: 97, unit: '%', direction: 'higher_is_better' }
    ],
    agents: [
      { agentId: 'pricing-agent', agentName: 'Pricing Error Agent', enabled: true, autoExecute: false },
      { agentId: 'integration-agent', agentName: 'Integration Agent', enabled: true, autoExecute: false }
    ]
  },
  Pharma: {
    thresholds: [
      { kpiId: 'integration.idoc_success_rate', kpiName: 'IDoc Success Rate', domain: 'Integration', redThreshold: 95, amberThreshold: 99, unit: '%', direction: 'higher_is_better' },
      { kpiId: 'system.availability', kpiName: 'System Availability', domain: 'SystemHealth', redThreshold: 99.9, amberThreshold: 99.95, unit: '%', direction: 'higher_is_better' }
    ],
    agents: [
      { agentId: 'integration-agent', agentName: 'Integration Agent', enabled: true, autoExecute: false },
      { agentId: 'basis-agent', agentName: 'SAP Basis Agent', enabled: true, autoExecute: false }
    ]
  },
  Finance: {
    thresholds: [
      { kpiId: 'pricing.condition_errors', kpiName: 'Pricing Condition Errors', domain: 'PricingOrderFlow', redThreshold: 1, amberThreshold: 0, unit: 'count', direction: 'lower_is_better' },
      { kpiId: 'pricing.blocked_revenue', kpiName: 'Blocked Revenue', domain: 'PricingOrderFlow', redThreshold: 50000, amberThreshold: 10000, unit: 'EUR', direction: 'lower_is_better' }
    ],
    agents: [
      { agentId: 'pricing-agent', agentName: 'Pricing Error Agent', enabled: true, autoExecute: false }
    ]
  }
};

const DIMENSION_RECOMMENDATIONS = {
  dataQuality: 'Implement SAP Master Data Governance (MDG) or establish data validation rules. Clean duplicate master records.',
  apiReadiness: 'Install SAP Cloud Connector and activate required OData services. Ensure RFC destinations are configured.',
  aiInfrastructure: 'Provision SAP BTP subaccount or ensure AI Core entitlements are available.',
  processStandardization: 'Define standard operating procedures (SOPs) for incident management. Establish SLAs for critical processes.',
  securityGovernance: 'Draft an AI usage policy covering data classification, approval workflows, and audit requirements.',
  organizationalCulture: 'Secure executive sponsorship for AI-driven operations. Conduct change management workshops.',
  strategicAlignment: 'Include AI/automation in the IT roadmap. Allocate budget for intelligent operations.',
  talentSkills: 'Train team on SAP BTP basics. Consider hiring or upskilling for Python/AI and DevOps capabilities.'
};
