/**
 * SAP MCP Server — Custom Model Context Protocol server
 *
 * Exposes SAP S/4HANA on-prem data as MCP tools via the ADT Data Preview
 * freestyle SQL endpoint. This replaces odata-mcp-proxy since OData services
 * are blocked by System Alias issues on this system.
 *
 * Tools exposed:
 *   sap_test_connection       — Test SAP connectivity
 *   sap_read_table            — Read any SAP table (SELECT * UP TO N ROWS)
 *   sap_query                 — Execute ABAP SQL query
 *   sap_pricing_conditions    — Read pricing conditions from KONP
 *   sap_sales_orders          — Read sales orders from VBAK
 *   sap_sales_order_items     — Read sales order line items from VBAP
 *   sap_idoc_list             — Read IDocs from EDIDC
 *   sap_system_info           — Get SAP system info from T000
 *
 * Transports: stdio (for local agents) or streamable-http (for remote)
 */

const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');
const adtClient = require('../lib/sap-adt-client');

// ============================================================
// Create MCP Server
// ============================================================

const server = new McpServer({
  name: 'sap-adt-mcp-server',
  version: '1.0.0',
  description: 'SAP S/4HANA on-prem data access via ADT Data Preview freestyle SQL',
});

// ============================================================
// Tool Definitions (using Zod schemas as required by MCP SDK v1.29+)
// ============================================================

// 1. Test Connection
server.tool(
  'sap_test_connection',
  'Test connectivity to the SAP S/4HANA system. Returns connection status, host, client, and user info.',
  {},
  async () => {
    try {
      const result = await adtClient.testConnection();
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      return { content: [{ type: 'text', text: `Connection failed: ${err.message}` }], isError: true };
    }
  }
);

// 2. Read Table (generic)
server.tool(
  'sap_read_table',
  'Read rows from any SAP database table. Uses SELECT * FROM <table> UP TO <maxRows> ROWS. Returns column names and row data as JSON.',
  {
    tableName: z.string().describe('SAP table name (e.g., KONP, VBAK, VBAP, EDIDC, T000, MARA, KNA1)'),
    maxRows: z.number().optional().default(500).describe('Maximum rows to fetch (default 500, max 5000)'),
  },
  async ({ tableName, maxRows }) => {
    try {
      const limit = Math.min(maxRows || 500, 5000);
      const result = await adtClient.readTable(tableName.toUpperCase(), limit);
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            table: tableName.toUpperCase(),
            totalRows: result.totalRows,
            columns: result.columns,
            rowCount: result.rows.length,
            rows: result.rows,
          }, null, 2)
        }]
      };
    } catch (err) {
      return { content: [{ type: 'text', text: `Error reading ${tableName}: ${err.message}` }], isError: true };
    }
  }
);

// 3. Execute Query (freestyle SQL)
server.tool(
  'sap_query',
  'Execute an ABAP SQL query via ADT Data Preview. NOTE: Due to HANA license restrictions, only SELECT * FROM <table> UP TO <n> ROWS is reliably supported. WHERE/GROUP BY/COUNT may fail with SQL code 437 on some tables.',
  {
    sql: z.string().describe('ABAP SQL query (e.g., "SELECT * FROM KONP UP TO 100 ROWS")'),
  },
  async ({ sql }) => {
    try {
      const result = await adtClient.executeQuery(sql);
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            query: sql,
            totalRows: result.totalRows,
            queryTime: result.queryTime,
            columns: result.columns,
            rowCount: result.rows.length,
            rows: result.rows,
          }, null, 2)
        }]
      };
    } catch (err) {
      return { content: [{ type: 'text', text: `Query failed: ${err.message}` }], isError: true };
    }
  }
);

