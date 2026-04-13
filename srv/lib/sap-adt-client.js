/**
 * SAP ADT (ABAP Development Tools) Client
 *
 * Uses the ADT Data Preview Freestyle endpoint to execute ABAP SQL queries
 * directly on SAP tables. This bypasses OData Gateway system alias requirements
 * and SOAP RFC activation requirements.
 *
 * Endpoint: POST /sap/bc/adt/datapreview/freestyle
 * Requires: CSRF token from GET /sap/bc/adt/discovery
 * Auth: Basic HTTP authentication
 */

const axios = require('axios');
require('dotenv').config();

const SAP_HOST = process.env.SAP_ASHOST || '10.224.79.84';
const SAP_HTTP_PORT = process.env.SAP_HTTP_PORT || '8003';
const SAP_CLIENT = process.env.SAP_CLIENT || '200';
const SAP_USER = process.env.SAP_USER || 'DEEMOR';
const SAP_PASSWD = process.env.SAP_PASSWD || 'Deloitte@2026';

const BASE_URL = `http://${SAP_HOST}:${SAP_HTTP_PORT}`;
const AUTH_B64 = Buffer.from(`${SAP_USER}:${SAP_PASSWD}`).toString('base64');

let _csrfToken = null;
let _cookies = null;
let _tokenExpiry = 0;
const TOKEN_TTL = 10 * 60 * 1000; // 10 min

/**
 * Get or refresh CSRF token and session cookie
 */
async function _ensureSession() {
  if (_csrfToken && Date.now() < _tokenExpiry) return;

  const r = await axios.get(`${BASE_URL}/sap/bc/adt/discovery`, {
    headers: {
      'sap-client': SAP_CLIENT,
      'Authorization': `Basic ${AUTH_B64}`,
      'X-CSRF-Token': 'Fetch',
    },
    timeout: 15000,
  });

  _csrfToken = r.headers['x-csrf-token'];
  _cookies = (r.headers['set-cookie'] || []).map(c => c.split(';')[0]).join('; ');
  _tokenExpiry = Date.now() + TOKEN_TTL;
}

/**
 * Execute an ABAP SQL query via ADT Data Preview
 *
 * IMPORTANT: Due to HANA license restrictions on this system,
 * only SELECT * FROM <table> UP TO <n> ROWS is reliably supported.
 * WHERE, GROUP BY, COUNT etc. may return SQL code 437.
 * Filter/aggregate in Node.js after fetching all rows.
 *
 * @param {string} sql - ABAP SQL query (e.g., "SELECT * FROM EDIDC UP TO 100 ROWS")
 * @returns {Promise<{totalRows: number, queryTime: number, columns: string[], rows: object[]}>}
 */
async function executeQuery(sql) {
  await _ensureSession();

  const r = await axios.post(
    `${BASE_URL}/sap/bc/adt/datapreview/freestyle`,
    sql,
    {
      headers: {
        'sap-client': SAP_CLIENT,
        'Authorization': `Basic ${AUTH_B64}`,
        'X-CSRF-Token': _csrfToken,
        'Cookie': _cookies,
        'Content-Type': 'text/plain',
      },
      timeout: 30000,
    }
  );

  return _parseResponse(r.data);
}

/**
 * Parse XML response from ADT Data Preview into structured data
 */
function _parseResponse(xml) {
  const totalRows = parseInt((xml.match(/<dataPreview:totalRows>(\d+)</) || [, '0'])[1]);
  const queryTime = parseFloat((xml.match(/queryExecutionTime>([^<]+)</) || [, '0'])[1]);

  // Extract column metadata and data
  const sections = xml.split('<dataPreview:metadata ').slice(1);
  const columns = [];
  const columnData = [];

  for (const section of sections) {
    const nameMatch = section.match(/dataPreview:name="([^"]+)"/);
    if (!nameMatch) continue;

    const colName = nameMatch[1];
    columns.push(colName);

    const dataMatches = (section.match(/<dataPreview:data>([^<]*)<\/dataPreview:data>/g) || [])
      .map(m => m.replace(/<\/?dataPreview:data>/g, ''));
    columnData.push(dataMatches);
  }

  // Transpose to row-oriented format
  const rowCount = columnData[0] ? columnData[0].length : 0;
  const rows = [];
  for (let i = 0; i < rowCount; i++) {
    const row = {};
    columns.forEach((col, ci) => {
      row[col] = (columnData[ci] || [])[i] || '';
    });
    rows.push(row);
  }

  return { totalRows, queryTime, columns, rows };
}

/**
 * Read all rows from a table (uses SELECT * ... UP TO n ROWS)
 */
async function readTable(tableName, maxRows = 500) {
  return executeQuery(`SELECT * FROM ${tableName} UP TO ${maxRows} ROWS`);
}

/**
 * Test SAP connectivity via ADT
 */
async function testConnection() {
  try {
    await _ensureSession();
    // Quick test — read T000 (small table, always accessible)
    const result = await readTable('T000', 10);
    return {
      connected: true,
      method: 'ADT Data Preview (Freestyle SQL)',
      host: SAP_HOST,
      port: SAP_HTTP_PORT,
      client: SAP_CLIENT,
      user: SAP_USER,
      systemClients: result.rows.length,
      message: `Connected to SAP ${SAP_HOST}:${SAP_HTTP_PORT} client ${SAP_CLIENT} via ADT — ${result.rows.length} clients found`,
    };
  } catch (err) {
    return {
      connected: false,
      method: 'ADT Data Preview',
      host: SAP_HOST,
      error: err.message,
    };
  }
}

/**
 * Get SAP system info from T000
 */
async function getSystemInfo() {
  const result = await readTable('T000', 10);
  return result.rows.map(r => ({
    client: r.MANDT,
    name: r.CCCATEGORY === 'S' ? 'SAP Reference' : r.MTEXT,
    description: r.MTEXT,
    city: r.ORT01,
    currency: r.MWAER,
    lastChanged: r.CHANGEDATE,
  }));
}

module.exports = {
  executeQuery,
  readTable,
  testConnection,
  getSystemInfo,
};
