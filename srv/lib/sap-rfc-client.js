/**
 * SAP RFC Client — Dual-approach: HTTP/OData (primary) + node-rfc (optional fallback)
 *
 * Connects to SAP system via HTTP-based RFC calls. Falls back to node-rfc
 * if SAP NW RFC SDK is installed, and finally to mock data for offline dev.
 */

const SAPSoapClient = require('./sap-soap-client');

// Lazy-load node-rfc — only if SDK is installed
let noderfc = null;
try {
  noderfc = require('node-rfc');
} catch (_) {
  // node-rfc not available — that's fine, we use HTTP approach
}

/**
 * Connection configuration from environment
 */
function _getConnConfig() {
  return {
    ashost: process.env.SAP_ASHOST || '10.224.79.84',
    sysnr: process.env.SAP_SYSNR || '03',
    client: process.env.SAP_CLIENT || '200',
    user: process.env.SAP_USER || 'DEEMOR',
    passwd: process.env.SAP_PASSWD || '',
    lang: process.env.SAP_LANG || 'EN',
    httpPort: process.env.SAP_HTTP_PORT || '8003',
    httpsPort: process.env.SAP_HTTPS_PORT || '44303',
    connectTimeout: parseInt(process.env.SAP_CONNECT_TIMEOUT || '5000', 10),
    requestTimeout: parseInt(process.env.SAP_REQUEST_TIMEOUT || '30000', 10),
  };
}

/**
 * Build base URL for SAP HTTP access
 */
function _getBaseUrl(config) {
  return `http://${config.ashost}:${config.httpPort}`;
}

/**
 * Build authorization header (Basic auth)
 */
function _getAuthHeader(config) {
  const creds = Buffer.from(`${config.user}:${config.passwd}`).toString('base64');
  return `Basic ${creds}`;
}

// ---- Approach A: OData over HTTP ----

/**
 * Call an OData service on the SAP system
 *
 * @param {string} servicePath - e.g. '/sap/opu/odata/sap/API_IDOC_SRV'
 * @param {string} entitySet - e.g. 'A_IDOCHeader'
 * @param {object} queryParams - OData $filter, $select, $top, etc.
 * @returns {Array} result set
 */
async function callOData(servicePath, entitySet, queryParams = {}) {
  const config = _getConnConfig();
  const baseUrl = _getBaseUrl(config);

  const qsParts = [];
  if (queryParams.$filter) qsParts.push(`$filter=${queryParams.$filter}`);
  if (queryParams.$select) qsParts.push(`$select=${queryParams.$select}`);
  if (queryParams.$top) qsParts.push(`$top=${queryParams.$top}`);
  if (queryParams.$skip) qsParts.push(`$skip=${queryParams.$skip}`);
  if (queryParams.$orderby) qsParts.push(`$orderby=${queryParams.$orderby}`);
  qsParts.push('$format=json');

  const url = `${baseUrl}${servicePath}/${entitySet}?${qsParts.join('&')}`;

  const axios = require('axios');
  const response = await axios.get(url, {
    headers: {
      'Authorization': _getAuthHeader(config),
      'Accept': 'application/json',
      'sap-client': config.client,
    },
    timeout: config.requestTimeout,
    validateStatus: (status) => status < 500,
  });

  if (response.status === 401) {
    throw new Error('SAP authentication failed — check SAP_USER/SAP_PASSWD');
  }
  if (response.status === 403) {
    throw new Error('SAP authorization error — user lacks permissions for this service');
  }
  if (response.status === 404) {
    throw new Error(`SAP OData service not found: ${servicePath}/${entitySet}`);
  }
  if (response.status >= 400) {
    throw new Error(`SAP OData error ${response.status}: ${JSON.stringify(response.data)}`);
  }

  const data = response.data;
  return data.d?.results || data.d || data.value || [];
}

// ---- Approach B: SOAP/RFC over HTTP ----

/**
 * Call an RFC function module via SOAP over HTTP
 *
 * @param {string} functionModule - e.g. 'RFC_READ_TABLE'
 * @param {object} params - RFC import parameters
 * @returns {object} RFC export/table parameters
 */
async function callRfcViaSoap(functionModule, params) {
  const config = _getConnConfig();
  const soapClient = new SAPSoapClient({
    host: config.ashost,
    port: config.httpPort,
    client: config.client,
    user: config.user,
    password: config.passwd,
    timeout: config.requestTimeout,
  });

  return await soapClient.callFunction(functionModule, params);
}

// ---- Approach C: node-rfc (native) ----

let _rfcPool = null;

/**
 * Call RFC via node-rfc (requires SAP NW RFC SDK installed)
 *
 * @param {string} functionModule
 * @param {object} params
 * @returns {object} RFC result
 */
