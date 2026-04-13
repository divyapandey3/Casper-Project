import { useEffect, useRef, useCallback, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import type { AgentStatusEvent, KPIUpdateEvent, IncidentUpdateEvent } from '../types';

const WS_URL = import.meta.env.VITE_WS_URL || window.location.origin;

interface WebSocketHook {
  connected: boolean;
  subscribeToIncident: (incidentId: string) => void;
  unsubscribeFromIncident: (incidentId: string) => void;
  onAgentStatus: (handler: (event: AgentStatusEvent) => void) => () => void;
  onKPIUpdate: (handler: (event: KPIUpdateEvent) => void) => () => void;
  onIncidentUpdate: (handler: (event: IncidentUpdateEvent) => void) => () => void;
  onChatMessage: (handler: (event: { role: string; message: string; agentId?: string }) => void) => () => void;
}

export function useWebSocket(tenantId?: string): WebSocketHook {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const socket = io(WS_URL, {
      path: '/ws',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 10
    });

    socket.on('connect', () => {
      setConnected(true);
      if (tenantId) {
        socket.emit('join_tenant', tenantId);
      }
    });

    socket.on('disconnect', () => setConnected(false));

    socketRef.current = socket;

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [tenantId]);

  const subscribeToIncident = useCallback((incidentId: string) => {
    socketRef.current?.emit('subscribe_incident', incidentId);
  }, []);

  const unsubscribeFromIncident = useCallback((incidentId: string) => {
    socketRef.current?.emit('unsubscribe_incident', incidentId);
  }, []);

  const createEventHandler = useCallback((eventName: string) => {
    return (handler: (event: unknown) => void) => {
      const socket = socketRef.current;
      if (!socket) return () => {};
      socket.on(eventName, handler);
      return () => { socket.off(eventName, handler); };
    };
  }, []);

  return {
    connected,
    subscribeToIncident,
    unsubscribeFromIncident,
    onAgentStatus: createEventHandler('agent_status') as WebSocketHook['onAgentStatus'],
    onKPIUpdate: createEventHandler('kpi_updated') as WebSocketHook['onKPIUpdate'],
    onIncidentUpdate: createEventHandler('incident_updated') as WebSocketHook['onIncidentUpdate'],
    onChatMessage: createEventHandler('chat_message') as WebSocketHook['onChatMessage']
  };
}
