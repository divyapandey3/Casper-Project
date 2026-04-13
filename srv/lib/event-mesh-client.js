/**
 * SAP Event Mesh Client
 * Pub/sub for async agent coordination
 * Topics: casper/incidents/new, casper/tasks/{agent}, casper/results/{incident}
 */

const TOPICS = {
  NEW_INCIDENT: 'casper/incidents/new',
  AGENT_TASK: (agentId) => `casper/tasks/${agentId}`,
  AGENT_RESULT: (incidentId) => `casper/results/${incidentId}`,
  KPI_UPDATE: 'casper/kpi/updated',
  NOTIFICATION: 'casper/notifications'
};

let messagingService = null;

async function initialize() {
  try {
    const cds = require('@sap/cds');
    messagingService = await cds.connect.to('messaging');
    console.log('[Event Mesh] Connected to messaging service');

    // Subscribe to incoming events
    messagingService.on(TOPICS.NEW_INCIDENT, async (msg) => {
      console.log(`[Event Mesh] New incident received: ${JSON.stringify(msg.data)}`);
      // Forward to orchestrator
    });
  } catch (error) {
    console.warn(`[Event Mesh] Not available (${error.message}), using in-memory events`);
  }
}

async function publish(topic, data) {
  if (messagingService) {
    await messagingService.emit(topic, data);
  } else {
    // Fallback: in-memory event for development
    console.log(`[Event Mesh] (local) Published to ${topic}: ${JSON.stringify(data).substring(0, 200)}`);
  }
}

async function subscribe(topic, handler) {
  if (messagingService) {
    messagingService.on(topic, handler);
  } else {
    console.log(`[Event Mesh] (local) Subscribed to ${topic}`);
  }
}

module.exports = { initialize, publish, subscribe, TOPICS };
