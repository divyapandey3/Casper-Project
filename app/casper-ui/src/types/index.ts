// ============================================================
// Core Type Definitions for Project Casper UI
// ============================================================

export type RAGStatus = 'Red' | 'Amber' | 'Green';
export type Priority = 'P1' | 'P2' | 'P3' | 'P4';
export type AgentStatus = 'Queued' | 'Running' | 'Success' | 'Failed' | 'Waiting' | 'Cancelled';
export type IncidentStatus = 'New' | 'Triaged' | 'Diagnosing' | 'AwaitingAction' | 'Accepted' | 'Denied' | 'ManualHandle' | 'Resolved' | 'Escalated';
export type KPIDomain = 'Integration' | 'BatchProcessing' | 'SystemHealth' | 'PricingOrderFlow';
export type EngineerAction = 'Accepted' | 'Denied' | 'AskedQuestion' | 'ManualHandle' | 'Escalated';

export interface KPIValue {
  kpiId: string;
  kpiName: string;
  systemId: string;
  currentValue: number;
  previousValue: number;
  ragStatus: RAGStatus;
  trend: 'Improving' | 'Stable' | 'Degrading';
  trendData: number[];  // last 24hr values for sparkline
  unit: string;
  redThreshold: number;
  amberThreshold: number;
  domain: KPIDomain;
  description?: string;
}

export interface DomainSummary {
  red: number;
  amber: number;
  green: number;
  total: number;
}

export interface DashboardSummary {
  integration: DomainSummary;
  batchProcessing: DomainSummary;
  systemHealth: DomainSummary;
  pricingOrderFlow: DomainSummary;
}

export interface Incident {
  ID: string;
  incidentNumber: string;
  source: 'TopDown' | 'BottomUp' | 'SREWebhook' | 'Manual';
  domain: KPIDomain | 'Other';
  category: string;
  subcategory?: string;
  priority: Priority;
  status: IncidentStatus;
  summary: string;
  description?: string;
  rootCause?: string;
  recommendation?: string;
  businessImpact?: string;
  affectedKPIs?: string[];
  sreSource?: string;
  snowIncidentNumber?: string;
  snowSyncStatus?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  engineerAction?: EngineerAction;
  createdAt: string;
  systemId?: string;
}

export interface AgentExecution {
  ID: string;
  agentId: string;
  agentName: string;
  parentExecution_ID?: string;
  status: AgentStatus;
  startedAt?: string;
  completedAt?: string;
  durationMs?: number;
  output?: string;
  toolsCalled?: string[];
  llmModel?: string;
  tokensUsed?: number;
  errorMessage?: string;
}

export interface ChatMessage {
  role: 'engineer' | 'agent' | 'system';
  message: string;
  agentId?: string;
  timestamp: string;
  tokensUsed?: number;
}

export interface SuggestedPrompt {
  prompt: string;
  category: string;
}

export interface SREEvent {
  ID: string;
  source: string;
  severity: string;
  summary: string;
  status: 'firing' | 'resolved' | 'acknowledged';
  eventTimestamp: string;
  labels: Record<string, string>;
  correlatedIncident_ID?: string;
}

// WebSocket event types
export interface AgentStatusEvent {
  incidentId: string;
  executionId: string;
  agentId: string;
  status: AgentStatus;
  output?: unknown;
  error?: string;
  timestamp: string;
}

export interface KPIUpdateEvent {
  kpiId: string;
  systemId: string;
  currentValue: number;
  ragStatus: RAGStatus;
  timestamp: string;
}

export interface IncidentUpdateEvent {
  incidentId: string;
  status: IncidentStatus;
  rootCause?: string;
  recommendation?: string;
  timestamp: string;
}
