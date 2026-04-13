/**
 * WebSocket (Socket.IO) Server
 * Provides real-time push for:
 * - Agent execution status (drives the animated React Flow tree)
 * - KPI value updates (dashboard live refresh)
 * - Incident status changes
 */

let io = null;

/**
 * Initialize Socket.IO on the CAP/Express server
 * Called during server startup
 */
function initialize(server) {
  const { Server } = require('socket.io');

  io = new Server(server, {
    path: '/ws',
    cors: {
      origin: '*', // In production, restrict to tenant domains
      methods: ['GET', 'POST']
    }
  });

  io.on('connection', (socket) => {
    console.log(`[WebSocket] Client connected: ${socket.id}`);

    // Client joins a tenant-specific room on connection
    socket.on('join_tenant', (tenantId) => {
      socket.join(`tenant:${tenantId}`);
      console.log(`[WebSocket] Socket ${socket.id} joined tenant:${tenantId}`);
    });

    // Client can subscribe to a specific incident for real-time updates
    socket.on('subscribe_incident', (incidentId) => {
      socket.join(`incident:${incidentId}`);
      console.log(`[WebSocket] Socket ${socket.id} subscribed to incident:${incidentId}`);
    });

    socket.on('unsubscribe_incident', (incidentId) => {
      socket.leave(`incident:${incidentId}`);
    });

    socket.on('disconnect', () => {
      console.log(`[WebSocket] Client disconnected: ${socket.id}`);
    });
  });

  console.log('[WebSocket] Socket.IO server initialized on /ws');
  return io;
}

/**
 * Push an event to all clients in a tenant room
 *
 * @param {string} tenantId - Target tenant
 * @param {string} event - Event name (e.g., 'agent_status', 'kpi_updated', 'incident_updated')
 * @param {object} data - Event payload
 */
function pushToTenant(tenantId, event, data) {
  if (!io) {
    console.warn('[WebSocket] Not initialized, skipping push');
    return;
  }
  io.to(`tenant:${tenantId}`).emit(event, {
    ...data,
    timestamp: new Date().toISOString()
  });
}

/**
 * Push to clients subscribed to a specific incident
 */
function pushToIncident(incidentId, event, data) {
  if (!io) return;
  io.to(`incident:${incidentId}`).emit(event, {
    ...data,
    timestamp: new Date().toISOString()
  });
}

/**
 * Get current connection stats
 */
function getStats() {
  if (!io) return { connected: 0, rooms: 0 };
  return {
    connected: io.engine?.clientsCount || 0,
    rooms: io.sockets?.adapter?.rooms?.size || 0
  };
}

module.exports = { initialize, pushToTenant, pushToIncident, getStats };
