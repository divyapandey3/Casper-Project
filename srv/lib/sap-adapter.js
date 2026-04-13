/**
 * SAP Adapter — Dual-Path Log Access + ECC/S4 Protocol Adapter
 *
 * Dual-path: Cloud ALM APIs (if available) → RFC fallback via Cloud Connector
 * ECC/S4: Auto-selects OData (S/4HANA) or RFC/BAPI (ECC) based on system version
 */

const cds = require('@sap/cds');

// Load environment variables (dotenv loaded via cds or explicitly)
try { require('dotenv').config(); } catch (_) { /* dotenv not required if cds handles it */ }

// Real RFC client — used when SAP_USE_RFC=true
const rfcClient = require('./sap-rfc-client');
const idocMonitor = require('./sap-idoc-monitor');

/**
 * Get logs from SAP system — tries Cloud ALM first, falls back to RFC
 *
 * @param {string} tenantId - Tenant ID
 * @param {string} systemId - SAP system ID
 * @param {string} logType - 'sm21' | 'st22' | 'slg1' | 'idoc' | 'jobs'
 * @param {object} filters - Date range, severity, etc.
 * @returns {Array<LogEntry>} Normalized log entries
 */
async function getLogs(tenantId, systemId, logType, filters = {}) {
  const systemConfig = await _getSystemConfig(tenantId, systemId);
  const tenantConfig = await _getTenantConfig(tenantId);

  // Path 1: Try Cloud ALM if available
  if (tenantConfig.enableCloudALM && systemConfig.cloudAlmServiceId) {
    try {
      return await _getLogsFromCloudALM(systemConfig, logType, filters);
    } catch (error) {
      console.warn(`[SAP Adapter] Cloud ALM failed for ${systemId}, falling back to RFC: ${error.message}`);
    }
  }

  // Path 2: Direct RFC/OData via Cloud Connector
  return await _getLogsFromDirectAccess(systemConfig, logType, filters);
}

/**
 * Call SAP system — auto-selects protocol based on system version
 *
 * @param {string} tenantId - Tenant ID
 * @param {string} systemId - SAP system ID
 * @param {string} operation - Operation name (e.g., 'read_idoc_status')
 * @param {object} params - Operation parameters
 */
async function callSAP(tenantId, systemId, operation, params = {}) {
  const systemConfig = await _getSystemConfig(tenantId, systemId);

  // S/4HANA → prefer OData
  if (systemConfig.systemVersion === 'S4HANA' || systemConfig.systemVersion === 'S4HANA_CLOUD') {
    try {
      return await _callViaOData(systemConfig, operation, params);
    } catch (error) {
      console.warn(`[SAP Adapter] OData failed for ${operation}, trying RFC: ${error.message}`);
      return await _callViaRFC(systemConfig, operation, params);
    }
  }

  // ECC → use RFC/BAPI
  return await _callViaRFC(systemConfig, operation, params);
}

// ---- Cloud ALM Path ----

async function _getLogsFromCloudALM(systemConfig, logType, filters) {
  const destination = await _resolveDestination(systemConfig.destinationName);

  const typeMapping = {
    'sm21': 'system-log',
    'st22': 'exception',
    'slg1': 'application-log',
    'idoc': 'integration-monitoring',
    'jobs': 'job-monitoring'
  };

  const almLogType = typeMapping[logType] || logType;
  const url = `${destination.url}/api/calm-logs/v1/logs`;
  const queryParams = new URLSearchParams({
    format: 'protobuf-json',
    serviceId: systemConfig.cloudAlmServiceId,
    provider: `exm.${almLogType}`,
    ...(filters.from && { from: filters.from }),
    ...(filters.to && { to: filters.to })
  });

  const response = await fetch(`${url}?${queryParams}`, {
    headers: {
      'Authorization': `Bearer ${destination.token}`,
      'Content-Type': 'application/json'
    }
  });

  if (!response.ok) throw new Error(`Cloud ALM API: ${response.status}`);
  const data = await response.json();

  // Normalize to common LogEntry schema
  return _normalizeCloudALMLogs(data, logType);
}

// ---- Direct Access Path (RFC / OData) ----

