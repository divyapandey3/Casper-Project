import { useState, useEffect, useRef, useCallback } from 'react';
import type { AgentStatus } from '../../types';
import type { EnrichedExecution, AgentStep } from './AgentFlowTree';

/**
 * Timeline event — shown in the execution log sidebar
 */
export interface TimelineEvent {
  id: string;
  timestamp: Date;
  agentId: string;
  agentName: string;
  type: 'started' | 'tool_call' | 'llm_call' | 'finding' | 'completed' | 'error' | 'waiting';
  message: string;
  detail?: string;
}

/**
 * Simulation scenario — defines the full execution sequence
 */
interface SimulationStep {
  delay: number;          // ms after previous step
  executionId: string;
  agentId: string;
  agentName: string;
  action: 'start' | 'step_active' | 'step_done' | 'finding' | 'complete' | 'fail';
  stepId?: string;
  stepLabel?: string;
  stepIcon?: AgentStep['icon'];
  stepDurationMs?: number;
  finding?: string;
  progress?: number;
  timelineMessage?: string;
  timelineDetail?: string;
}

// ============================================================
// DEMO SCENARIO — Pricing Error Top-Down Investigation
// ============================================================

const PRICING_SCENARIO: SimulationStep[] = [
  // --- Orchestrator starts ---
  { delay: 300,  executionId: 'exec-1', agentId: 'orchestrator',      agentName: 'Casper Orchestrator',  action: 'start',       timelineMessage: 'Investigation initiated for KPI breach: pricing.orders_stuck' },
  { delay: 500,  executionId: 'exec-1', agentId: 'orchestrator',      agentName: 'Casper Orchestrator',  action: 'step_active', stepId: 'orch-1', stepLabel: 'Analyzing KPI breach context',     stepIcon: 'analysis', progress: 10 },
  { delay: 800,  executionId: 'exec-1', agentId: 'orchestrator',      agentName: 'Casper Orchestrator',  action: 'step_done',   stepId: 'orch-1', stepDurationMs: 800, progress: 20 },
  { delay: 200,  executionId: 'exec-1', agentId: 'orchestrator',      agentName: 'Casper Orchestrator',  action: 'step_active', stepId: 'orch-2', stepLabel: 'Spawning diagnostic agents',       stepIcon: 'send',     progress: 30, timelineMessage: 'Spawning Triage Agent, Pricing Agent, Integration Agent, KPI Analyst' },

  // --- Triage Agent ---
  { delay: 400,  executionId: 'exec-2', agentId: 'triage-agent',      agentName: 'Triage Agent',         action: 'start',       timelineMessage: 'Triage Agent activated' },
  { delay: 300,  executionId: 'exec-2', agentId: 'triage-agent',      agentName: 'Triage Agent',         action: 'step_active', stepId: 'tri-1', stepLabel: 'Classifying incident domain',        stepIcon: 'llm',    progress: 20 },
  { delay: 700,  executionId: 'exec-2', agentId: 'triage-agent',      agentName: 'Triage Agent',         action: 'step_done',   stepId: 'tri-1', stepDurationMs: 700, progress: 50 },
  { delay: 100,  executionId: 'exec-2', agentId: 'triage-agent',      agentName: 'Triage Agent',         action: 'step_active', stepId: 'tri-2', stepLabel: 'Checking known error patterns',      stepIcon: 'search', progress: 60, timelineMessage: 'Vector search: "pricing condition expired orders stuck"', timelineDetail: 'HANA Vector Engine — cosine similarity' },
  { delay: 600,  executionId: 'exec-2', agentId: 'triage-agent',      agentName: 'Triage Agent',         action: 'step_done',   stepId: 'tri-2', stepDurationMs: 600, progress: 80 },
  { delay: 100,  executionId: 'exec-2', agentId: 'triage-agent',      agentName: 'Triage Agent',         action: 'step_active', stepId: 'tri-3', stepLabel: 'Assigning priority: P1',             stepIcon: 'check',  progress: 95 },
  { delay: 300,  executionId: 'exec-2', agentId: 'triage-agent',      agentName: 'Triage Agent',         action: 'step_done',   stepId: 'tri-3', stepDurationMs: 300, progress: 100 },
  { delay: 100,  executionId: 'exec-2', agentId: 'triage-agent',      agentName: 'Triage Agent',         action: 'finding',     finding: 'Domain: Pricing/Order Flow | Priority: P1 | Known pattern match: 92%' },
  { delay: 100,  executionId: 'exec-2', agentId: 'triage-agent',      agentName: 'Triage Agent',         action: 'complete',    timelineMessage: 'Classification complete: PricingOrderFlow > Condition Record > Expired', timelineDetail: 'Duration: 2.1s | Tokens: 250 | Model: claude-haiku' },

  // --- Orchestrator acknowledges triage ---
  { delay: 200,  executionId: 'exec-1', agentId: 'orchestrator',      agentName: 'Casper Orchestrator',  action: 'step_done',   stepId: 'orch-2', stepDurationMs: 2100, progress: 40 },
  { delay: 100,  executionId: 'exec-1', agentId: 'orchestrator',      agentName: 'Casper Orchestrator',  action: 'step_active', stepId: 'orch-3', stepLabel: 'Awaiting diagnostic results...',     stepIcon: 'analysis', progress: 50 },

  // --- Pricing Agent (main diagnostic) ---
  { delay: 300,  executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'start',       timelineMessage: 'Pricing Error Agent activated' },
  { delay: 200,  executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'step_active', stepId: 'prc-1', stepLabel: 'Reading KONP condition records',      stepIcon: 'sap',   progress: 10, timelineMessage: 'RFC → READ_TABLE (KONP) for material group ELECTRONICS', timelineDetail: 'SAP PRD-100 via Cloud Connector' },
  { delay: 1200, executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'step_done',   stepId: 'prc-1', stepDurationMs: 1200, progress: 25 },
  { delay: 100,  executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'step_active', stepId: 'prc-2', stepLabel: 'Checking T685 condition types',       stepIcon: 'sap',   progress: 30, timelineMessage: 'RFC → READ_TABLE (T685) — validating ZPR1 condition type' },
  { delay: 900,  executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'step_done',   stepId: 'prc-2', stepDurationMs: 900, progress: 45 },
  { delay: 100,  executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'step_active', stepId: 'prc-3', stepLabel: 'Validating condition validity dates', stepIcon: 'check', progress: 50, timelineMessage: 'ZPR1 validity: 2025-01-01 to 2026-04-09 — EXPIRED', timelineDetail: 'Condition expired 2 days ago' },
  { delay: 800,  executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'step_done',   stepId: 'prc-3', stepDurationMs: 800, progress: 60 },
  { delay: 100,  executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'step_active', stepId: 'prc-4', stepLabel: 'Finding stuck sales orders',         stepIcon: 'sap',   progress: 65, timelineMessage: 'OData → API_SALES_ORDER_SRV — filtering orders with pricing errors' },
  { delay: 1100, executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'step_done',   stepId: 'prc-4', stepDurationMs: 1100, progress: 78 },
  { delay: 100,  executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'step_active', stepId: 'prc-5', stepLabel: 'LLM analyzing root cause',           stepIcon: 'llm',   progress: 82, timelineMessage: 'Claude Sonnet analyzing condition records + stuck orders', timelineDetail: 'Prompt: 920 tokens | Context: KONP records, T685 config, 45 stuck orders' },
  { delay: 1500, executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'step_done',   stepId: 'prc-5', stepDurationMs: 1500, progress: 95 },
  { delay: 100,  executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'step_active', stepId: 'prc-6', stepLabel: 'Generating fix recommendation',      stepIcon: 'data',  progress: 98 },
  { delay: 500,  executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'step_done',   stepId: 'prc-6', stepDurationMs: 500, progress: 100 },
  { delay: 100,  executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'finding',     finding: 'ZPR1 expired 2026-04-09. 45 orders blocked. Fix: Extend in VK11.' },
  { delay: 100,  executionId: 'exec-3', agentId: 'pricing-agent',     agentName: 'Pricing Error Agent',  action: 'complete',    timelineMessage: 'Root cause confirmed: ZPR1 condition expired for material group ELECTRONICS', timelineDetail: 'Duration: 7.0s | Tokens: 920 | Model: claude-sonnet' },

  // --- Integration Agent (parallel) ---
  { delay: 100,  executionId: 'exec-4', agentId: 'integration-agent', agentName: 'Integration Agent',    action: 'start',       timelineMessage: 'Integration Agent activated (parallel)' },
  { delay: 200,  executionId: 'exec-4', agentId: 'integration-agent', agentName: 'Integration Agent',    action: 'step_active', stepId: 'int-1', stepLabel: 'Reading IDoc status logs',           stepIcon: 'sap',   progress: 20, timelineMessage: 'RFC → IDOC_STATUS_GET for last 24 hours' },
  { delay: 1000, executionId: 'exec-4', agentId: 'integration-agent', agentName: 'Integration Agent',    action: 'step_done',   stepId: 'int-1', stepDurationMs: 1000, progress: 45 },
  { delay: 100,  executionId: 'exec-4', agentId: 'integration-agent', agentName: 'Integration Agent',    action: 'step_active', stepId: 'int-2', stepLabel: 'Grouping by error code & partner',   stepIcon: 'analysis', progress: 60, timelineMessage: 'Found 45 failed IDocs — status 51 "Error passing to port"' },
  { delay: 800,  executionId: 'exec-4', agentId: 'integration-agent', agentName: 'Integration Agent',    action: 'step_done',   stepId: 'int-2', stepDurationMs: 800, progress: 75 },
  { delay: 100,  executionId: 'exec-4', agentId: 'integration-agent', agentName: 'Integration Agent',    action: 'step_active', stepId: 'int-3', stepLabel: 'LLM correlating with pricing data',  stepIcon: 'llm',   progress: 85 },
  { delay: 1200, executionId: 'exec-4', agentId: 'integration-agent', agentName: 'Integration Agent',    action: 'step_done',   stepId: 'int-3', stepDurationMs: 1200, progress: 100 },
  { delay: 100,  executionId: 'exec-4', agentId: 'integration-agent', agentName: 'Integration Agent',    action: 'finding',     finding: '45 IDocs failed — pricing-related. Partner: VENDOR_X (30), VENDOR_Y (15).' },
  { delay: 100,  executionId: 'exec-4', agentId: 'integration-agent', agentName: 'Integration Agent',    action: 'complete',    timelineMessage: 'IDoc analysis complete: 45 failures correlated to pricing condition expiry', timelineDetail: 'Duration: 5.0s | Tokens: 850 | Model: claude-sonnet' },

  // --- KPI Analyst Agent ---
  { delay: 100,  executionId: 'exec-5', agentId: 'kpi-analyst-agent', agentName: 'KPI Analyst Agent',    action: 'start',       timelineMessage: 'KPI Analyst Agent activated' },
  { delay: 200,  executionId: 'exec-5', agentId: 'kpi-analyst-agent', agentName: 'KPI Analyst Agent',    action: 'step_active', stepId: 'kpi-1', stepLabel: 'Mapping incident to KPIs',           stepIcon: 'analysis', progress: 30 },
  { delay: 600,  executionId: 'exec-5', agentId: 'kpi-analyst-agent', agentName: 'KPI Analyst Agent',    action: 'step_done',   stepId: 'kpi-1', stepDurationMs: 600, progress: 55 },
  { delay: 100,  executionId: 'exec-5', agentId: 'kpi-analyst-agent', agentName: 'KPI Analyst Agent',    action: 'step_active', stepId: 'kpi-2', stepLabel: 'Calculating revenue impact',         stepIcon: 'data',  progress: 70, timelineMessage: 'Summing blocked order values: 45 orders × avg €51,111 = €2.3M' },
  { delay: 800,  executionId: 'exec-5', agentId: 'kpi-analyst-agent', agentName: 'KPI Analyst Agent',    action: 'step_done',   stepId: 'kpi-2', stepDurationMs: 800, progress: 85 },
  { delay: 100,  executionId: 'exec-5', agentId: 'kpi-analyst-agent', agentName: 'KPI Analyst Agent',    action: 'step_active', stepId: 'kpi-3', stepLabel: 'Assessing SLA & customer impact',    stepIcon: 'check', progress: 95 },
  { delay: 500,  executionId: 'exec-5', agentId: 'kpi-analyst-agent', agentName: 'KPI Analyst Agent',    action: 'step_done',   stepId: 'kpi-3', stepDurationMs: 500, progress: 100 },
  { delay: 100,  executionId: 'exec-5', agentId: 'kpi-analyst-agent', agentName: 'KPI Analyst Agent',    action: 'finding',     finding: '€2.3M blocked | 12 customers | 3 strategic accounts | SLA breach' },
  { delay: 100,  executionId: 'exec-5', agentId: 'kpi-analyst-agent', agentName: 'KPI Analyst Agent',    action: 'complete',    timelineMessage: 'Business impact calculated: €2.3M blocked revenue, 12 customers affected', timelineDetail: 'Duration: 3.0s | Tokens: 350 | Model: claude-haiku' },

  // --- Orchestrator merges findings ---
  { delay: 300,  executionId: 'exec-1', agentId: 'orchestrator',      agentName: 'Casper Orchestrator',  action: 'step_done',   stepId: 'orch-3', stepDurationMs: 12000, progress: 80 },
  { delay: 200,  executionId: 'exec-1', agentId: 'orchestrator',      agentName: 'Casper Orchestrator',  action: 'step_active', stepId: 'orch-4', stepLabel: 'Merging agent findings',            stepIcon: 'analysis', progress: 85, timelineMessage: 'Orchestrator merging findings from 4 agents' },
  { delay: 600,  executionId: 'exec-1', agentId: 'orchestrator',      agentName: 'Casper Orchestrator',  action: 'step_done',   stepId: 'orch-4', stepDurationMs: 600, progress: 92 },
  { delay: 200,  executionId: 'exec-1', agentId: 'orchestrator',      agentName: 'Casper Orchestrator',  action: 'step_active', stepId: 'orch-5', stepLabel: 'Syncing to ServiceNow',             stepIcon: 'send',  progress: 95, timelineMessage: 'ServiceNow → Creating INC0012345 with agent-generated root cause' },
  { delay: 500,  executionId: 'exec-1', agentId: 'orchestrator',      agentName: 'Casper Orchestrator',  action: 'step_done',   stepId: 'orch-5', stepDurationMs: 500, progress: 100 },
  { delay: 200,  executionId: 'exec-1', agentId: 'orchestrator',      agentName: 'Casper Orchestrator',  action: 'finding',     finding: 'All diagnostics complete. Awaiting engineer action.' },
  { delay: 100,  executionId: 'exec-1', agentId: 'orchestrator',      agentName: 'Casper Orchestrator',  action: 'complete',    timelineMessage: 'Investigation complete — awaiting engineer decision', timelineDetail: 'Total: 15.2s | 4 agents | 5 SAP calls | 3 LLM calls' },
];