// 4. Pricing Conditions (KONP — specialized view)
server.tool(
  'sap_pricing_conditions',
  'Read SAP pricing condition records from KONP table. Returns condition type, amount, validity dates, currency, and scale info. Use this to investigate pricing errors, expired conditions, or missing condition records.',
  {
    maxRows: z.number().optional().default(1000).describe('Maximum rows (default 1000)'),
    conditionType: z.string().optional().default('').describe('Filter by condition type (e.g., ZPR1, PR00, MWST). Leave empty for all.'),
  },
  async ({ maxRows, conditionType }) => {
    try {
      const limit = Math.min(maxRows || 1000, 5000);
      const result = await adtClient.readTable('KONP', limit);

      let rows = result.rows;
      if (conditionType) {
        rows = rows.filter(r => r.KSCHL === conditionType.toUpperCase());
      }

      const summary = _analyzePricingConditions(rows);

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            table: 'KONP',
            totalInTable: result.totalRows,
            filteredCount: rows.length,
            conditionType: conditionType || 'ALL',
            summary,
            columns: result.columns,
            rows,
          }, null, 2)
        }]
      };
    } catch (err) {
      return { content: [{ type: 'text', text: `Error reading pricing conditions: ${err.message}` }], isError: true };
    }
  }
);

// 5. Sales Orders (VBAK — specialized view)
server.tool(
  'sap_sales_orders',
  'Read SAP sales order headers from VBAK table. Returns order number, type, status, dates, customer, net value, and currency. Use this to find stuck/blocked orders or investigate order flow issues.',
  {
    maxRows: z.number().optional().default(500).describe('Maximum rows (default 500)'),
  },
  async ({ maxRows }) => {
    try {
      const limit = Math.min(maxRows || 500, 5000);
      const result = await adtClient.readTable('VBAK', limit);

      const summary = _analyzeSalesOrders(result.rows);

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            table: 'VBAK',
            totalOrders: result.totalRows,
            rowCount: result.rows.length,
            summary,
            columns: result.columns,
            rows: result.rows,
          }, null, 2)
        }]
      };
    } catch (err) {
      return { content: [{ type: 'text', text: `Error reading sales orders: ${err.message}` }], isError: true };
    }
  }
);

// 6. Sales Order Items (VBAP — specialized view)
server.tool(
  'sap_sales_order_items',
  'Read SAP sales order line items from VBAP table. Returns item details including material, quantity, net value, pricing info, and rejection indicators. Cross-reference with VBAK for full order picture.',
  {
    maxRows: z.number().optional().default(500).describe('Maximum rows (default 500)'),
    orderNumber: z.string().optional().default('').describe('Filter by sales order number (VBELN). Leave empty for all.'),
  },
  async ({ maxRows, orderNumber }) => {
    try {
      const limit = Math.min(maxRows || 500, 5000);
      const result = await adtClient.readTable('VBAP', limit);

      let rows = result.rows;
      if (orderNumber) {
        rows = rows.filter(r => r.VBELN === orderNumber.padStart(10, '0'));
      }

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            table: 'VBAP',
            totalItems: result.totalRows,
            filteredCount: rows.length,
            orderFilter: orderNumber || 'ALL',
            columns: result.columns,
            rows,
          }, null, 2)
        }]
      };
    } catch (err) {
      return { content: [{ type: 'text', text: `Error reading sales order items: ${err.message}` }], isError: true };
    }
  }
);

// 7. IDoc List (EDIDC — specialized view)
server.tool(
  'sap_idoc_list',
  'Read IDoc control records from EDIDC table. Returns document number, status, message type, partner, direction, timestamps. Use this for IDoc monitoring and failure analysis.',
  {
    maxRows: z.number().optional().default(500).describe('Maximum rows (default 500)'),
    statusFilter: z.string().optional().default('').describe('Filter by IDoc status code (e.g., 03=success, 51=error). Leave empty for all.'),
  },
  async ({ maxRows, statusFilter }) => {
    try {
      const limit = Math.min(maxRows || 500, 5000);
      const result = await adtClient.readTable('EDIDC', limit);

      let rows = result.rows;
      if (statusFilter) {
        rows = rows.filter(r => r.STATUS === statusFilter.padStart(2, '0'));
      }

      const summary = _analyzeIdocs(rows);

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            table: 'EDIDC',
            totalIdocs: result.totalRows,
            filteredCount: rows.length,
            statusFilter: statusFilter || 'ALL',
            summary,
            columns: result.columns,
            rows,
          }, null, 2)
        }]
      };
    } catch (err) {
      return { content: [{ type: 'text', text: `Error reading IDocs: ${err.message}` }], isError: true };
    }
  }
);

