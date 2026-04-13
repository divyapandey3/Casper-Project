namespace casper;

using { cuid, managed } from '@sap/cds/common';

// ============================================================
// CORE ENTITIES
// ============================================================

/**
 * Tenant configuration — per-client settings
 */
entity Tenants : cuid, managed {
  name              : String(200) not null;
  industry          : String enum { Manufacturing; Retail; Pharma; Finance; Utilities; Technology; Other };
  tier              : String enum { Essentials; Professional; Enterprise } default 'Essentials';
  timezone          : String(50) default 'UTC';
  currency          : String(3) default 'EUR';
  language          : String(2) default 'EN';

  // Feature toggles (progressive enablement)
  enablePricingKPIs    : Boolean default true;
  enableAutoRemediate  : Boolean default false;   // Tier 3+ only
  enableServiceNow     : Boolean default false;   // Tier 2+
  enableSREWebhooks    : Boolean default false;   // Tier 1+
  enableCloudALM       : Boolean default false;   // Tier 4

  // Notification config
  teamsWebhookUrl      : String(500);
  digestFrequency      : String(10) default '4h'; // Values: 1h, 4h, 8h, daily
  escalationEmail      : String(200);

  // Polling frequencies (seconds)
  pollingFrequency_cloudAlm : Integer default 300;
  pollingFrequency_rfc      : Integer default 600;
  pollingFrequency_kpiCalc  : Integer default 900;

  // Data retention
  dataRetentionDays    : Integer default 90;

  // Relationships
  systems        : Composition of many SystemConnections on systems.tenant = $self;
  kpiThresholds  : Composition of many KPIThresholds on kpiThresholds.tenant = $self;
  agentConfigs   : Composition of many AgentConfigs on agentConfigs.tenant = $self;
  approvalMatrix : Composition of many ApprovalMatrix on approvalMatrix.tenant = $self;
  notifyRules    : Composition of many NotificationRules on notifyRules.tenant = $self;
  quota          : Composition of one TenantQuota on quota.tenant = $self;
  mcpServers     : Composition of many MCPServerRegistry on mcpServers.tenant = $self;
  benchmarks     : Composition of many Benchmarks on benchmarks.tenant = $self;
}

/**
 * SAP system connections per tenant (supports multi-landscape: DEV/QAS/PRD)
 */
entity SystemConnections : cuid, managed {
  tenant           : Association to Tenants;
  systemId         : String(20) not null;         // e.g., "PRD-100", "QAS-200"
  displayName      : String(100);
  landscape        : String enum { DEV; QAS; PRD; DR; Sandbox } default 'PRD';
  systemVersion    : String enum { ECC; S4HANA; S4HANA_CLOUD } default 'S4HANA';
  destinationName  : String(200);                 // BTP Destination Service entry
  cloudAlmServiceId: String(200);
  monitoringEnabled: Boolean default true;
  agentWriteAccess : Boolean default false;
  clientNumber     : String(3) default '100';
}

// ============================================================
// KPI CONFIGURATION
// ============================================================

/**
 * KPI threshold definitions — configurable per tenant, per system
 * Hierarchical: platform defaults → industry template → tenant → system-level
 */
entity KPIThresholds : cuid, managed {
  tenant           : Association to Tenants;
  kpiId            : String(100) not null;        // e.g., "integration.idoc_success_rate"
  kpiName          : String(200);
  domain           : String enum { Integration; BatchProcessing; SystemHealth; PricingOrderFlow };
  systemId         : String(20) default '*';      // '*' = all systems
  redThreshold     : Decimal(15,2);
  amberThreshold   : Decimal(15,2);
  greenThreshold   : Decimal(15,2);
  unit             : String(20);                  // '%', 'count', 'EUR', 'seconds'
  direction        : String enum { higher_is_better; lower_is_better } default 'higher_is_better';
  enabled          : Boolean default true;
  pollingInterval  : Integer default 300;
  description      : String(500);
}

/**
 * Live KPI values — refreshed by Monitoring Agent
 */