async function callRfcNative(functionModule, params) {
  if (!noderfc) {
    throw new Error('node-rfc not available — SAP NW RFC SDK not installed');
  }

  const config = _getConnConfig();

  if (!_rfcPool) {
    _rfcPool = new noderfc.Pool({
      connectionParameters: {
        ashost: config.ashost,
        sysnr: config.sysnr,
        client: config.client,
        user: config.user,
        passwd: config.passwd,
        lang: config.lang,
      },
    });
  }

  const client = await _rfcPool.acquire();
  try {
    const result = await client.call(functionModule, params);
    return result;
  } finally {
    await _rfcPool.release(client);
  }
}

// ---- Unified call with cascading fallback ----

/**
 * Call an RFC function module — tries multiple approaches in order:
 * 1. SOAP/RFC over HTTP (works without SDK, just needs SAP ICF service active)
 * 2. Native node-rfc (if SAP NW RFC SDK installed)
 * 3. Throws error (caller should handle mock fallback)
 *
 * @param {string} functionModule
 * @param {object} params
 * @returns {object} RFC result
 */
async function callRFC(functionModule, params) {
  const errors = [];

  // Approach 1: SOAP over HTTP
  try {
    console.log(`[SAP RFC Client] Trying SOAP/HTTP for ${functionModule}...`);
    const result = await callRfcViaSoap(functionModule, params);
    console.log(`[SAP RFC Client] SOAP/HTTP success for ${functionModule}`);
    return result;
  } catch (err) {
    errors.push(`SOAP: ${err.message}`);
    console.warn(`[SAP RFC Client] SOAP/HTTP failed for ${functionModule}: ${err.message}`);
  }

  // Approach 2: Native node-rfc
  if (noderfc) {
    try {
      console.log(`[SAP RFC Client] Trying native node-rfc for ${functionModule}...`);
      const result = await callRfcNative(functionModule, params);
      console.log(`[SAP RFC Client] Native RFC success for ${functionModule}`);
      return result;
    } catch (err) {
      errors.push(`node-rfc: ${err.message}`);
      console.warn(`[SAP RFC Client] Native RFC failed for ${functionModule}: ${err.message}`);
    }
  }

  // All approaches failed
  const allErrors = errors.join(' | ');
  throw new Error(`All RFC approaches failed for ${functionModule}: ${allErrors}`);
}

// ---- Connection Test ----

/**
 * Test connectivity to the SAP system.
 * Returns { reachable, method, latencyMs, error? }
 */
async function testConnection() {
  const config = _getConnConfig();
  const baseUrl = _getBaseUrl(config);
  const startTime = Date.now();

  // Test 1: HTTP ping — try to reach the SAP ICF
  try {
    const axios = require('axios');
    const response = await axios.get(`${baseUrl}/sap/public/ping`, {
      headers: {
        'sap-client': config.client,
      },
      timeout: config.connectTimeout,
      validateStatus: () => true,
    });
    const latencyMs = Date.now() - startTime;

    if (response.status < 500) {
      return {
        reachable: true,
        method: 'HTTP',
        latencyMs,
        httpStatus: response.status,
        message: `SAP system responded (HTTP ${response.status}) in ${latencyMs}ms`,
      };
    }
  } catch (httpErr) {
    // HTTP failed — try SOAP
  }

  // Test 2: Try a lightweight RFC call via SOAP
  try {
    const soapStart = Date.now();
    await callRfcViaSoap('RFC_PING', {});
    const latencyMs = Date.now() - soapStart;
    return {
      reachable: true,
      method: 'SOAP',
      latencyMs,
      message: `SAP system responded via SOAP RFC_PING in ${latencyMs}ms`,
    };
  } catch (soapErr) {
    // SOAP failed too
  }

  // Test 3: Native node-rfc
  if (noderfc) {
    try {
      const rfcStart = Date.now();
      await callRfcNative('RFC_PING', {});
      const latencyMs = Date.now() - rfcStart;
      return {
        reachable: true,
        method: 'node-rfc',
        latencyMs,
        message: `SAP system responded via native RFC in ${latencyMs}ms`,
      };
    } catch (_) {
      // Native also failed
    }
  }

  const latencyMs = Date.now() - startTime;
  return {
    reachable: false,
    method: 'none',
    latencyMs,
    message: `SAP system at ${config.ashost}:${config.httpPort} is not reachable (tried HTTP, SOAP${noderfc ? ', node-rfc' : ''})`,
  };
}

module.exports = {
  callOData,
  callRfcViaSoap,
  callRfcNative,
  callRFC,
  testConnection,
  getConfig: _getConnConfig,
};
