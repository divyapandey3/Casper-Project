/**
 * PagerDuty Webhook Parser (v3)
 * Normalizes PagerDuty Events API v2 / Webhooks v3 to Common Event Schema
 *
 * PagerDuty webhook v3 payload:
 * { event: { event_type, resource_type, data: { id, type, self, html_url, title, ... } } }
 */

const crypto = require('crypto');

function parse(payload) {
  const data = typeof payload === 'string' ? JSON.parse(payload) : payload;

  // Handle v3 webhook format
  if (data.event) {
    return _parseV3(data);
  }

  // Handle Events API v2 format (direct event)
  return _parseEventsV2(data);
}

function _parseV3(data) {
  const event = data.event;
  const incidentData = event.data || {};

  return {
    source: 'pagerduty',
    externalEventId: incidentData.id || event.id || `pd-${Date.now()}`,
    severity: _mapSeverity(incidentData.urgency || incidentData.priority?.summary),
    summary: incidentData.title || incidentData.summary || 'PagerDuty Incident',
    status: _mapStatus(event.event_type),
    eventTimestamp: event.occurred_at || incidentData.created_at || new Date().toISOString(),
    labels: {
      service: incidentData.service?.summary || '',
      assignee: incidentData.assignments?.[0]?.assignee?.summary || '',
      escalation_policy: incidentData.escalation_policy?.summary || '',
      urgency: incidentData.urgency || '',
      html_url: incidentData.html_url || ''
    },
    dedupKey: `pagerduty-${incidentData.id || event.id}`,
    rawPayload: JSON.stringify(data)
  };
}

function _parseEventsV2(data) {
  const pd = data.payload || data;

  return {
    source: 'pagerduty',
    externalEventId: data.dedup_key || `pd-${Date.now()}`,
    severity: _mapSeverity(pd.severity),
    summary: pd.summary || pd.title || 'PagerDuty Event',
    status: _mapEventAction(data.event_action),
    eventTimestamp: pd.timestamp || new Date().toISOString(),
    labels: {
      source: pd.source || '',
      component: pd.component || '',
      group: pd.group || '',
      class: pd.class || ''
    },
    dedupKey: `pagerduty-${data.dedup_key || Date.now()}`,
    rawPayload: JSON.stringify(data)
  };
}

function _mapSeverity(severity) {
  const map = {
    'critical': 'critical',
    'error': 'high',
    'warning': 'medium',
    'info': 'info',
    'high': 'critical',
    'low': 'low'
  };
  return map[severity?.toLowerCase()] || 'medium';
}

function _mapStatus(eventType) {
  const map = {
    'incident.triggered': 'firing',
    'incident.acknowledged': 'acknowledged',
    'incident.resolved': 'resolved',
    'incident.escalated': 'firing',
    'incident.reassigned': 'firing'
  };
  return map[eventType] || 'firing';
}

function _mapEventAction(action) {
  const map = {
    'trigger': 'firing',
    'acknowledge': 'acknowledged',
    'resolve': 'resolved'
  };
  return map[action] || 'firing';
}

/**
 * Validate PagerDuty webhook signature (HMAC-SHA256)
 */
function validate(payload, signature, secret) {
  if (!signature || !secret) return true; // Skip if not configured

  const computedSignature = crypto
    .createHmac('sha256', secret)
    .update(typeof payload === 'string' ? payload : JSON.stringify(payload))
    .digest('hex');

  return `v1=${computedSignature}` === signature;
}

module.exports = { parse, validate };
