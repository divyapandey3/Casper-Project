/**
 * Datadog Webhook Parser
 * Normalizes Datadog monitor alert webhooks to Common Event Schema
 *
 * Datadog webhook payload variables:
 * $ALERT_QUERY, $ALERT_STATUS, $ALERT_TITLE, $EVENT_TYPE,
 * $TAGS, $PRIORITY, $HOSTNAME, $ORG_NAME, $ALERT_ID
 */

function parse(payload) {
  const data = typeof payload === 'string' ? JSON.parse(payload) : payload;

  return {
    source: 'datadog',
    externalEventId: data.id || data.alert_id || `dd-${Date.now()}`,
    severity: _mapSeverity(data.alert_type || data.priority),
    summary: data.title || data.alert_title || 'Datadog Alert',
    status: _mapStatus(data.alert_transition || data.event_type),
    eventTimestamp: data.date ? new Date(data.date * 1000).toISOString() : new Date().toISOString(),
    labels: _extractLabels(data),
    dedupKey: data.alert_id ? `datadog-${data.alert_id}` : `datadog-${data.aggreg_key || Date.now()}`,
    rawPayload: JSON.stringify(data)
  };
}

function _mapSeverity(priority) {
  const map = {
    'P1': 'critical',
    'P2': 'high',
    'P3': 'medium',
    'P4': 'low',
    'error': 'critical',
    'warning': 'high',
    'info': 'info',
    'success': 'info'
  };
  return map[priority] || 'medium';
}

function _mapStatus(transition) {
  const map = {
    'Triggered': 'firing',
    'Recovered': 'resolved',
    'Re-Triggered': 'firing',
    'alert': 'firing',
    'warning': 'firing',
    'no data': 'firing',
    'recovered': 'resolved',
    'ok': 'resolved'
  };
  return map[transition] || 'firing';
}

function _extractLabels(data) {
  const labels = {};
  if (data.hostname) labels.host = data.hostname;
  if (data.org_name) labels.org = data.org_name;
  if (data.tags) {
    const tagStr = typeof data.tags === 'string' ? data.tags : data.tags.join(',');
    tagStr.split(',').forEach(tag => {
      const [key, value] = tag.trim().split(':');
      if (key && value) labels[key] = value;
    });
  }
  if (data.alert_query) labels.query = data.alert_query;
  return labels;
}

function validate(payload) {
  // Datadog webhooks don't have signature verification by default
  // but can be validated by checking for expected fields
  const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
  return data.title || data.alert_title || data.body;
}

module.exports = { parse, validate };