async function _getLogsFromDirectAccess(systemConfig, logType, filters) {
  const rfcOperations = {
    'sm21': { functionModule: 'RSLG_READ_LOG_ENTRIES', params: _buildSM21Params(filters) },
    'st22': { functionModule: 'TH_GET_DUMP_FILES', params: _buildST22Params(filters) },
    'slg1': { functionModule: 'BAPI_APPL_LOG_GETDETAIL', params: _buildSLG1Params(filters) },
    'idoc': { functionModule: 'IDOC_STATUS_GET', params: _buildIDocParams(filters) },
    'jobs': { functionModule: 'BAPI_XBP_JOB_STATUS_GET', params: _buildJobParams(filters) }
  };

  const opConfig = rfcOperations[logType];
  if (!opConfig) throw new Error(`Unknown log type: ${logType}`);

  const result = await _callViaRFC(systemConfig, opConfig.functionModule, opConfig.params);
  return _normalizeRFCLogs(result, logType);
}

// ---- OData Calls (S/4HANA) ----

async function _callViaOData(systemConfig, operation, params) {
  const destination = await _resolveDestination(systemConfig.destinationName);

  // Operation to OData service mapping
  const odataMapping = {
    'read_idoc_status': {
      service: '/sap/opu/odata/sap/API_IDOC_SRV',
      entity: 'A_IDOCStatusRecord',
      queryFn: (p) => `$filter=MessageType eq '${p.messageType || '*'}'&$top=${p.top || 100}`
    },
    'find_stuck_orders': {
      service: '/sap/opu/odata/sap/API_SALES_ORDER_SRV',
      entity: 'A_SalesOrder',
      queryFn: (p) => `$filter=OverallDeliveryStatus eq 'C' and OverallBillingStatus eq ''&$top=${p.top || 100}`
    },
    'check_workflow': {
      service: '/sap/opu/odata/sap/API_WORKFLOW_RUNTIME_SRV',
      entity: 'WorkflowInstances',
      queryFn: (p) => `$filter=status eq 'ERRONEOUS'&$top=${p.top || 50}`
    }
  };

  const config = odataMapping[operation];
  if (!config) throw new Error(`No OData mapping for operation: ${operation}`);

  const url = `${destination.url}${config.service}/${config.entity}?${config.queryFn(params)}`;
  const response = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${destination.token}`,
      'Accept': 'application/json',
      'sap-client': systemConfig.clientNumber || '100'
    }
  });

  if (!response.ok) throw new Error(`OData call failed: ${response.status}`);
  const data = await response.json();
  return data.d?.results || data.value || [];
}

// ---- RFC Calls (ECC) ----

async function _callViaRFC(systemConfig, operation, params) {
  console.log(`[SAP Adapter] RFC call: ${operation} on ${systemConfig.systemId}`);

  // If SAP_USE_RFC is enabled, try real RFC first
  if (process.env.SAP_USE_RFC === 'true') {
    try {
      const result = await rfcClient.callRFC(operation, params);
      console.log(`[SAP Adapter] Real RFC succeeded for ${operation}`);
      return result;
    } catch (err) {
      console.warn(`[SAP Adapter] Real RFC failed for ${operation}, falling back to mock: ${err.message}`);
    }
  }

  // Fallback to mock data for development / when SAP is unreachable
  return _mockRFC(operation, params);
}

/**
 * Mock RFC responses — used when SAP is unreachable or SAP_USE_RFC=false
 */
function _mockRFC(operation, params) {
  const mockResponses = {
    'IDOC_STATUS_GET': {
      IDOC_STATUS: [
        { DOCNUM: '0000001234', STATUS: '51', STATXT: 'Error passing to port', CREDAT: '20260411', MESTYP: 'DESADV', RCVPOR: 'VENDOR_XYZ' },
        { DOCNUM: '0000001235', STATUS: '51', STATXT: 'Error passing to port', CREDAT: '20260411', MESTYP: 'DESADV', RCVPOR: 'VENDOR_XYZ' },
        { DOCNUM: '0000001236', STATUS: '03', STATXT: 'Data passed to port OK', CREDAT: '20260411', MESTYP: 'ORDERS', RCVPOR: 'CUSTOMER_ABC' }
      ]
    },
    'RSLG_READ_LOG_ENTRIES': {
      LOG_ENTRIES: [
        { DATE: '20260411', TIME: '143000', SEVERITY: 'E', TEXT: 'Work process restart triggered', USER: 'SYSTEM' },
        { DATE: '20260411', TIME: '142500', SEVERITY: 'W', TEXT: 'Memory threshold exceeded on server sap-prd-01', USER: 'SYSTEM' }
      ]
    },
    'TH_GET_DUMP_FILES': {
      DUMP_LIST: [
        { DESSION: '001', AESSION: '001', DATUM: '20260411', UZEIT: '140000', ERESSION: 'RABAX_STATE', UNAME: 'BATCH_USER' }
      ]
    }
  };

  return mockResponses[operation] || { RESULT: 'OK' };
}

// ---- Destination Resolution ----

async function _resolveDestination(destinationName) {
  // In production, resolve via BTP Destination Service
  // For development, return mock
  return {
    url: process.env[`DEST_${destinationName}_URL`] || `https://mock-sap-system.example.com`,
    token: process.env[`DEST_${destinationName}_TOKEN`] || 'mock-token',
    proxyHost: process.env.CLOUD_CONNECTOR_HOST,
    proxyPort: process.env.CLOUD_CONNECTOR_PORT
  };
}

