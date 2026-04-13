/**
 * Pricing Agent — MCP-powered SAP Pricing Analysis
 *
 * Uses the SAP MCP Server tools to analyze pricing conditions, identify
 * stuck orders, calculate revenue impact, and recommend fixes.
 *
 * This agent demonstrates the MCP pattern: instead of direct API calls,
 * it discovers and invokes tools from the MCP server dynamically.
 *
 * Can be called:
 *   1. Programmatically from the orchestrator (analyzePricingIssues)
 *   2. Via MCP client session (for external AI systems)
 *   3. From the drill-down UI when a Pricing KPI is clicked
 */

const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { InMemoryTransport } = require('@modelcontextprotocol/sdk/inMemory.js');
const { server: mcpServer } = require('./sap-mcp-server');

// ============================================================
// MCP Client — connects to our SAP MCP Server in-process
// ============================================================

let _mcpClient = null;
let _mcpConnected = false;

async function _ensureMCPClient() {
  if (_mcpClient && _mcpConnected) return _mcpClient;

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

  _mcpClient = new Client({ name: 'pricing-agent', version: '1.0.0' });

  // Connect server and client via in-memory transport
  await mcpServer.connect(serverTransport);
  await _mcpClient.connect(clientTransport);
  _mcpConnected = true;

  console.log('[Pricing Agent] Connected to SAP MCP Server via in-memory transport');
  return _mcpClient;
}

/**
 * Call an MCP tool by name
 */
async function callTool(toolName, args = {}) {
  const client = await _ensureMCPClient();
  const result = await client.callTool({ name: toolName, arguments: args });
  const text = result.content?.[0]?.text || '{}';
  return JSON.parse(text);
}

/**
 * List all available MCP tools (for discovery/demo)
 */
async function listTools() {
  const client = await _ensureMCPClient();
  const result = await client.listTools();
  return result.tools.map(t => ({
    name: t.name,
    description: t.description,
  }));
}

// ============================================================
// Pricing Analysis Functions
// ============================================================

/**
 * Full pricing analysis — the main entry point
 * Called when a Pricing KPI goes Red/Amber
 *
 * Returns: { rootCause, stuckOrders, revenueImpact, expiredConditions, recommendation, agentTrace }
 */
async function analyzePricingIssues() {
  const trace = [];
  const startTime = Date.now();

  trace.push({ step: 'start', agent: 'pricing-agent', timestamp: new Date().toISOString(), status: 'running' });

  // Step 1: Read pricing conditions via MCP
  trace.push({ step: 'read_pricing_conditions', status: 'running', tool: 'sap_pricing_conditions' });
  const pricingData = await callTool('sap_pricing_conditions', { maxRows: 1000 });
  trace.push({ step: 'read_pricing_conditions', status: 'complete', result: `${pricingData.filteredCount} conditions loaded` });

  // Step 2: Read sales orders via MCP
  trace.push({ step: 'read_sales_orders', status: 'running', tool: 'sap_sales_orders' });
  const ordersData = await callTool('sap_sales_orders', { maxRows: 500 });
  trace.push({ step: 'read_sales_orders', status: 'complete', result: `${ordersData.rowCount} orders loaded` });

  // Step 3: Read sales order items via MCP
  trace.push({ step: 'read_order_items', status: 'running', tool: 'sap_sales_order_items' });
  const itemsData = await callTool('sap_sales_order_items', { maxRows: 500 });
  trace.push({ step: 'read_order_items', status: 'complete', result: `${itemsData.filteredCount} items loaded` });

  // Step 4: Read IDocs for integration correlation
  trace.push({ step: 'read_idocs', status: 'running', tool: 'sap_idoc_list' });
  const idocData = await callTool('sap_idoc_list', { maxRows: 500 });
  trace.push({ step: 'read_idocs', status: 'complete', result: `${idocData.filteredCount} IDocs loaded` });

  // Step 5: Cross-reference analysis
  trace.push({ step: 'cross_reference_analysis', status: 'running' });
  const analysis = _performPricingAnalysis(pricingData, ordersData, itemsData, idocData);
  trace.push({ step: 'cross_reference_analysis', status: 'complete' });

  // Step 6: Generate recommendation
  trace.push({ step: 'generate_recommendation', status: 'running' });
  const recommendation = _generateRecommendation(analysis);
  trace.push({ step: 'generate_recommendation', status: 'complete' });

  const durationMs = Date.now() - startTime;
  trace.push({ step: 'complete', status: 'success', durationMs });

  return {
    agent: 'pricing-agent',
    version: '1.0.0',
    transport: 'MCP (in-memory)',
    mcpServer: 'sap-adt-mcp-server',
    durationMs,
    dataSource: 'live',
    sapSystem: 'S4PCLNT200',
    ...analysis,
    recommendation,
    agentTrace: trace,
  };
}

/**
 * Core pricing analysis logic
 */
