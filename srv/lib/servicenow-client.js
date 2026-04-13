/**
 * ServiceNow ITSM Client — Bi-directional Integration
 * Creates/updates/resolves incidents, creates change requests and KB articles
 * Auth: OAuth 2.0 Client Credentials via BTP Destination Service
 */

const cds = require('@sap/cds');

/**
 * Sync an incident to ServiceNow
 *
 * @param {string} tenantId - Tenant ID
 * @param {string} incidentId - Casper incident ID
 * @param {string} action - 'create' | 'update' | 'resolve' | 'escalate'
 * @param {string} notes - Additional notes for work notes
 */
async function syncIncident(tenantId, incidentId, action, notes) {
  const config = await _getServiceNowConfig(tenantId);
  if (!config || !config.syncEnabled) return;

  const { Incidents } = cds.entities;
  const incident = await SELECT.one.from(Incidents).where({ ID: incidentId, tenant_ID: tenantId });
  if (!incident) return;

  const token = await _getOAuthToken(config);

  switch (action) {
    case 'create':
      return await _createIncident(config, incident, token);
    case 'update':
      return await _updateWorkNotes(config, incident, token, notes);
    case 'resolve':
      return await _resolveIncident(config, incident, token);
    case 'escalate':
      return await _escalateIncident(config, incident, token, notes);
    default:
      console.warn(`[ServiceNow] Unknown action: ${action}`);
  }
}

/**
 * Create incident in ServiceNow
 */
async function _createIncident(config, incident, token) {
  const cmdbCi = await _mapToCMDB(config, incident.systemId);

  const payload = {
    short_description: incident.summary,
    description: [
      `Source: Project Casper (${incident.source})`,
      `Domain: ${incident.domain}`,
      `Category: ${incident.category}`,
      `System: ${incident.systemId}`,
      '',
      incident.description || ''
    ].join('\n'),
    priority: _mapPriority(incident.priority),
    category: _mapCategory(incident.domain),
    assignment_group: config.assignmentGroup,
    cmdb_ci: cmdbCi,
    correlation_id: incident.incidentNumber,
    correlation_display: `Casper: ${incident.incidentNumber}`
  };

  const response = await fetch(`${config.instanceUrl}/api/now/table/incident`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`ServiceNow create failed: ${response.status} ${error}`);
  }

  const result = await response.json();
  const snowSysId = result.result?.sys_id;
  const snowNumber = result.result?.number;

  // Update Casper incident with ServiceNow reference
  const { Incidents } = cds.entities;
  await UPDATE(Incidents).where({ ID: incident.ID }).set({
    snowIncidentId: snowSysId,
    snowIncidentNumber: snowNumber,
    snowSyncStatus: 'Synced'
  });

  console.log(`[ServiceNow] Incident created: ${snowNumber} (sys_id: ${snowSysId})`);
  return { snowSysId, snowNumber };
}

/**
 * Update work notes with agent findings
 */
async function _updateWorkNotes(config, incident, token, notes) {
  if (!incident.snowIncidentId) return;

  const workNotes = notes || [
    '=== Casper Agent Update ===',
    '',
    incident.rootCause ? `Root Cause: ${incident.rootCause}` : '',
    incident.recommendation ? `Recommendation: ${incident.recommendation}` : '',
    incident.businessImpact ? `Business Impact: ${incident.businessImpact}` : ''
  ].filter(Boolean).join('\n');

  await fetch(`${config.instanceUrl}/api/now/table/incident/${incident.snowIncidentId}`, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ work_notes: workNotes })
  });
}

/**
 * Resolve incident in ServiceNow
 */
async function _resolveIncident(config, incident, token) {
  if (!incident.snowIncidentId) return;

  // Resolve the incident
  await fetch(`${config.instanceUrl}/api/now/table/incident/${incident.snowIncidentId}`, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      state: '6', // Resolved
      close_code: 'Solved (Permanently)',
      close_notes: `Resolved by Casper Agent.\n\nRoot Cause: ${incident.rootCause || 'N/A'}\nResolution: ${incident.recommendation || 'N/A'}\nResolved by: ${incident.resolvedBy || 'agent'}`
    })
  });

  // Auto-generate KB article
  await _createKBArticle(config, incident, token);

  // Create change request if needed
  if (incident.recommendation && !incident.recommendation.includes('no change required')) {
    await _createChangeRequest(config, incident, token);
  }

  const { Incidents } = cds.entities;
  await UPDATE(Incidents).where({ ID: incident.ID }).set({
    snowSyncStatus: 'Synced'
  });
}

