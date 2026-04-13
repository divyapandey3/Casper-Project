using casper from '../db/schema';

/**
 * Webhook Service — Universal receiver for SRE tools
 * Accepts alerts from Datadog, Splunk, PagerDuty, Grafana, Dynatrace, Prometheus
 * Normalizes to Common Event Schema and feeds into agent pipeline
 */
service WebhookService @(path: '/api/webhooks') {

  entity SREEvents as projection on casper.SREEvents;

  /**
   * Receive webhook from an SRE tool
   * Source is determined from the URL path: /api/webhooks/receive/{source}
   */
  action receive(
    source     : String,          // "datadog", "splunk", "pagerduty", etc.
    payload    : LargeString      // raw webhook JSON body
  ) returns {
    eventId    : String;
    processed  : Boolean;
    incidentId : String;          // if an incident was created
  };

  /**
   * Get webhook configuration for a specific source
   * Returns the URL and shared secret for client setup
   */
  function getWebhookConfig(
    source     : String
  ) returns {
    webhookUrl : String;
    sharedSecret: String;
    setupInstructions: String;
  };

  /**
   * List all configured webhook sources and their status
   */
  function listSources() returns array of {
    source     : String;
    enabled    : Boolean;
    lastEventAt: Timestamp;
    eventCount : Integer;
  };
}