entity KPIValues : cuid, managed {
  tenant           : Association to Tenants;
  kpiId            : String(100) not null;
  systemId         : String(20) not null;
  currentValue     : Decimal(15,2);
  previousValue    : Decimal(15,2);
  ragStatus        : String enum { Red; Amber; Green } default 'Green';
  lastCalculated   : Timestamp;
  trend            : String enum { Improving; Stable; Degrading } default 'Stable';
  trendData        : LargeString;                 // JSON array of last 24hr values for sparkline
}

// ============================================================
// INCIDENTS
// ============================================================

/**
 * Incidents — created by top-down (KPI drill-down) or bottom-up (monitoring agent)
 */
entity Incidents : cuid, managed {
  tenant           : Association to Tenants;
  systemId         : String(20);
  incidentNumber   : String(50);                  // e.g., "CASPER-INC-2026-001"

  // Classification
  source           : String enum { TopDown; BottomUp; SREWebhook; Manual };
  domain           : String enum { Integration; BatchProcessing; SystemHealth; PricingOrderFlow; Other };
  category         : String(100);                 // e.g., "IDoc Failure", "Pricing Condition Error"
  subcategory      : String(100);
  priority         : String enum { P1; P2; P3; P4 } default 'P3';

  // Status lifecycle
  status           : String enum { New; Triaged; Diagnosing; AwaitingAction; Accepted; Denied; ManualHandle; Resolved; Escalated } default 'New';

  // Content
  summary          : String(500);
  description      : LargeString;
  rootCause        : LargeString;
  recommendation   : LargeString;
  businessImpact   : LargeString;                 // JSON: { revenue, sla, customers }

  // Affected KPIs
  affectedKPIs     : LargeString;                 // JSON array of KPI IDs affected

  // SRE correlation
  sreSource        : String(50);                  // e.g., "datadog", "splunk"
  sreEventId       : String(200);
  correlatedEvents : LargeString;                 // JSON array of correlated SRE events

  // ServiceNow sync
  snowIncidentId   : String(50);                  // ServiceNow sys_id
  snowIncidentNumber: String(20);                 // e.g., "INC0012345"
  snowSyncStatus   : String enum { Pending; Synced; Error; NotApplicable } default 'NotApplicable';
  snowChangeRequestId : String(50);
  snowKBArticleId  : String(50);

  // Resolution
  resolvedBy       : String(200);                 // engineer name or "agent-auto"
  resolvedAt       : Timestamp;
  resolutionNotes  : LargeString;
  engineerAction   : String enum { Accepted; Denied; AskedQuestion; ManualHandle; Escalated };

  // Relationships
  executions       : Composition of many AgentExecutions on executions.incident = $self;
  chatMessages     : Composition of many ChatMessages on chatMessages.incident = $self;
}

// ============================================================
// AGENT EXECUTION TRACKING
// ============================================================

/**
 * Agent execution trace — drives the live animated tree in the UI
 */
entity AgentExecutions : cuid, managed {
  tenant           : Association to Tenants;
  incident         : Association to Incidents;
  agentId          : String(50) not null;         // e.g., "triage-agent", "integration-agent"
  agentName        : String(100);
  parentExecution  : Association to AgentExecutions; // tree structure (orchestrator → child agents)

  // Status (drives React Flow node animation)
  status           : String enum { Queued; Running; Success; Failed; Waiting; Cancelled } default 'Queued';
  startedAt        : Timestamp;
  completedAt      : Timestamp;
  durationMs       : Integer;

  // Execution details
  input            : LargeString;                 // JSON: what was passed to the agent
  output           : LargeString;                 // JSON: what the agent returned
  toolsCalled      : LargeString;                 // JSON array of tool invocations
  llmModel         : String(50);                  // which LLM was used
  tokensUsed       : Integer;

  // Error info
  errorMessage     : LargeString;
  retryCount       : Integer default 0;
}

/**
 * Agent configuration per tenant — enable/disable, model override, etc.
 */
