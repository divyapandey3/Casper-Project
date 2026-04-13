const cds = require('@sap/cds');

/**
 * Pricing Agent Service — MCP-powered SAP pricing analysis
 *
 * Uses the Pricing Agent which connects to the SAP MCP Server via
 * in-memory MCP transport. All SAP data access goes through MCP tools,
 * demonstrating the agentic MCP pattern.
 */
module.exports = class PricingAgentService extends cds.ApplicationService {

  init() {
    // Lazy-load pricing agent (connects to MCP server on first use)
    let _pricingAgent = null;
    const getPricingAgent = () => {
      if (!_pricingAgent) _pricingAgent = require('./mcp/pricing-agent');
      return _pricingAgent;
    };

    // ---- Full Pricing Analysis ----
    this.on('analyzePricing', async (req) => {
      try {
        const agent = getPricingAgent();
        const result = await agent.analyzePricingIssues();
        return JSON.stringify(result);
      } catch (err) {
        console.error('[PricingAgentService] analyzePricing error:', err);
        return JSON.stringify({
          error: err.message,
          agent: 'pricing-agent',
          dataSource: 'error',
          fallback: _getMockPricingAnalysis(),
        });
      }
    });

    // ---- List MCP Tools ----
    this.on('listMCPTools', async (req) => {
      try {
        const agent = getPricingAgent();
        const tools = await agent.listTools();
        return JSON.stringify({
          mcpServer: 'sap-adt-mcp-server',
          transport: 'in-memory',
          toolCount: tools.length,
          tools,
        });
      } catch (err) {
        return JSON.stringify({ error: err.message });
      }
    });

    // ---- Call Any MCP Tool ----
    this.on('callMCPTool', async (req) => {
      const { toolName, args } = req.data;
      if (!toolName) return req.error(400, 'toolName is required');

      try {
        const agent = getPricingAgent();
        const parsedArgs = args ? JSON.parse(args) : {};
        const result = await agent.callTool(toolName, parsedArgs);
        return JSON.stringify(result);
      } catch (err) {
        return JSON.stringify({ error: err.message, toolName });
      }
    });

    // ---- Pricing Conditions Summary ----
    this.on('getPricingConditionsSummary', async (req) => {
      try {
        const agent = getPricingAgent();
        const result = await agent.callTool('sap_pricing_conditions', { maxRows: 1000 });
        return JSON.stringify({
          dataSource: 'live',
          mcpTool: 'sap_pricing_conditions',
          sapSystem: 'S4PCLNT200',
          summary: result.summary,
          totalConditions: result.filteredCount,
        });
      } catch (err) {
        return JSON.stringify({ error: err.message, dataSource: 'error' });
      }
    });

    // ---- Stuck Orders Summary ----
    this.on('getStuckOrdersSummary', async (req) => {
      try {
        const agent = getPricingAgent();
        const result = await agent.callTool('sap_sales_orders', { maxRows: 500 });
        return JSON.stringify({
          dataSource: 'live',
          mcpTool: 'sap_sales_orders',
          sapSystem: 'S4PCLNT200',
          summary: result.summary,
          totalOrders: result.rowCount,
        });
      } catch (err) {
        return JSON.stringify({ error: err.message, dataSource: 'error' });
      }
    });

    return super.init();
  }
};

/**
 * Mock fallback when SAP is unreachable
 */
function _getMockPricingAnalysis() {
  return {
    overallStatus: 'Red',
    rootCauses: [
      {
        type: 'expired_pricing_conditions',
        severity: 'critical',
        detail: '12 pricing condition records have expired validity dates (mock data)',
        affectedConditionTypes: ['ZPR1', 'PR00'],
        count: 12,
      },
      {
        type: 'blocked_orders',
        severity: 'critical',
        detail: '45 sales orders blocked with total value 2,300,000 EUR (mock data)',
        count: 45,
        blockedRevenue: 2300000,
      },
    ],
    recommendation: {
      overallRecommendation: 'Mock: Extend pricing condition ZPR1 validity to 2026-12-31',
      actions: [
        {
          priority: 1,
          action: 'Extend pricing condition validity',
          detail: 'Use VK12 to extend ZPR1 validity dates',
          effort: 'Medium',
          risk: 'Low',
          automatable: true,
        },
      ],
    },
  };
}
