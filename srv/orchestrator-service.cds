using casper from '../db/schema';

/**
 * Orchestrator Service — Central brain of Project Casper
 * Handles incident intake, agent invocation, WebSocket push, and workflow coordination
 */
service OrchestratorService @(path: '/api/orchestrator') {

  // Read-only projections for dashboard consumption
  entity KPIs       as projection on casper.KPIValues;
  entity Thresholds as projection on casper.KPIThresholds;

  // Incident management
  entity Incidents  as projection on casper.Incidents;

  // Agent execution tracking (feeds the React Flow animated tree)
  entity AgentExecutions as projection on casper.AgentExecutions;

  // ---- ACTIONS ----

  /**
   * Top-Down Flow: Engineer drills into a Red/Amber KPI
   * Triggers the agent chain: Triage → Domain Agent → KPI Analyst
   * Returns incident ID; real-time updates via WebSocket
   */
  action investigateKPI(
    kpiId     : String,
    systemId  : String
  ) returns { incidentId : String };

  /**
   * Bottom-Up Flow: Monitoring Agent or SRE webhook detected an issue
   * Creates incident and kicks off triage → diagnostic chain
   */
  action reportIncident(
    source    : String,           // 'monitoring', 'sre_webhook', 'manual'
    domain    : String,
    summary   : String,
    details   : LargeString,
    systemId  : String,
    priority  : String,
    sreEventId: String
  ) returns { incidentId : String };

  /**
   * Engineer Action: Accept the recommended fix
   */
  action acceptResolution(
    incidentId : String
  ) returns { success : Boolean; message : String };

  /**
   * Engineer Action: Deny the recommended fix
   */
  action denyResolution(
    incidentId : String,
    reason     : String
  ) returns { success : Boolean };

  /**
   * Engineer Action: Escalate to next level
   */
  action escalateIncident(
    incidentId : String,
    notes      : String
  ) returns { success : Boolean };

  /**
   * Engineer Action: Mark as manual handle
   */
  action manualHandle(
    incidentId : String,
    assignTo   : String
  ) returns { success : Boolean };

  /**
   * Refresh KPI values for a tenant (manual trigger)
   */
  action refreshKPIs(
    systemId   : String
  ) returns { refreshed : Integer };
}
