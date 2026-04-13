/**
 * IDoc Monitoring Service — Real SAP IDoc integration
 * Exposes IDoc monitoring capabilities: overview, failed IDocs, details,
 * partner profiles, reprocessing, and connection testing.
 */
service IDocService @(path: '/api/idoc') {

  /**
   * Dashboard-level IDoc KPIs: totals, success rate, breakdowns
   */
  function getOverview(daysBack: Integer) returns String;

  /**
   * List of failed IDocs needing attention
   */
  function getFailedIdocs(daysBack: Integer, limit: Integer) returns String;

  /**
   * Full IDoc detail with status history (WE02 equivalent)
   */
  function getIdocDetail(docnum: String) returns String;

  /**
   * Partner profile lookup (WE20 equivalent)
   */
  function getPartnerProfile(partner: String, partnerType: String, mestype: String) returns String;

  /**
   * IDoc status counts for KPI dashboard (last 24h)
   */
  function getStatusCounts() returns String;

  /**
   * Test SAP system connectivity
   */
  function testConnection() returns String;

  /**
   * Reprocess failed IDocs (BD87 equivalent) — write operation
   */
  action reprocessIdocs(docnums: array of String) returns String;
}
