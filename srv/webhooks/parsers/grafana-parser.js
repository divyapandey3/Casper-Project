/**
 * Grafana Webhook Parser
 * Normalizes Grafana alerting contact point webhooks to Common Event Schema
 *
 * Grafana webhook payload:
 * { receiver, status: "firing"|"resolved", alerts: [{ labels, annotations, startsAt, endsAt }] }
 */

function parse(payload) {
  const data = typeof payload === 'string' ? JSON.parse(payload) : payload;

  // Grafana sends an array of alerts — we create one event per alert
  const alerts = data.alerts || [data];

  return alerts.map(alert => ({
    source: 'grafana',
    externalEventId: alert.fingerprint || `grafana-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    severity: _mapSeverity(alert.labels?.severity || data.commonLabels?.severity),
    summary: alert.annotations?.summary || alert.annotations?.description || alert.labels?.alertname || 'Grafana Alert',
    status: (alert.status || data.status) === 'resolved' ? 'resolved' : 'firing',
    eventTimestamp: alert.startsAt || new Date().toISOString(),
    labels: {
      ...(alert.labels || {}),
      alertname: alert.labels?.alertname,
      receiver: data.receiver,
      grafana_url: alert.generatorURL || data.externalURL
    },
    dedupKey: `grafana-${alert.fingerprint || alert.labels?.alertname || Date.now()}`,
    rawPayload: JSON.stringify(alert)
  }));
}

function _mapSeverity(severity) {
  const map = {
    'critical': 'critical',
    'high': 'high',
    'warning': 'medium',
    'info': 'info',
    'none': 'low'
  };
  return map[severity?.toLowerCase()] || 'medium';
}

function validate(payload) {
  const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
  return data.receiver && (data.alerts || data.status);
}

module.exports = { parse, validate };