// 8. System Info
server.tool(
  'sap_system_info',
  'Get SAP system information including client list, system description, and currency settings from T000.',
  {},
  async () => {
    try {
      const info = await adtClient.getSystemInfo();
      return { content: [{ type: 'text', text: JSON.stringify(info, null, 2) }] };
    } catch (err) {
      return { content: [{ type: 'text', text: `Error getting system info: ${err.message}` }], isError: true };
    }
  }
);

// ============================================================
// Analysis Helpers
// ============================================================

function _analyzePricingConditions(rows) {
  const conditionTypes = {};
  let expiredCount = 0;
  let zeroAmountCount = 0;
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');

  for (const r of rows) {
    const type = r.KSCHL || 'UNKNOWN';
    conditionTypes[type] = (conditionTypes[type] || 0) + 1;

    if (r.DATBI && r.DATBI < today && r.DATBI !== '00000000') {
      expiredCount++;
    }

    if (r.KBETR === '0' || r.KBETR === '0.00' || r.KBETR === '0.000') {
      zeroAmountCount++;
    }
  }

  return {
    totalConditions: rows.length,
    conditionTypeBreakdown: conditionTypes,
    expiredConditions: expiredCount,
    zeroAmountConditions: zeroAmountCount,
    uniqueConditionTypes: Object.keys(conditionTypes).length,
  };
}

function _analyzeSalesOrders(rows) {
  const orderTypes = {};
  const statusCounts = {};
  let totalNetValue = 0;

  for (const r of rows) {
    const type = r.AUART || 'UNKNOWN';
    orderTypes[type] = (orderTypes[type] || 0) + 1;

    const status = r.GBSTK || r.ABSTK || 'UNKNOWN';
    statusCounts[status] = (statusCounts[status] || 0) + 1;

    const netVal = parseFloat(r.NETWR || '0');
    if (!isNaN(netVal)) totalNetValue += netVal;
  }

  return {
    totalOrders: rows.length,
    orderTypeBreakdown: orderTypes,
    statusBreakdown: statusCounts,
    totalNetValue: Math.round(totalNetValue * 100) / 100,
    currency: rows[0]?.WAERK || 'EUR',
  };
}

function _analyzeIdocs(rows) {
  const statusCounts = {};
  const messageTypes = {};
  let failedCount = 0;
  const failedStatuses = ['51', '56', '61', '63', '65', '40', '26', '29', '30', '32', '37', '38', '42'];

  for (const r of rows) {
    const status = r.STATUS || 'UNKNOWN';
    statusCounts[status] = (statusCounts[status] || 0) + 1;

    const mestype = r.MESTYP || 'UNKNOWN';
    messageTypes[mestype] = (messageTypes[mestype] || 0) + 1;

    if (failedStatuses.includes(status)) failedCount++;
  }

  return {
    totalIdocs: rows.length,
    failedCount,
    successRate: rows.length > 0 ? Math.round(((rows.length - failedCount) / rows.length) * 10000) / 100 : 0,
    statusBreakdown: statusCounts,
    messageTypeBreakdown: messageTypes,
  };
}

// ============================================================
// Server Startup
// ============================================================

async function startStdio() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[SAP MCP Server] Running on stdio transport');
}

module.exports = { server, startStdio };

if (require.main === module) {
  startStdio().catch(err => {
    console.error('[SAP MCP Server] Fatal error:', err);
    process.exit(1);
  });
}