// ============================================================
// DEMO SCENARIO — IDoc Failure Bottom-Up Investigation
// ============================================================

const IDOC_SCENARIO: SimulationStep[] = [
  // --- Orchestrator starts (bottom-up trigger) ---
  { delay: 300,  executionId: 'exec-b1', agentId: 'orchestrator',        agentName: 'Casper Orchestrator',  action: 'start',       timelineMessage: 'Bottom-up investigation triggered: IDoc failure spike detected by Monitoring Agent' },
  { delay: 500,  executionId: 'exec-b1', agentId: 'orchestrator',        agentName: 'Casper Orchestrator',  action: 'step_active', stepId: 'orch-b1', stepLabel: 'Receiving event mesh alert',         stepIcon: 'analysis', progress: 10 },
  { delay: 600,  executionId: 'exec-b1', agentId: 'orchestrator',        agentName: 'Casper Orchestrator',  action: 'step_done',   stepId: 'orch-b1', stepDurationMs: 600, progress: 15 },
  { delay: 200,  executionId: 'exec-b1', agentId: 'orchestrator',        agentName: 'Casper Orchestrator',  action: 'step_active', stepId: 'orch-b2', stepLabel: 'Spawning diagnostic agents',         stepIcon: 'send',     progress: 25, timelineMessage: 'Spawning Triage Agent, Integration Agent, KPI Analyst' },

  // --- Monitoring Agent (detects the anomaly first) ---
  { delay: 300,  executionId: 'exec-b2', agentId: 'monitoring-agent',    agentName: 'Monitoring Agent',     action: 'start',       timelineMessage: 'Monitoring Agent activated — polling Cloud ALM' },
  { delay: 200,  executionId: 'exec-b2', agentId: 'monitoring-agent',    agentName: 'Monitoring Agent',     action: 'step_active', stepId: 'mon-1', stepLabel: 'Polling Cloud ALM Raw Logs API',        stepIcon: 'sap',   progress: 15, timelineMessage: 'GET /api/v1/cloud-alm/raw-logs?type=IDOC&window=10m', timelineDetail: 'SAP Cloud ALM — Event Ingestion API' },
  { delay: 800,  executionId: 'exec-b2', agentId: 'monitoring-agent',    agentName: 'Monitoring Agent',     action: 'step_done',   stepId: 'mon-1', stepDurationMs: 800, progress: 35 },
  { delay: 100,  executionId: 'exec-b2', agentId: 'monitoring-agent',    agentName: 'Monitoring Agent',     action: 'step_active', stepId: 'mon-2', stepLabel: 'Anomaly detected: 30 IDoc failures in 10min', stepIcon: 'analysis', progress: 55, timelineMessage: 'Threshold breach: 30 failures in 10min (threshold: 5)', timelineDetail: 'IDoc type DESADV — outbound delivery notifications' },
  { delay: 700,  executionId: 'exec-b2', agentId: 'monitoring-agent',    agentName: 'Monitoring Agent',     action: 'step_done',   stepId: 'mon-2', stepDurationMs: 700, progress: 70 },
  { delay: 100,  executionId: 'exec-b2', agentId: 'monitoring-agent',    agentName: 'Monitoring Agent',     action: 'step_active', stepId: 'mon-3', stepLabel: 'Checking SRE correlation → Datadog CPU alert matched', stepIcon: 'search', progress: 85, timelineMessage: 'Datadog alert matched: CPU spike 94% on sap-prd-01', timelineDetail: 'Datadog webhook → alert_id: DD-SAP-CPU-7842' },
  { delay: 600,  executionId: 'exec-b2', agentId: 'monitoring-agent',    agentName: 'Monitoring Agent',     action: 'step_done',   stepId: 'mon-3', stepDurationMs: 600, progress: 95 },
  { delay: 100,  executionId: 'exec-b2', agentId: 'monitoring-agent',    agentName: 'Monitoring Agent',     action: 'step_active', stepId: 'mon-4', stepLabel: 'Publishing to event mesh',              stepIcon: 'send', progress: 98 },
  { delay: 400,  executionId: 'exec-b2', agentId: 'monitoring-agent',    agentName: 'Monitoring Agent',     action: 'step_done',   stepId: 'mon-4', stepDurationMs: 400, progress: 100 },
  { delay: 100,  executionId: 'exec-b2', agentId: 'monitoring-agent',    agentName: 'Monitoring Agent',     action: 'finding',     finding: '30 IDoc failures (DESADV) in 10min + Datadog CPU spike on sap-prd-01' },
  { delay: 100,  executionId: 'exec-b2', agentId: 'monitoring-agent',    agentName: 'Monitoring Agent',     action: 'complete',    timelineMessage: 'Anomaly published to event mesh — correlated with Datadog SRE alert', timelineDetail: 'Duration: 3.1s | Cloud ALM + Datadog correlation' },

  // --- Triage Agent (classifies + correlates SRE alert) ---
  { delay: 300,  executionId: 'exec-b3', agentId: 'triage-agent',        agentName: 'Triage Agent',         action: 'start',       timelineMessage: 'Triage Agent activated — classifying bottom-up event' },
  { delay: 200,  executionId: 'exec-b3', agentId: 'triage-agent',        agentName: 'Triage Agent',         action: 'step_active', stepId: 'tri-b1', stepLabel: 'Classifying incident domain',          stepIcon: 'llm',    progress: 20, timelineMessage: 'LLM classification: IDoc failures → Integration domain', timelineDetail: 'Claude Haiku — 180 tokens' },
  { delay: 700,  executionId: 'exec-b3', agentId: 'triage-agent',        agentName: 'Triage Agent',         action: 'step_done',   stepId: 'tri-b1', stepDurationMs: 700, progress: 40 },
  { delay: 100,  executionId: 'exec-b3', agentId: 'triage-agent',        agentName: 'Triage Agent',         action: 'step_active', stepId: 'tri-b2', stepLabel: 'Correlating: SAP IDoc failures + Datadog CPU spike', stepIcon: 'search', progress: 60, timelineMessage: 'Correlation engine: IDoc retry storm → CPU spike (temporal match ±2min)', timelineDetail: 'Vector search: "idoc failure cpu spike retry storm"' },
  { delay: 800,  executionId: 'exec-b3', agentId: 'triage-agent',        agentName: 'Triage Agent',         action: 'step_done',   stepId: 'tri-b2', stepDurationMs: 800, progress: 75 },
  { delay: 100,  executionId: 'exec-b3', agentId: 'triage-agent',        agentName: 'Triage Agent',         action: 'step_active', stepId: 'tri-b3', stepLabel: 'Assigning priority: P1 (correlated infra + app failure)', stepIcon: 'check', progress: 90, timelineMessage: 'Priority: P1 — correlated infrastructure + application failure' },
  { delay: 400,  executionId: 'exec-b3', agentId: 'triage-agent',        agentName: 'Triage Agent',         action: 'step_done',   stepId: 'tri-b3', stepDurationMs: 400, progress: 95 },
  { delay: 100,  executionId: 'exec-b3', agentId: 'triage-agent',        agentName: 'Triage Agent',         action: 'step_active', stepId: 'tri-b4', stepLabel: 'Triggering Teams notification',        stepIcon: 'send', progress: 98 },
  { delay: 300,  executionId: 'exec-b3', agentId: 'triage-agent',        agentName: 'Triage Agent',         action: 'step_done',   stepId: 'tri-b4', stepDurationMs: 300, progress: 100 },
  { delay: 100,  executionId: 'exec-b3', agentId: 'triage-agent',        agentName: 'Triage Agent',         action: 'finding',     finding: 'Domain: Integration | P1 | Correlated: IDoc failures + CPU spike (retry storm)' },
  { delay: 100,  executionId: 'exec-b3', agentId: 'triage-agent',        agentName: 'Triage Agent',         action: 'complete',    timelineMessage: 'Triage complete: Integration > IDoc > PartnerProfile | P1 correlated alert', timelineDetail: 'Duration: 2.8s | Tokens: 280 | Model: claude-haiku' },

  // --- Orchestrator acknowledges triage ---
  { delay: 200,  executionId: 'exec-b1', agentId: 'orchestrator',        agentName: 'Casper Orchestrator',  action: 'step_done',   stepId: 'orch-b2', stepDurationMs: 5200, progress: 40 },
  { delay: 100,  executionId: 'exec-b1', agentId: 'orchestrator',        agentName: 'Casper Orchestrator',  action: 'step_active', stepId: 'orch-b3', stepLabel: 'Awaiting diagnostic results...',      stepIcon: 'analysis', progress: 50 },

  // --- Integration Agent (IDoc deep analysis) ---
  { delay: 300,  executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'start',       timelineMessage: 'Integration Agent activated — deep IDoc analysis' },
  { delay: 200,  executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'step_active', stepId: 'int-b1', stepLabel: 'RFC → IDOC_STATUS_GET (last 2 hours)',  stepIcon: 'sap',   progress: 10, timelineMessage: 'RFC → IDOC_STATUS_GET with CREDAT filter (last 2h)', timelineDetail: 'SAP PRD-100 via Cloud Connector — RFC destination CASPER_RFC' },
  { delay: 1100, executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'step_done',   stepId: 'int-b1', stepDurationMs: 1100, progress: 25 },
  { delay: 100,  executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'step_active', stepId: 'int-b2', stepLabel: 'Grouping by partner profile and error code', stepIcon: 'analysis', progress: 35, timelineMessage: 'Grouping 30 failed IDocs by RCVPRN and STATUS', timelineDetail: 'SQL: SELECT RCVPRN, STATUS, COUNT(*) FROM EDIDC GROUP BY RCVPRN, STATUS' },
  { delay: 900,  executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'step_done',   stepId: 'int-b2', stepDurationMs: 900, progress: 48 },
  { delay: 100,  executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'step_active', stepId: 'int-b3', stepLabel: 'Found: 30 failures, status 51, "Error passing to port"', stepIcon: 'check', progress: 55, timelineMessage: '30 IDocs in status 51 — "Error passing to port" (EDIDC-STATUS)', timelineDetail: 'Message type DESADV | Port: TRFC_A000001 | All outbound' },
  { delay: 800,  executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'step_done',   stepId: 'int-b3', stepDurationMs: 800, progress: 65 },
  { delay: 100,  executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'step_active', stepId: 'int-b4', stepLabel: 'Top partner: VENDOR_XYZ (missing output type ZE01)', stepIcon: 'sap', progress: 72, timelineMessage: 'RFC → READ_TABLE (EDPAR) — partner profile VENDOR_XYZ', timelineDetail: 'WE20 config check: Output type ZE01 not found in partner profile' },
  { delay: 1000, executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'step_done',   stepId: 'int-b4', stepDurationMs: 1000, progress: 82 },
  { delay: 100,  executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'step_active', stepId: 'int-b5', stepLabel: 'LLM analyzing failure patterns',       stepIcon: 'llm',  progress: 88, timelineMessage: 'Claude Sonnet analyzing IDoc status records + partner config', timelineDetail: 'Prompt: 1,120 tokens | Context: EDIDC records, EDPAR config, WE20 settings' },
  { delay: 1400, executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'step_done',   stepId: 'int-b5', stepDurationMs: 1400, progress: 95 },
  { delay: 100,  executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'step_active', stepId: 'int-b6', stepLabel: 'Generating remediation: Add ZE01 to WE20, reprocess via BD87', stepIcon: 'data', progress: 98 },
  { delay: 500,  executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'step_done',   stepId: 'int-b6', stepDurationMs: 500, progress: 100 },
  { delay: 100,  executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'finding',     finding: '30 IDocs status 51 — VENDOR_XYZ missing ZE01. Fix: WE20 + BD87 reprocess.' },
  { delay: 100,  executionId: 'exec-b4', agentId: 'integration-agent',   agentName: 'Integration Agent',    action: 'complete',    timelineMessage: 'Root cause: Partner VENDOR_XYZ missing output type ZE01 in WE20', timelineDetail: 'Duration: 7.2s | Tokens: 1,120 | Model: claude-sonnet' },

  // --- KPI Analyst Agent ---
  { delay: 100,  executionId: 'exec-b5', agentId: 'kpi-analyst-agent',   agentName: 'KPI Analyst Agent',    action: 'start',       timelineMessage: 'KPI Analyst Agent activated — measuring business impact' },
  { delay: 200,  executionId: 'exec-b5', agentId: 'kpi-analyst-agent',   agentName: 'KPI Analyst Agent',    action: 'step_active', stepId: 'kpi-b1', stepLabel: 'Mapping to affected KPIs (idoc_success_rate, failed_message_count)', stepIcon: 'analysis', progress: 30, timelineMessage: 'KPI mapping: integration.idoc_success_rate, integration.failed_message_count' },
  { delay: 600,  executionId: 'exec-b5', agentId: 'kpi-analyst-agent',   agentName: 'KPI Analyst Agent',    action: 'step_done',   stepId: 'kpi-b1', stepDurationMs: 600, progress: 55 },
  { delay: 100,  executionId: 'exec-b5', agentId: 'kpi-analyst-agent',   agentName: 'KPI Analyst Agent',    action: 'step_active', stepId: 'kpi-b2', stepLabel: 'Calculating business impact',          stepIcon: 'data',  progress: 70, timelineMessage: 'IDoc success rate: 99.2% → 87.1% (30 failures / 231 total)', timelineDetail: '30 DESADV IDocs = 30 delivery notifications not sent to VENDOR_XYZ' },
  { delay: 800,  executionId: 'exec-b5', agentId: 'kpi-analyst-agent',   agentName: 'KPI Analyst Agent',    action: 'step_done',   stepId: 'kpi-b2', stepDurationMs: 800, progress: 85 },
  { delay: 100,  executionId: 'exec-b5', agentId: 'kpi-analyst-agent',   agentName: 'KPI Analyst Agent',    action: 'step_active', stepId: 'kpi-b3', stepLabel: 'Finding: IDoc success rate dropped from 99% to 87%', stepIcon: 'check', progress: 95 },
  { delay: 500,  executionId: 'exec-b5', agentId: 'kpi-analyst-agent',   agentName: 'KPI Analyst Agent',    action: 'step_done',   stepId: 'kpi-b3', stepDurationMs: 500, progress: 100 },
  { delay: 100,  executionId: 'exec-b5', agentId: 'kpi-analyst-agent',   agentName: 'KPI Analyst Agent',    action: 'finding',     finding: 'IDoc success: 99% → 87% | 30 deliveries delayed | SLA breach risk for VENDOR_XYZ' },
  { delay: 100,  executionId: 'exec-b5', agentId: 'kpi-analyst-agent',   agentName: 'KPI Analyst Agent',    action: 'complete',    timelineMessage: 'Business impact: IDoc success rate dropped 12pp, 30 delivery notifications blocked', timelineDetail: 'Duration: 2.8s | Tokens: 320 | Model: claude-haiku' },

  // --- Orchestrator merges findings ---
  { delay: 300,  executionId: 'exec-b1', agentId: 'orchestrator',        agentName: 'Casper Orchestrator',  action: 'step_done',   stepId: 'orch-b3', stepDurationMs: 14000, progress: 80 },
  { delay: 200,  executionId: 'exec-b1', agentId: 'orchestrator',        agentName: 'Casper Orchestrator',  action: 'step_active', stepId: 'orch-b4', stepLabel: 'Merging agent findings',              stepIcon: 'analysis', progress: 85, timelineMessage: 'Orchestrator merging findings from 4 agents (bottom-up flow)' },
  { delay: 600,  executionId: 'exec-b1', agentId: 'orchestrator',        agentName: 'Casper Orchestrator',  action: 'step_done',   stepId: 'orch-b4', stepDurationMs: 600, progress: 92 },
  { delay: 200,  executionId: 'exec-b1', agentId: 'orchestrator',        agentName: 'Casper Orchestrator',  action: 'step_active', stepId: 'orch-b5', stepLabel: 'Syncing to ServiceNow',               stepIcon: 'send',  progress: 95, timelineMessage: 'ServiceNow → Creating INC0012346 with correlated root cause + SRE data' },
  { delay: 500,  executionId: 'exec-b1', agentId: 'orchestrator',        agentName: 'Casper Orchestrator',  action: 'step_done',   stepId: 'orch-b5', stepDurationMs: 500, progress: 100 },
  { delay: 200,  executionId: 'exec-b1', agentId: 'orchestrator',        agentName: 'Casper Orchestrator',  action: 'finding',     finding: 'All diagnostics complete. IDoc root cause identified. Awaiting engineer action.' },
  { delay: 100,  executionId: 'exec-b1', agentId: 'orchestrator',        agentName: 'Casper Orchestrator',  action: 'complete',    timelineMessage: 'Investigation complete — bottom-up IDoc failure resolved', timelineDetail: 'Total: 16.8s | 4 agents | 6 SAP calls | 3 LLM calls | 1 SRE correlation' },
];

