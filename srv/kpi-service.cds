using casper from '../db/schema';

/**
 * KPI Service — Dashboard data provider
 * Aggregates KPI values, thresholds, and trends for the React dashboard
 */
service KPIService @(path: '/api/kpi') {

  @readonly
  entity KPIValues     as projection on casper.KPIValues;

  @readonly
  entity KPIThresholds as projection on casper.KPIThresholds;

  /**
   * Get dashboard summary — all KPI domains with RAG status counts
   */
  function getDashboardSummary(
    systemId : String
  ) returns {
    integration    : { red: Integer; amber: Integer; green: Integer; total: Integer };
    batchProcessing: { red: Integer; amber: Integer; green: Integer; total: Integer };
    systemHealth   : { red: Integer; amber: Integer; green: Integer; total: Integer };
    pricingOrderFlow: { red: Integer; amber: Integer; green: Integer; total: Integer };
  };

  /**
   * Get detailed KPIs for a specific domain
   */
  function getDomainKPIs(
    domain   : String,
    systemId : String
  ) returns array of {
    kpiId        : String;
    kpiName      : String;
    currentValue : Decimal;
    ragStatus    : String;
    unit         : String;
    trend        : String;
    trendData    : String;
    redThreshold : Decimal;
    amberThreshold: Decimal;
  };

  /**
   * Get KPI trend data (sparkline) for a specific KPI
   */
  function getKPITrend(
    kpiId    : String,
    systemId : String,
    period   : String          // '24h', '7d', '30d'
  ) returns array of {
    timestamp : Timestamp;
    value     : Decimal;
  };
}
