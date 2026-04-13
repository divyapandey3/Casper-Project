const cds = require('@sap/cds');

/**
 * Webhook Service Implementation
 * Universal receiver for SRE tools — normalizes to Common Event Schema
 */
module.exports = class WebhookService extends cds.ApplicationService {

  async init() {
    const { SREEvents } = this.entities;

    // Load parsers
    this.parsers = {
      datadog: require('./webhooks/parsers/datadog-parser'),
      grafana: require('./webhooks/parsers/grafana-parser'),
      pagerduty: require('./webhooks/parsers/pagerduty-parser'),
      splunk: require('./webhooks/parsers/splunk-parser')
    };

    // Receive webhook
    this.on('receive', async (req) => {
      const { source, payload } = req.data;
      const tenantId = req.tenant;

      const parser = this.parsers[source];
      if (!parser) {
        return req.error(400, `Unknown webhook source: ${source}. Supported: ${Object.keys(this.parsers).join(', ')}`);
      }

      // Validate payload
      if (!parser.validate(payload)) {
        return req.error(400, `Invalid ${source} webhook payload`);
      }

      // Parse to Common Event Schema
      let events = parser.parse(payload);
      if (!Array.isArray(events)) events = [events];

      const results = [];
      for (const event of events) {
        // Check for duplicate (dedup)
        const existing = await SELECT.one.from(SREEvents)
          .where({ tenant_ID: tenantId, dedupKey: event.dedupKey, status: 'firing' });

        if (existing && event.status === 'firing') {
          // Update existing event
          await UPDATE(SREEvents).where({ ID: existing.ID }).set({
            rawPayload: event.rawPayload,
            modifiedAt: new Date()
          });
          results.push({ eventId: existing.ID, processed: true, incidentId: null });
          continue;
        }

        if (existing && event.status === 'resolved') {
          // Resolve existing event
          await UPDATE(SREEvents).where({ ID: existing.ID }).set({
            status: 'resolved',
            rawPayload: event.rawPayload
          });
          results.push({ eventId: existing.ID, processed: true, incidentId: null });
          continue;
        }

        // Insert new event
        const inserted = await INSERT.into(SREEvents).entries({
          tenant_ID: tenantId,
          ...event,
          processed: false
        });

        const eventId = inserted?.req?.data?.ID || inserted;

        // Feed into the incident pipeline (via orchestrator)
        let incidentId = null;
        if (event.status === 'firing') {
          try {
            const orchestrator = await cds.connect.to('OrchestratorService');
            const result = await orchestrator.reportIncident({
              source: 'sre_webhook',
              domain: _inferDomain(event),
              summary: `[${source.toUpperCase()}] ${event.summary}`,
              details: JSON.stringify(event),
              systemId: event.labels?.host || event.labels?.service || 'unknown',
              priority: _mapSeverityToPriority(event.severity),
              sreEventId: eventId
            });
            incidentId = result.incidentId;

            // Link event to incident
            await UPDATE(SREEvents).where({ ID: eventId }).set({
              correlatedIncident_ID: incidentId,
              processed: true
            });
          } catch (error) {
            console.error(`[Webhook] Failed to create incident from ${source} event: ${error.message}`);
          }
        }

        results.push({ eventId, processed: true, incidentId });
      }

      return results[0] || { eventId: null, processed: false, incidentId: null };
    });

    // Get webhook config for a source
    this.on('getWebhookConfig', async (req) => {
      const { source } = req.data;
      const tenantId = req.tenant;
      const crypto = require('crypto');

      const sharedSecret = crypto.randomBytes(32).toString('hex');
      const baseUrl = process.env.APP_URL || 'https://casper.cfapps.us10.hana.ondemand.com';

      const instructions = {
        datadog: `In Datadog: Integrations → Webhooks → New Webhook\nURL: ${baseUrl}/api/webhooks/receive\nPayload: {"source":"datadog","payload":$EVENT_MSG}\nCustom Headers: X-Casper-Secret: ${sharedSecret}`,
        grafana: `In Grafana: Alerting → Contact Points → New → Webhook\nURL: ${baseUrl}/api/webhooks/receive\nBody: {"source":"grafana","payload":$__alert_data}\nHTTP Method: POST`,
        pagerduty: `In PagerDuty: Service → Integrations → Generic Webhook v3\nURL: ${baseUrl}/api/webhooks/receive\nSecret: ${sharedSecret}`,
        splunk: `In Splunk: Settings → Searches → Alert Actions → Webhook\nURL: ${baseUrl}/api/webhooks/receive`
      };

      return {
        webhookUrl: `${baseUrl}/api/webhooks/receive`,
        sharedSecret,
        setupInstructions: instructions[source] || `POST to ${baseUrl}/api/webhooks/receive with {"source":"${source}","payload":{...}}`
      };
    });

    // List configured sources
    this.on('listSources', async (req) => {
      const tenantId = req.tenant;
      const sources = Object.keys(this.parsers).map(source => ({
        source,
        enabled: true,
        lastEventAt: null,
        eventCount: 0
      }));
      return sources;
    });

    await super.init();
  }
};

function _inferDomain(event) {
  const summary = (event.summary || '').toLowerCase();
  const labels = event.labels || {};

  if (summary.includes('idoc') || summary.includes('interface') || summary.includes('middleware')) return 'Integration';
  if (summary.includes('job') || summary.includes('batch') || summary.includes('scheduled')) return 'BatchProcessing';
  if (summary.includes('cpu') || summary.includes('memory') || summary.includes('disk') || summary.includes('availability')) return 'SystemHealth';
  if (summary.includes('pricing') || summary.includes('order') || summary.includes('billing')) return 'PricingOrderFlow';
  if (labels.service?.includes('sap')) return 'SystemHealth';

  return 'Other';
}

function _mapSeverityToPriority(severity) {
  const map = { critical: 'P1', high: 'P2', medium: 'P3', low: 'P4', info: 'P4' };
  return map[severity] || 'P3';
}