function _performPricingAnalysis(pricingData, ordersData, itemsData, idocData) {
  const conditions = pricingData.rows || [];
  const orders = ordersData.rows || [];
  const items = itemsData.rows || [];
  const idocs = idocData.rows || [];

  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');

  // 1. Find expired pricing conditions
  const expiredConditions = conditions.filter(c => {
    if (!c.DATBI || c.DATBI === '00000000' || c.DATBI === '99991231') return false;
    return c.DATBI < today;
  });

  // 2. Find zero-amount conditions (potential errors)
  const zeroAmountConditions = conditions.filter(c =>
    c.KBETR === '0' || c.KBETR === '0.00' || c.KBETR === '0.000' || c.KBETR === '0.0000'
  );

  // 3. Group conditions by type
  const conditionTypeMap = {};
  for (const c of conditions) {
    const type = c.KSCHL || 'UNKNOWN';
    if (!conditionTypeMap[type]) conditionTypeMap[type] = { count: 0, expired: 0, zeroAmount: 0, examples: [] };
    conditionTypeMap[type].count++;
    if (expiredConditions.includes(c)) conditionTypeMap[type].expired++;
    if (zeroAmountConditions.includes(c)) conditionTypeMap[type].zeroAmount++;
    if (conditionTypeMap[type].examples.length < 3) {
      conditionTypeMap[type].examples.push({
        knumh: c.KNUMH,
        amount: c.KBETR,
        currency: c.KONWA || c.WAERS,
        validFrom: c.DATAB,
        validTo: c.DATBI,
      });
    }
  }

  // 4. Analyze sales orders for stuck/blocked indicators
  const stuckOrders = [];
  let blockedRevenue = 0;

  for (const order of orders) {
    // Check for blocking indicators or incomplete status
    const isBlocked = order.FAKSK || order.LIFSK || order.CMGST === 'B' || order.CMGST === 'C';
    const hasRejectReason = order.ABGRU && order.ABGRU !== '' && order.ABGRU !== '00';

    if (isBlocked || hasRejectReason) {
      const netValue = parseFloat(order.NETWR || '0');
      stuckOrders.push({
        orderNumber: order.VBELN,
        orderType: order.AUART,
        customer: order.KUNNR,
        netValue,
        currency: order.WAERK || 'EUR',
        createdOn: order.ERDAT,
        billingBlock: order.FAKSK || '',
        deliveryBlock: order.LIFSK || '',
        creditStatus: order.CMGST || '',
        rejectReason: order.ABGRU || '',
      });
      blockedRevenue += netValue;
    }
  }

  // 5. Find items with pricing issues
  const itemsWithPricingIssues = [];
  for (const item of items) {
    const netPrice = parseFloat(item.NETPR || '0');
    const netValue = parseFloat(item.NETWR || '0');

    // Zero net price or value could indicate pricing condition missing
    if (netPrice === 0 && netValue === 0 && item.ABGRU !== 'ZUAB') {
      itemsWithPricingIssues.push({
        orderNumber: item.VBELN,
        itemNumber: item.POSNR,
        material: item.MATNR,
        quantity: item.KWMENG,
        netPrice,
        netValue,
        plant: item.WERKS,
        rejectReason: item.ABGRU || '',
      });
    }
  }

  // 6. Check failed IDocs that might be related to pricing
  const failedIdocs = idocs.filter(i => {
    const failStatuses = ['51', '56', '61', '63', '65', '40'];
    return failStatuses.includes(i.STATUS);
  });

  const orderRelatedIdocs = idocs.filter(i =>
    i.MESTYP === 'ORDERS' || i.MESTYP === 'ORDRSP' || i.MESTYP === 'INVOIC'
  );

  // 7. Build root cause summary
  const rootCauses = [];

  if (expiredConditions.length > 0) {
    const types = [...new Set(expiredConditions.map(c => c.KSCHL))];
    rootCauses.push({
      type: 'expired_pricing_conditions',
      severity: expiredConditions.length > 10 ? 'critical' : expiredConditions.length > 3 ? 'high' : 'medium',
      detail: `${expiredConditions.length} pricing condition records have expired validity dates`,
      affectedConditionTypes: types,
      count: expiredConditions.length,
    });
  }

  if (zeroAmountConditions.length > 0) {
    rootCauses.push({
      type: 'zero_amount_conditions',
      severity: zeroAmountConditions.length > 20 ? 'high' : 'medium',
      detail: `${zeroAmountConditions.length} pricing conditions have zero amount — may indicate missing or invalid rates`,
      count: zeroAmountConditions.length,
    });
  }

  if (stuckOrders.length > 0) {
    rootCauses.push({
      type: 'blocked_orders',
      severity: blockedRevenue > 500000 ? 'critical' : blockedRevenue > 100000 ? 'high' : 'medium',
      detail: `${stuckOrders.length} sales orders are blocked/stuck with total value ${blockedRevenue.toLocaleString()} ${orders[0]?.WAERK || 'EUR'}`,
      count: stuckOrders.length,
      blockedRevenue,
    });
  }

  if (itemsWithPricingIssues.length > 0) {
    rootCauses.push({
      type: 'items_missing_pricing',
      severity: 'high',
      detail: `${itemsWithPricingIssues.length} order items have zero net price — pricing conditions may be missing or not determined`,
      count: itemsWithPricingIssues.length,
    });
  }

  if (failedIdocs.length > 0 && orderRelatedIdocs.length > 0) {
    rootCauses.push({
      type: 'idoc_pricing_correlation',
      severity: 'medium',
      detail: `${failedIdocs.length} failed IDocs detected, ${orderRelatedIdocs.length} are order-related (ORDERS/INVOIC) — may be linked to pricing issues`,
      failedCount: failedIdocs.length,
      orderRelatedCount: orderRelatedIdocs.length,
    });
  }

  // Overall RAG
  const overallSeverity = rootCauses.some(r => r.severity === 'critical') ? 'Red'
    : rootCauses.some(r => r.severity === 'high') ? 'Red'
    : rootCauses.some(r => r.severity === 'medium') ? 'Amber'
    : 'Green';

  return {
    overallStatus: overallSeverity,
    rootCauses,
    pricingSummary: {
      totalConditions: conditions.length,
      expiredConditions: expiredConditions.length,
      zeroAmountConditions: zeroAmountConditions.length,
      conditionTypes: conditionTypeMap,
    },
    orderSummary: {
      totalOrders: orders.length,
      stuckOrders: stuckOrders.length,
      blockedRevenue: Math.round(blockedRevenue * 100) / 100,
      currency: orders[0]?.WAERK || 'EUR',
      stuckOrderDetails: stuckOrders.slice(0, 10), // top 10
    },
    itemSummary: {
      totalItems: items.length,
      itemsWithPricingIssues: itemsWithPricingIssues.length,
      issueDetails: itemsWithPricingIssues.slice(0, 10),
    },
    idocCorrelation: {
      totalIdocs: idocs.length,
      failedIdocs: failedIdocs.length,
      orderRelatedIdocs: orderRelatedIdocs.length,
      idocSummary: idocData.summary,
    },
  };
}