// ============================================================
// HOOK: useAgentSimulation
// ============================================================

export function useAgentSimulation(scenario: 'pricing' | 'idoc' = 'pricing') {
  const [executions, setExecutions] = useState<EnrichedExecution[]>([]);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const timeoutRefs = useRef<ReturnType<typeof setTimeout>[]>([]);
  const startTimeRef = useRef<number>(0);

  const steps = scenario === 'pricing' ? PRICING_SCENARIO : IDOC_SCENARIO;

  // Initialize all executions in Queued state
  const initExecutions = useCallback((): EnrichedExecution[] => {
    if (scenario === 'idoc') {
      return [
        {
          ID: 'exec-b1', agentId: 'orchestrator', agentName: 'Casper Orchestrator',
          status: 'Queued' as AgentStatus, steps: [], progress: 0,
        },
        {
          ID: 'exec-b2', agentId: 'monitoring-agent', agentName: 'Monitoring Agent',
          parentExecution_ID: 'exec-b1', status: 'Queued' as AgentStatus,
          steps: [], progress: 0, llmModel: 'cloud-alm', tokensUsed: 0,
        },
        {
          ID: 'exec-b3', agentId: 'triage-agent', agentName: 'Triage Agent',
          parentExecution_ID: 'exec-b1', status: 'Queued' as AgentStatus,
          steps: [], progress: 0, llmModel: 'claude-haiku', tokensUsed: 0,
        },
        {
          ID: 'exec-b4', agentId: 'integration-agent', agentName: 'Integration Agent',
          parentExecution_ID: 'exec-b1', status: 'Queued' as AgentStatus,
          steps: [], progress: 0, llmModel: 'claude-sonnet', tokensUsed: 0,
        },
        {
          ID: 'exec-b5', agentId: 'kpi-analyst-agent', agentName: 'KPI Analyst Agent',
          parentExecution_ID: 'exec-b1', status: 'Queued' as AgentStatus,
          steps: [], progress: 0, llmModel: 'claude-haiku', tokensUsed: 0,
        },
      ];
    }
    return [
      {
        ID: 'exec-1', agentId: 'orchestrator', agentName: 'Casper Orchestrator',
        status: 'Queued' as AgentStatus, steps: [], progress: 0,
      },
      {
        ID: 'exec-2', agentId: 'triage-agent', agentName: 'Triage Agent',
        parentExecution_ID: 'exec-1', status: 'Queued' as AgentStatus,
        steps: [], progress: 0, llmModel: 'claude-haiku', tokensUsed: 0,
      },
      {
        ID: 'exec-3', agentId: 'pricing-agent', agentName: 'Pricing Error Agent',
        parentExecution_ID: 'exec-1', status: 'Queued' as AgentStatus,
        steps: [], progress: 0, llmModel: 'claude-sonnet', tokensUsed: 0,
      },
      {
        ID: 'exec-4', agentId: 'integration-agent', agentName: 'Integration Agent',
        parentExecution_ID: 'exec-1', status: 'Queued' as AgentStatus,
        steps: [], progress: 0, llmModel: 'claude-sonnet', tokensUsed: 0,
      },
      {
        ID: 'exec-5', agentId: 'kpi-analyst-agent', agentName: 'KPI Analyst Agent',
        parentExecution_ID: 'exec-1', status: 'Queued' as AgentStatus,
        steps: [], progress: 0, llmModel: 'claude-haiku', tokensUsed: 0,
      },
    ];
  }, [scenario]);

  // Apply a single simulation step to the executions state
  const applyStep = useCallback((step: SimulationStep) => {
    setExecutions(prev => {
      return prev.map(exec => {
        if (exec.ID !== step.executionId) return exec;

        const updated = { ...exec };
        const currentSteps = [...(updated.steps || [])];

        switch (step.action) {
          case 'start':
            updated.status = 'Running';
            updated.startedAt = new Date().toISOString();
            updated.progress = 0;
            break;

          case 'step_active':
            if (step.stepId && step.stepLabel) {
              // Mark any previously active step as done (if missed)
              const newSteps = currentSteps.map(s =>
                s.status === 'active' ? { ...s, status: 'done' as const } : s
              );
              // Add the new active step
              const existingIdx = newSteps.findIndex(s => s.id === step.stepId);
              if (existingIdx >= 0) {
                newSteps[existingIdx] = { ...newSteps[existingIdx], status: 'active' as const };
              } else {
                newSteps.push({
                  id: step.stepId!,
                  label: step.stepLabel!,
                  status: 'active' as const,
                  icon: step.stepIcon,
                });
              }
              updated.steps = newSteps;
              updated.currentStep = step.stepId;
            }
            if (step.progress != null) updated.progress = step.progress;
            break;

          case 'step_done':
            if (step.stepId) {
              updated.steps = currentSteps.map(s =>
                s.id === step.stepId
                  ? { ...s, status: 'done' as const, durationMs: step.stepDurationMs }
                  : s
              );
            }
            if (step.progress != null) updated.progress = step.progress;
            break;

          case 'finding':
            updated.finding = step.finding;
            break;

          case 'complete':
            updated.status = 'Success';
            updated.completedAt = new Date().toISOString();
            updated.progress = 100;
            updated.durationMs = updated.startedAt
              ? Date.now() - new Date(updated.startedAt).getTime()
              : 0;
            // Finalize token counts for demo
            if (updated.agentId === 'monitoring-agent') updated.tokensUsed = 180;
            if (updated.agentId === 'triage-agent') updated.tokensUsed = 280;
            if (updated.agentId === 'pricing-agent') updated.tokensUsed = 920;
            if (updated.agentId === 'integration-agent') updated.tokensUsed = 1120;
            if (updated.agentId === 'kpi-analyst-agent') updated.tokensUsed = 350;
            break;

          case 'fail':
            updated.status = 'Failed';
            updated.completedAt = new Date().toISOString();
            updated.errorMessage = step.finding;
            break;
        }

        return updated;
      });
    });

    // Add timeline event
    if (step.timelineMessage) {
      const eventType = step.action === 'start' ? 'started'
        : step.action === 'complete' ? 'completed'
        : step.action === 'fail' ? 'error'
        : step.stepIcon === 'llm' ? 'llm_call'
        : step.stepIcon === 'sap' || step.stepIcon === 'tool' ? 'tool_call'
        : step.action === 'finding' ? 'finding'
        : 'tool_call';

      setTimeline(prev => [...prev, {
        id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date(),
        agentId: step.agentId,
        agentName: step.agentName,
        type: eventType as TimelineEvent['type'],
        message: step.timelineMessage!,
        detail: step.timelineDetail,
      }]);
    }
  }, []);

  // Start the simulation
  const startSimulation = useCallback(() => {
    // Clear previous
    timeoutRefs.current.forEach(t => clearTimeout(t));
    timeoutRefs.current = [];

    setExecutions(initExecutions());
    setTimeline([]);
    setIsRunning(true);
    setIsComplete(false);
    startTimeRef.current = Date.now();

    let cumulativeDelay = 0;

    steps.forEach((step, idx) => {
      cumulativeDelay += step.delay;
      const t = setTimeout(() => {
        applyStep(step);
        if (idx === steps.length - 1) {
          setIsRunning(false);
          setIsComplete(true);
        }
      }, cumulativeDelay);
      timeoutRefs.current.push(t);
    });
  }, [steps, initExecutions, applyStep]);

  // Reset
  const resetSimulation = useCallback(() => {
    timeoutRefs.current.forEach(t => clearTimeout(t));
    timeoutRefs.current = [];
    setExecutions(initExecutions());
    setTimeline([]);
    setIsRunning(false);
    setIsComplete(false);
  }, [initExecutions]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      timeoutRefs.current.forEach(t => clearTimeout(t));
    };
  }, []);

  // Auto-start on mount
  useEffect(() => {
    const t = setTimeout(() => startSimulation(), 800);
    return () => clearTimeout(t);
  }, [startSimulation]);

  return {
    executions,
    timeline,
    isRunning,
    isComplete,
    startSimulation,
    resetSimulation,
  };
}
