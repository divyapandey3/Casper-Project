using casper from '../db/schema';

/**
 * Admin Service — Tenant configuration and management
 * Powers the Admin UI screens for thresholds, agents, approvals, etc.
 */
service AdminService @(path: '/api/admin') @(requires: 'admin') {

  entity Tenants           as projection on casper.Tenants;
  entity SystemConnections as projection on casper.SystemConnections;
  entity KPIThresholds     as projection on casper.KPIThresholds;
  entity AgentConfigs      as projection on casper.AgentConfigs;
  entity ApprovalMatrix    as projection on casper.ApprovalMatrix;
  entity NotificationRules as projection on casper.NotificationRules;
  entity TenantQuota       as projection on casper.TenantQuota;
  entity MCPServerRegistry as projection on casper.MCPServerRegistry;
  entity Benchmarks        as projection on casper.Benchmarks;
  entity ServiceNowConfig  as projection on casper.ServiceNowConfig;
  entity Runbooks          as projection on casper.Runbooks;
  entity ErrorPatterns     as projection on casper.ErrorPatterns;
  entity UsageMetrics      as projection on casper.UsageMetrics;

  // Readiness Assessment
  entity Assessments       as projection on casper.Assessments;
  entity AssessmentResponses as projection on casper.AssessmentResponses;

  /**
   * Apply an industry template to a tenant
   * Overwrites thresholds, notification rules, and agent configs with industry defaults
   */
  action applyIndustryTemplate(
    industry : String
  ) returns { applied : Boolean; message : String };

  /**
   * Test ServiceNow connection
   */
  action testServiceNowConnection() returns { success : Boolean; message : String };

  /**
   * Test SRE webhook endpoint (sends a test event)
   */
  action testWebhook(
    source : String
  ) returns { success : Boolean; message : String };

  /**
   * Test MCP server connection and discover tools
   */
  action testMCPServer(
    serverId : String
  ) returns { success : Boolean; tools : LargeString; message : String };

  /**
   * Calculate readiness assessment score
   */
  action calculateAssessmentScore(
    assessmentId : String
  ) returns { overallScore : Decimal; readinessLevel : String; recommendations : LargeString };

  /**
   * Reset monthly usage counters
   */
  action resetUsageCounters() returns { success : Boolean };
}