entity AgentConfigs : cuid, managed {
  tenant           : Association to Tenants;
  agentId          : String(50) not null;
  agentName        : String(100);
  enabled          : Boolean default true;
  llmModel         : String(50) default 'claude-sonnet';
  maxRetries       : Integer default 3;
  timeoutSeconds   : Integer default 120;
  autoExecute      : Boolean default false;
  customPromptAppend : LargeString;               // client can append to system prompt
  description      : String(500);
}

// ============================================================
// ENGINEER CHAT
// ============================================================

/**
 * Conversational chat between engineer and agent
 */
entity ChatMessages : cuid, managed {
  tenant           : Association to Tenants;
  incident         : Association to Incidents;
  role             : String enum { engineer; agent; system } not null;
  message          : LargeString not null;
  agentId          : String(50);                  // which agent responded
  tokensUsed       : Integer;
  timestamp        : Timestamp;
}

// ============================================================
// APPROVAL & GOVERNANCE
// ============================================================

entity ApprovalMatrix : cuid, managed {
  tenant           : Association to Tenants;
  actionType       : String(100) not null;        // e.g., "idoc_reprocess", "condition_update"
  actionDescription: String(500);
  approvalMode     : String enum { auto; single_approve; dual_approve; manual_only } default 'single_approve';
  approverRoles    : LargeString;                 // JSON array of role names
  maxAutoExecPerHour: Integer default 10;
  requireChangeRequest : Boolean default false;
}

// ============================================================
// NOTIFICATIONS
// ============================================================

entity NotificationRules : cuid, managed {
  tenant           : Association to Tenants;
  ruleId           : String(50) not null;
  ruleName         : String(200);
  priority         : String enum { P1; P2; P3; P4 };
  domain           : String enum { Integration; BatchProcessing; SystemHealth; PricingOrderFlow; AllDomains } default 'AllDomains';
  channel          : String enum { teams_immediate; teams_digest; email; dashboard_only } default 'teams_immediate';
  recipients       : LargeString;                 // JSON array of Teams user IDs or emails
  suppressDuplicate: Boolean default true;
  suppressWindowMin: Integer default 30;
}

// ============================================================
// SRE WEBHOOK EVENTS
// ============================================================

/**
 * Common Event Schema — normalized from all SRE tools
 */
entity SREEvents : cuid, managed {
  tenant           : Association to Tenants;
  source           : String(50) not null;         // "datadog", "splunk", "pagerduty", etc.
  externalEventId  : String(200);
  severity         : String enum { critical; high; medium; low; info };
  summary          : String(500);
  status           : String enum { firing; resolved; acknowledged };
  eventTimestamp   : Timestamp;
  labels           : LargeString;                 // JSON key-value pairs
  dedupKey         : String(200);
  rawPayload       : LargeString;                 // original webhook payload
  correlatedIncident: Association to Incidents;
  processed        : Boolean default false;
}

// ============================================================
// SERVICENOW SYNC
// ============================================================

entity ServiceNowConfig : cuid, managed {
  tenant           : Association to Tenants;
  instanceUrl      : String(500);                 // e.g., "https://client.service-now.com"
  oauthClientId    : String(200);
  oauthClientSecret: String(500);                 // encrypted
  assignmentGroup  : String(200) default 'SAP_SUPPORT';
  defaultCategory  : String(100) default 'Software';
  cmdbMapping      : LargeString;                 // JSON: systemId → ServiceNow CI sys_id
  syncEnabled      : Boolean default true;
  lastSyncAt       : Timestamp;
  syncErrors       : Integer default 0;
}

// ============================================================
// USAGE METERING & QUOTAS
// ============================================================

entity TenantQuota : cuid, managed {
  tenant                    : Association to Tenants;
  maxResolutionsPerMonth    : Integer default 200;
  maxChatMessagesPerMonth   : Integer default 50;
  maxAgentInvocationsPerDay : Integer default 100;
  maxConcurrentAgents       : Integer default 2;
  currentResolutions        : Integer default 0;
  currentChatMessages       : Integer default 0;
  currentAgentInvocations   : Integer default 0;
  lastResetDate             : Date;
  overageResolutions        : Integer default 0;  // billed at overage rate
}