/**
 * Escalate in ServiceNow
 */
async function _escalateIncident(config, incident, token, notes) {
  if (!incident.snowIncidentId) return;

  await fetch(`${config.instanceUrl}/api/now/table/incident/${incident.snowIncidentId}`, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      escalation: '1',
      work_notes: `Escalated by Casper Agent.\nReason: ${notes || 'Engineer requested escalation'}`
    })
  });
}

/**
 * Create KB article from resolved incident
 */
async function _createKBArticle(config, incident, token) {
  const articleBody = [
    `<h2>Symptoms</h2>`,
    `<p>${incident.summary}</p>`,
    `<h2>Root Cause</h2>`,
    `<p>${incident.rootCause || 'See incident details'}</p>`,
    `<h2>Resolution</h2>`,
    `<p>${incident.recommendation || 'See incident details'}</p>`,
    `<hr/>`,
    `<p><em>Auto-generated by Project Casper on ${new Date().toISOString()}</em></p>`
  ].join('\n');

  const response = await fetch(`${config.instanceUrl}/api/now/table/kb_knowledge`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      short_description: `[Casper] ${incident.category}: ${incident.summary?.substring(0, 100)}`,
      text: articleBody,
      workflow_state: 'draft', // Submit as draft — client governance handles review
      category: config.defaultCategory || 'Software',
      kb_category: incident.domain
    })
  });

  if (response.ok) {
    const result = await response.json();
    const { Incidents } = cds.entities;
    await UPDATE(Incidents).where({ ID: incident.ID }).set({
      snowKBArticleId: result.result?.sys_id
    });
    console.log(`[ServiceNow] KB article created: ${result.result?.number}`);
  }
}

/**
 * Create change request for the fix
 */
async function _createChangeRequest(config, incident, token) {
  const response = await fetch(`${config.instanceUrl}/api/now/table/change_request`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      short_description: `[Casper] Fix: ${incident.category}`,
      description: `Change requested by Casper Agent.\n\nIncident: ${incident.incidentNumber}\nRoot Cause: ${incident.rootCause}\nProposed Fix: ${incident.recommendation}`,
      type: 'standard',
      risk: 'low',
      impact: '3',
      category: 'SAP',
      assignment_group: config.assignmentGroup,
      cmdb_ci: await _mapToCMDB(config, incident.systemId),
      correlation_id: incident.incidentNumber
    })
  });

  if (response.ok) {
    const result = await response.json();
    const { Incidents } = cds.entities;
    await UPDATE(Incidents).where({ ID: incident.ID }).set({
      snowChangeRequestId: result.result?.sys_id
    });
    console.log(`[ServiceNow] Change request created: ${result.result?.number}`);
  }
}

// ---- Helpers ----

async function _getServiceNowConfig(tenantId) {
  const { ServiceNowConfig } = cds.entities;
  return await SELECT.one.from(ServiceNowConfig).where({ tenant_ID: tenantId });
}

async function _getOAuthToken(config) {
  if (process.env.NODE_ENV === 'development') return 'mock-snow-token';

  const response = await fetch(`${config.instanceUrl}/oauth_token.do`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: config.oauthClientId,
      client_secret: config.oauthClientSecret
    })
  });

  const data = await response.json();
  return data.access_token;
}

async function _mapToCMDB(config, systemId) {
  if (!config.cmdbMapping) return null;
  try {
    const mapping = JSON.parse(config.cmdbMapping);
    return mapping[systemId] || null;
  } catch {
    return null;
  }
}

function _mapPriority(casperPriority) {
  const map = { P1: '1', P2: '2', P3: '3', P4: '4' };
  return map[casperPriority] || '3';
}

function _mapCategory(domain) {
  const map = {
    Integration: 'Software',
    BatchProcessing: 'Software',
    SystemHealth: 'Hardware',
    PricingOrderFlow: 'Software'
  };
  return map[domain] || 'Software';
}

module.exports = { syncIncident };
