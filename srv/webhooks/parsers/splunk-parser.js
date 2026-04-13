/**
 * Splunk Webhook Parser
 * Normalizes Splunk saved search alert webhooks to Common Event Schema
 *
 * Splunk webhook payload:
 * { result: { ... }, search_name, app, owner, results_link, sid }
 */

function parse(payload) {
  const data = typeof payload === 'string' ? JSON.parse(payload) : payload;

  return {
    source: 'splunk',
    externalEventId: data.sid || `splunk-${Date.now()}`,
    severity: _mapSeverity(data.result?.severity || data.result?.urgency),
    summary: data.search_name || data.result?._raw?.substring(0, 200) || 'Splunk Alert',
    status: 'firing', // Splunk alerts are always firing (no auto-resolve)
    eventTimestamp: data.result?._time || new Date().toISOString(),
    labels: {
      search_name: data.search_name || '',
      app: data.app || '',
      owner: data.owner || '',
      results_link: data.results_link || '',
      host: data.result?.host || '',
      source: data.result?.source || '',
      sourcetype: data.result?.sourcetype || ''
    },
    dedupKey: `splunk-${data.sid || data.search_name || Date.now()}`,
    rawPayload: JSON.stringify(data)
  };
}

function _mapSeverity(severity) {
  if (!severity) return 'medium';
  const map = {
    'critical': 'critical',
    'high': 'high',
    'medium': 'medium',
    'low': 'low',
    'informational': 'info'
  };
  return map[severity.toLowerCase()] || 'medium';
}

function validate(payload, token) {
  // Splunk uses HEC token for authentication
  // Validate by checking payload structure
  const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
  return data.search_name || data.result || data.sid;
}

module.exports = { parse, validate };