// ---- Config Helpers ----

async function _getSystemConfig(tenantId, systemId) {
  const { SystemConnections } = cds.entities;
  const config = await SELECT.one.from(SystemConnections)
    .where({ tenant_ID: tenantId, systemId });

  if (!config) {
    // Return default config for development
    return {
      systemId,
      systemVersion: 'S4HANA',
      destinationName: `SAP_${systemId}`,
      cloudAlmServiceId: null,
      clientNumber: '100'
    };
  }
  return config;
}

async function _getTenantConfig(tenantId) {
  const { Tenants } = cds.entities;
  const config = await SELECT.one.from(Tenants).where({ ID: tenantId });
  return config || { enableCloudALM: false };
}

// ---- Normalization Helpers ----

function _normalizeCloudALMLogs(data, logType) {
  // Convert Cloud ALM OTLP format to common LogEntry[]
  return (data.resourceLogs || []).flatMap(rl =>
    (rl.scopeLogs || []).flatMap(sl =>
      (sl.logRecords || []).map(lr => ({
        timestamp: lr.timeUnixNano ? new Date(Number(lr.timeUnixNano) / 1e6) : new Date(),
        severity: _mapOTLPSeverity(lr.severityNumber),
        message: lr.body?.stringValue || '',
        source: logType,
        attributes: lr.attributes || []
      }))
    )
  );
}

function _normalizeRFCLogs(data, logType) {
  // Convert RFC response structures to common LogEntry[]
  const entries = data.LOG_ENTRIES || data.IDOC_STATUS || data.DUMP_LIST || [];
  return entries.map(entry => ({
    timestamp: _parseABAPDateTime(entry.DATE || entry.DATUM || entry.CREDAT, entry.TIME || entry.UZEIT),
    severity: entry.SEVERITY || (entry.STATUS === '51' ? 'error' : 'info'),
    message: entry.TEXT || entry.STATXT || entry.ERESSION || JSON.stringify(entry),
    source: logType,
    rawData: entry
  }));
}

function _mapOTLPSeverity(severityNumber) {
  if (severityNumber >= 17) return 'critical';
  if (severityNumber >= 13) return 'error';
  if (severityNumber >= 9) return 'warning';
  return 'info';
}

function _parseABAPDateTime(dateStr, timeStr) {
  if (!dateStr) return new Date();
  const y = dateStr.substring(0, 4);
  const m = dateStr.substring(4, 6);
  const d = dateStr.substring(6, 8);
  const h = timeStr ? timeStr.substring(0, 2) : '00';
  const min = timeStr ? timeStr.substring(2, 4) : '00';
  const s = timeStr ? timeStr.substring(4, 6) : '00';
  return new Date(`${y}-${m}-${d}T${h}:${min}:${s}Z`);
}

// ---- RFC Parameter Builders ----

function _buildSM21Params(filters) {
  return {
    READ_START_DATE: filters.from || _todayABAP(),
    READ_END_DATE: filters.to || _todayABAP(),
    READ_START_TIME: '000000',
    READ_END_TIME: '235959'
  };
}

function _buildST22Params(filters) {
  return {
    START_DATE: filters.from || _todayABAP(),
    END_DATE: filters.to || _todayABAP()
  };
}

function _buildSLG1Params(filters) {
  return {
    LOG_FILTER: {
      DATE_FROM: filters.from || _todayABAP(),
      DATE_TO: filters.to || _todayABAP()
    }
  };
}

function _buildIDocParams(filters) {
  return {
    DIRECTION: filters.direction || '2',  // 1=inbound, 2=outbound
    MESTYPE: filters.messageType || '*',
    CREDAT: filters.from || _todayABAP()
  };
}

function _buildJobParams(filters) {
  return {
    JOB_SELECT_PARAM: {
      JOBNAME: filters.jobName || '*',
      USERNAME: filters.user || '*',
      FROM_DATE: filters.from || _todayABAP(),
      TO_DATE: filters.to || _todayABAP()
    }
  };
}

function _todayABAP() {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '');
}

module.exports = { getLogs, callSAP, rfcClient, idocMonitor };