entity UsageMetrics : cuid, managed {
  tenant           : Association to Tenants;
  metricDate       : Date not null;
  resolutionCount  : Integer default 0;
  chatMessageCount : Integer default 0;
  agentInvocations : Integer default 0;
  tokensConsumed   : Integer default 0;
  estimatedCostEUR : Decimal(10,2) default 0;
}

// ============================================================
// MCP SERVER REGISTRY
// ============================================================

entity MCPServerRegistry : cuid, managed {
  tenant           : Association to Tenants;
  serverId         : String(50) not null;
  serverName       : String(200);
  serverType       : String enum {
    odata_mcp_proxy; cap_mcp; servicenow_mcp; atlassian_mcp;
    database_mcp; custom
  };
  transportType    : String enum { stdio; sse; streamable_http } default 'streamable_http';
  endpoint         : String(500);
  authType         : String enum { none; oauth2; api_key; destination } default 'destination';
  authConfig       : LargeString;                 // JSON (encrypted)
  enabled          : Boolean default true;
  toolFilter       : LargeString;                 // JSON array of tool names to expose
  description      : String(500);
}

// ============================================================
// BENCHMARKS
// ============================================================

entity Benchmarks : cuid, managed {
  tenant           : Association to Tenants;
  metricId         : String(100) not null;        // e.g., "avg_resolution_time"
  metricName       : String(200);
  baselineValue    : Decimal(15,2);
  targetValue      : Decimal(15,2);
  currentValue     : Decimal(15,2);
  unit             : String(20);
  lastUpdated      : Timestamp;
}

// ============================================================
// READINESS ASSESSMENT
// ============================================================

entity Assessments : cuid, managed {
  tenant           : Association to Tenants;
  assessedBy       : String(200);
  assessedAt       : Timestamp;
  overallScore     : Decimal(5,2);                // 0-100
  readinessLevel   : String enum { Ready; ConditionallyReady; PreparationRequired; NotReady };

  // Dimension scores (1-5)
  dataQuality          : Decimal(3,1);
  apiReadiness         : Decimal(3,1);
  aiInfrastructure     : Decimal(3,1);
  processStandardization: Decimal(3,1);
  securityGovernance   : Decimal(3,1);
  organizationalCulture: Decimal(3,1);
  strategicAlignment   : Decimal(3,1);
  talentSkills         : Decimal(3,1);

  notes            : LargeString;
  recommendations  : LargeString;                 // JSON array of recommended actions
  responses        : Composition of many AssessmentResponses on responses.assessment = $self;
}

entity AssessmentResponses : cuid {
  assessment       : Association to Assessments;
  dimension        : String(50);
  questionId       : String(50);
  question         : String(500);
  answer           : LargeString;
  score            : Integer;                     // 1-5
  notes            : LargeString;
}

// ============================================================
// RUNBOOKS & ERROR PATTERNS (Knowledge Base)
// ============================================================

entity Runbooks : cuid, managed {
  tenant           : Association to Tenants;       // null = platform-wide
  runbookId        : String(50) not null;
  title            : String(200);
  domain           : String enum { Integration; BatchProcessing; SystemHealth; PricingOrderFlow };
  category         : String(100);
  symptoms         : LargeString;                  // what the issue looks like
  rootCause        : LargeString;
  resolutionSteps  : LargeString;                  // JSON array of ordered steps
  autoExecutable   : Boolean default false;
  requiredAuth     : LargeString;                  // JSON: SAP authorizations needed
  successCount     : Integer default 0;
  failureCount     : Integer default 0;
}

entity ErrorPatterns : cuid, managed {
  patternId        : String(50) not null;
  domain           : String enum { Integration; BatchProcessing; SystemHealth; PricingOrderFlow };
  errorCode        : String(50);                   // e.g., IDoc status "51", ABAP dump "RABAX_STATE"
  errorMessage     : String(500);                  // pattern to match
  severity         : String enum { critical; high; medium; low };
  linkedRunbook    : Association to Runbooks;
  embedding        : LargeString;                  // HANA Vector Engine embedding for similarity search
}
