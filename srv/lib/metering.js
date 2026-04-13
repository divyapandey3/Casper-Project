/**
 * Usage Metering Service
 * Tracks per-tenant consumption for billing and quota enforcement
 */

const cds = require('@sap/cds');

/**
 * Check if tenant has remaining quota for an operation
 */
async function checkQuota(tenantId, quotaType) {
  const { TenantQuota, Tenants } = cds.entities;

  const tenant = await SELECT.one.from(Tenants).where({ ID: tenantId });
  if (!tenant) return { allowed: true }; // no tenant config = development mode

  // Enterprise tier = unlimited
  if (tenant.tier === 'Enterprise') return { allowed: true };

  const quota = await SELECT.one.from(TenantQuota).where({ tenant_ID: tenantId });
  if (!quota) return { allowed: true }; // no quota configured

  // Check if monthly reset is needed
  const today = new Date();
  const lastReset = quota.lastResetDate ? new Date(quota.lastResetDate) : null;
  if (!lastReset || lastReset.getMonth() !== today.getMonth()) {
    await _resetMonthlyCounters(tenantId);
    return { allowed: true };
  }

  switch (quotaType) {
    case 'resolution':
      if (quota.maxResolutionsPerMonth === -1) return { allowed: true };
      if (quota.currentResolutions >= quota.maxResolutionsPerMonth) {
        return {
          allowed: false,
          overage: true,
          overagePrice: tenant.tier === 'Essentials' ? 15 : 10,
          current: quota.currentResolutions,
          max: quota.maxResolutionsPerMonth
        };
      }
      break;

    case 'chat':
      if (quota.maxChatMessagesPerMonth === -1) return { allowed: true };
      if (quota.currentChatMessages >= quota.maxChatMessagesPerMonth) {
        return { allowed: false, overage: false, message: 'Chat message limit reached' };
      }
      break;

    case 'agent':
      if (quota.maxAgentInvocationsPerDay === -1) return { allowed: true };
      if (quota.currentAgentInvocations >= quota.maxAgentInvocationsPerDay) {
        return { allowed: false, overage: false, message: 'Daily agent invocation limit reached' };
      }
      break;
  }

  return { allowed: true };
}

/**
 * Increment resolution counter
 */
async function incrementResolution(tenantId) {
  const { TenantQuota } = cds.entities;
  await UPDATE(TenantQuota).where({ tenant_ID: tenantId }).set({
    currentResolutions: { '+=': 1 }
  });
  await _recordDailyMetric(tenantId, 'resolutionCount', 1);
}

/**
 * Increment chat message counter
 */
async function incrementChatMessage(tenantId) {
  const { TenantQuota } = cds.entities;
  await UPDATE(TenantQuota).where({ tenant_ID: tenantId }).set({
    currentChatMessages: { '+=': 1 }
  });
  await _recordDailyMetric(tenantId, 'chatMessageCount', 1);
}

/**
 * Increment agent invocation counter
 */
async function incrementAgentInvocation(tenantId, tokensUsed = 0) {
  const { TenantQuota } = cds.entities;
  await UPDATE(TenantQuota).where({ tenant_ID: tenantId }).set({
    currentAgentInvocations: { '+=': 1 }
  });
  await _recordDailyMetric(tenantId, 'agentInvocations', 1);
  if (tokensUsed > 0) {
    await _recordDailyMetric(tenantId, 'tokensConsumed', tokensUsed);
  }
}

/**
 * Get current usage stats for a tenant
 */
async function getUsageStats(tenantId) {
  const { TenantQuota, UsageMetrics } = cds.entities;
  const quota = await SELECT.one.from(TenantQuota).where({ tenant_ID: tenantId });
  const today = new Date().toISOString().slice(0, 10);
  const todayMetrics = await SELECT.one.from(UsageMetrics)
    .where({ tenant_ID: tenantId, metricDate: today });

  return {
    quota,
    today: todayMetrics || { resolutionCount: 0, chatMessageCount: 0, agentInvocations: 0 }
  };
}

// ---- Internal Helpers ----

async function _resetMonthlyCounters(tenantId) {
  const { TenantQuota } = cds.entities;
  await UPDATE(TenantQuota).where({ tenant_ID: tenantId }).set({
    currentResolutions: 0,
    currentChatMessages: 0,
    overageResolutions: 0,
    lastResetDate: new Date().toISOString().slice(0, 10)
  });
}

async function _recordDailyMetric(tenantId, field, increment) {
  const { UsageMetrics } = cds.entities;
  const today = new Date().toISOString().slice(0, 10);

  const existing = await SELECT.one.from(UsageMetrics)
    .where({ tenant_ID: tenantId, metricDate: today });

  if (existing) {
    await UPDATE(UsageMetrics).where({ ID: existing.ID }).set({
      [field]: { '+=': increment }
    });
  } else {
    await INSERT.into(UsageMetrics).entries({
      tenant_ID: tenantId,
      metricDate: today,
      [field]: increment
    });
  }
}

module.exports = { checkQuota, incrementResolution, incrementChatMessage, incrementAgentInvocation, getUsageStats };