/**
 * Generate actionable recommendation
 */
function _generateRecommendation(analysis) {
  const actions = [];

  for (const cause of analysis.rootCauses) {
    switch (cause.type) {
      case 'expired_pricing_conditions':
        actions.push({
          priority: 1,
          action: 'Extend pricing condition validity',
          detail: `${cause.count} expired conditions found for types: ${cause.affectedConditionTypes.join(', ')}. Use transaction VK12 to extend validity dates. For bulk updates, use LSMW or BAPI_PRICES_CONDITIONS.`,
          effort: 'Medium',
          risk: 'Low',
          automatable: true,
        });
        break;

      case 'zero_amount_conditions':
        actions.push({
          priority: 2,
          action: 'Review zero-amount pricing conditions',
          detail: `${cause.count} conditions with zero amount detected. Verify if these are intentional (free goods, promotional) or errors. Check in VK13 and validate pricing procedure assignment.`,
          effort: 'Medium',
          risk: 'Medium',
          automatable: false,
        });
        break;

      case 'blocked_orders':
        actions.push({
          priority: 1,
          action: 'Unblock stuck sales orders',
          detail: `${cause.count} orders blocked with ${cause.blockedRevenue.toLocaleString()} revenue at risk. Review billing blocks (FAKSK), delivery blocks (LIFSK), and credit status (CMGST) in VA02/VA03.`,
          effort: 'High',
          risk: 'Medium',
          automatable: true,
        });
        break;

      case 'items_missing_pricing':
        actions.push({
          priority: 1,
          action: 'Fix missing pricing on order items',
          detail: `${cause.count} line items have zero net price. Run pricing re-determination in VA02 (Conditions tab → Update prices). Check pricing procedure assignment and condition exclusion groups.`,
          effort: 'Medium',
          risk: 'Low',
          automatable: true,
        });
        break;

      case 'idoc_pricing_correlation':
        actions.push({
          priority: 3,
          action: 'Investigate order-related IDoc failures',
          detail: `${cause.failedCount} failed IDocs detected, ${cause.orderRelatedCount} related to order processing. Check BD87 for reprocessing options and partner profile configuration in WE20.`,
          effort: 'Low',
          risk: 'Low',
          automatable: true,
        });
        break;
    }
  }

  // Sort by priority
  actions.sort((a, b) => a.priority - b.priority);

  return {
    overallRecommendation: actions.length > 0
      ? `${actions.length} actions identified. Highest priority: ${actions[0]?.action || 'None'}`
      : 'No pricing issues detected. All conditions appear valid.',
    actions,
    estimatedResolutionTime: actions.length > 3 ? '2-4 hours' : actions.length > 0 ? '30-60 minutes' : 'N/A',
    requiresApproval: actions.some(a => a.risk === 'Medium' || a.risk === 'High'),
  };
}

// ============================================================
// Exports
// ============================================================

module.exports = {
  analyzePricingIssues,
  callTool,
  listTools,
};
