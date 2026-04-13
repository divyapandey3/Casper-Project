const cds = require('@sap/cds');

/**
 * KPI Service — Dashboard data provider
 * Serves KPI values, thresholds, and trends for the React dashboard.
 * Uses mock data in development; connects to HANA in production.
 */
module.exports = class KPIService extends cds.ApplicationService {

  init() {
    const { KPIValues, KPIThresholds } = this.entities;

    // Load IDoc monitor for real SAP data
    this.idocMonitor = require('./lib/sap-idoc-monitor');

    // ---- Custom function implementations ----

    this.on('getDashboardSummary', async (req) => {
      const systemId = req.data.systemId || '*';
      const tenantId = req.user?.tenant || 'default';

      // Try real SAP data first for Integration domain
      let integrationSummary = { red: 2, amber: 1, green: 2, total: 5 };
      try {
        const overview = await this.idocMonitor.getIdocOverview({ daysBack: 30 });
        if (overview.dataSource === 'live') {
          // Calculate RAG from real data
          const rate = overview.successRate;
          const failCount = overview.failedIdocs;
          let idocRag = rate < 90 ? 'red' : rate < 95 ? 'amber' : 'green';
          let failRag = failCount > 50 ? 'red' : failCount > 20 ? 'amber' : 'green';
          integrationSummary = {
            red: (idocRag === 'red' ? 1 : 0) + (failRag === 'red' ? 1 : 0),
            amber: (idocRag === 'amber' ? 1 : 0) + (failRag === 'amber' ? 1 : 0),
            green: 3 + (idocRag === 'green' ? 1 : 0) + (failRag === 'green' ? 1 : 0) - 2,
            total: 5,
            dataSource: 'live',
            successRate: rate,
            totalIdocs: overview.totalIdocs,
            failedIdocs: overview.failedIdocs,
          };
        }
      } catch (e) { /* use mock */ }

      try {
        const kpis = await SELECT.from(KPIValues).where({ tenant_ID: tenantId });
        if (kpis.length > 0) {
          const result = this._aggregateByDomain(kpis);
          result.integration = integrationSummary;
          return result;
        }
      } catch (e) { /* fall through */ }

      return {
        integration: integrationSummary,
        batchProcessing: { red: 1, amber: 1, green: 2, total: 4 },
        systemHealth: { red: 0, amber: 1, green: 3, total: 4 },
        pricingOrderFlow: { red: 2, amber: 1, green: 2, total: 5 }
      };
    });

    this.on('getDomainKPIs', async (req) => {
      const { domain, systemId } = req.data;
      const tenantId = req.user?.tenant || 'default';

      // For Integration domain, enrich with real SAP IDoc data
      if (domain === 'Integration') {
        try {
          const overview = await this.idocMonitor.getIdocOverview({ daysBack: 365 });
          if (overview.dataSource === 'live') {
            const rate = overview.successRate;
            const failCount = overview.failedIdocs;
            const mockKpis = JSON.parse(JSON.stringify(MOCK_DOMAIN_KPIS.Integration));

            // Replace IDoc Success Rate with REAL data
            const idocKpi = mockKpis.find(k => k.kpiId === 'integration.idoc_success_rate');
            if (idocKpi) {
              idocKpi.currentValue = rate;
              idocKpi.ragStatus = rate < 90 ? 'Red' : rate < 95 ? 'Amber' : 'Green';
              idocKpi.trend = rate >= 95 ? 'Improving' : rate >= 90 ? 'Stable' : 'Degrading';
              idocKpi.dataSource = 'live';
              idocKpi.sapSystem = 'S4PCLNT200';
              idocKpi.totalIdocs = overview.totalIdocs;
            }

            // Replace Failed Message Count with REAL data
            const failKpi = mockKpis.find(k => k.kpiId === 'integration.failed_message_count');
            if (failKpi) {
              failKpi.currentValue = failCount;
              failKpi.ragStatus = failCount > 50 ? 'Red' : failCount > 20 ? 'Amber' : 'Green';
              failKpi.trend = failCount === 0 ? 'Improving' : 'Stable';
              failKpi.dataSource = 'live';
            }

            // Add SAP connection badge
            mockKpis.push({
              kpiId: 'integration.sap_connection',
              kpiName: 'SAP Connection Status',
              currentValue: 1,
              ragStatus: 'Green',
              unit: 'status',
              trend: 'Stable',
              trendData: '[]',
              dataSource: 'live',
              sapSystem: 'S4PCLNT200',
              sapHost: '10.224.79.84',
              messageTypes: overview.byMessageType,
            });

            return mockKpis;
          }
        } catch (e) { /* fall through to mock */ }
      }

      try {
        const kpis = await SELECT.from(KPIValues)
          .where({ tenant_ID: tenantId, ...(systemId && systemId !== '*' ? { systemId } : {}) });

        if (kpis.length > 0) {
          const thresholds = await SELECT.from(KPIThresholds)
            .where({ tenant_ID: tenantId, domain });
          return this._mergeKPIsWithThresholds(kpis, thresholds, domain);
        }
      } catch (e) {
        // Fall through to mock data
      }

      // Mock data per domain
      return MOCK_DOMAIN_KPIS[domain] || [];
    });

    this.on('getKPITrend', async (req) => {
      const { kpiId, systemId, period } = req.data;

      // Generate mock trend data
      const points = period === '24h' ? 24 : period === '7d' ? 7 : 30;
      const now = new Date();
      const trend = [];

      for (let i = points; i >= 0; i--) {
        const ts = new Date(now);
        if (period === '24h') ts.setHours(ts.getHours() - i);
        else ts.setDate(ts.getDate() - i);

        trend.push({
          timestamp: ts.toISOString(),
          value: this._generateTrendValue(kpiId, i, points)
        });
      }

      return trend;
    });

    return super.init();
  }

  // ---- Helper methods ----

  _aggregateByDomain(kpis) {
    const domains = {
      integration: { red: 0, amber: 0, green: 0, total: 0 },
      batchProcessing: { red: 0, amber: 0, green: 0, total: 0 },
      systemHealth: { red: 0, amber: 0, green: 0, total: 0 },
      pricingOrderFlow: { red: 0, amber: 0, green: 0, total: 0 }
    };

    const domainMap = {
      'Integration': 'integration',
      'BatchProcessing': 'batchProcessing',
      'SystemHealth': 'systemHealth',
      'PricingOrderFlow': 'pricingOrderFlow'
    };

    for (const kpi of kpis) {
      const domainKey = domainMap[kpi.domain] || 'integration';
      if (domains[domainKey]) {
        domains[domainKey].total++;
        const status = (kpi.ragStatus || 'Green').toLowerCase();
        if (status === 'red') domains[domainKey].red++;
        else if (status === 'amber') domains[domainKey].amber++;
        else domains[domainKey].green++;
      }
    }

    return domains;
  }

  _mergeKPIsWithThresholds(kpis, thresholds, domain) {
    const thresholdMap = {};
    for (const t of thresholds) {
      thresholdMap[t.kpiId] = t;
    }

    return kpis
      .filter(k => k.kpiId && k.kpiId.startsWith(domain.toLowerCase().replace(/([A-Z])/g, '_$1').toLowerCase()))
      .map(k => {
        const t = thresholdMap[k.kpiId] || {};
        return {
          kpiId: k.kpiId,
          kpiName: t.kpiName || k.kpiId,
          currentValue: k.currentValue,
          ragStatus: k.ragStatus || 'Green',
          unit: t.unit || '%',
          trend: k.trend || 'Stable',
          trendData: k.trendData || '[]',
          redThreshold: t.redThreshold,
          amberThreshold: t.amberThreshold
        };
      });
  }

  _generateTrendValue(kpiId, index, total) {
    // Simulate realistic trend data based on KPI type
    const base = kpiId.includes('success_rate') ? 95
      : kpiId.includes('stuck') ? 10
      : kpiId.includes('revenue') ? 500000
      : kpiId.includes('response_time') ? 2
      : 90;

    const variance = base * 0.08;
    const degradation = index < total / 3 ? 0 : (index / total) * variance * 0.5;

    return Math.round((base - degradation + (Math.random() - 0.5) * variance) * 100) / 100;
  }
};

// ============================================================
// MOCK DATA — realistic demo data for all 4 KPI domains
// ============================================================

const MOCK_DOMAIN_KPIS = {
  Integration: [
    {
      kpiId: 'integration.idoc_success_rate',
      kpiName: 'IDoc Success Rate',
      currentValue: 87.3,
      ragStatus: 'Red',
      unit: '%',
      trend: 'Degrading',
      trendData: JSON.stringify([95, 94, 92, 90, 89, 88, 87]),
      redThreshold: 90,
      amberThreshold: 95
    },
    {
      kpiId: 'integration.failed_message_count',
      kpiName: 'Failed Message Count',
      currentValue: 67,
      ragStatus: 'Red',
      unit: 'count',
      trend: 'Degrading',
      trendData: JSON.stringify([12, 15, 23, 34, 45, 56, 67]),
      redThreshold: 50,
      amberThreshold: 20
    },
    {
      kpiId: 'integration.interface_uptime',
      kpiName: 'Interface Uptime',
      currentValue: 99.2,
      ragStatus: 'Amber',
      unit: '%',
      trend: 'Stable',
      trendData: JSON.stringify([99.8, 99.7, 99.5, 99.3, 99.2, 99.2, 99.2]),
      redThreshold: 99,
      amberThreshold: 99.5
    },
    {
      kpiId: 'integration.middleware_queue_depth',
      kpiName: 'Middleware Queue Depth',
      currentValue: 234,
      ragStatus: 'Green',
      unit: 'count',
      trend: 'Stable',
      trendData: JSON.stringify([200, 210, 220, 230, 234, 228, 234]),
      redThreshold: 1000,
      amberThreshold: 500
    },
    {
      kpiId: 'integration.api_response_time_p95',
      kpiName: 'API Response Time (p95)',
      currentValue: 1.8,
      ragStatus: 'Green',
      unit: 'seconds',
      trend: 'Improving',
      trendData: JSON.stringify([2.5, 2.3, 2.1, 2.0, 1.9, 1.8, 1.8]),
      redThreshold: 5,
      amberThreshold: 2
    }
  ],

  BatchProcessing: [
    {
      kpiId: 'batch.job_success_rate',
      kpiName: 'Job Success Rate',
      currentValue: 93.5,
      ragStatus: 'Red',
      unit: '%',
      trend: 'Degrading',
      trendData: JSON.stringify([98, 97, 96, 95, 94, 94, 93.5]),
      redThreshold: 95,
      amberThreshold: 98
    },
    {
      kpiId: 'batch.critical_job_sla',
      kpiName: 'Critical Job SLA Breach',
      currentValue: 2,
      ragStatus: 'Amber',
      unit: 'count',
      trend: 'Stable',
      trendData: JSON.stringify([0, 0, 1, 1, 2, 2, 2]),
      redThreshold: 1,
      amberThreshold: 0
    },
    {
      kpiId: 'batch.failed_jobs',
      kpiName: 'Failed/Cancelled Jobs',
      currentValue: 4,
      ragStatus: 'Green',
      unit: 'count/day',
      trend: 'Stable',
      trendData: JSON.stringify([3, 4, 3, 5, 4, 3, 4]),
      redThreshold: 10,
      amberThreshold: 5
    },
    {
      kpiId: 'batch.runtime_deviation',
      kpiName: 'Job Runtime Deviation',
      currentValue: 115,
      ragStatus: 'Green',
      unit: '%',
      trend: 'Stable',
      trendData: JSON.stringify([110, 112, 108, 115, 113, 115, 115]),
      redThreshold: 200,
      amberThreshold: 150
    }
  ],

  SystemHealth: [
    {
      kpiId: 'system.abap_dump_count',
      kpiName: 'ABAP Dump Count',
      currentValue: 35,
      ragStatus: 'Green',
      unit: 'count/day',
      trend: 'Stable',
      trendData: JSON.stringify([30, 32, 28, 35, 33, 34, 35]),
      redThreshold: 100,
      amberThreshold: 50
    },
    {
      kpiId: 'system.availability',
      kpiName: 'System Availability',
      currentValue: 99.7,
      ragStatus: 'Amber',
      unit: '%',
      trend: 'Stable',
      trendData: JSON.stringify([99.9, 99.9, 99.8, 99.7, 99.7, 99.7, 99.7]),
      redThreshold: 99.5,
      amberThreshold: 99.9
    },
    {
      kpiId: 'system.work_process_util',
      kpiName: 'Work Process Utilization',
      currentValue: 62,
      ragStatus: 'Green',
      unit: '%',
      trend: 'Stable',
      trendData: JSON.stringify([58, 60, 62, 61, 63, 62, 62]),
      redThreshold: 90,
      amberThreshold: 75
    },
    {
      kpiId: 'system.spool_failures',
      kpiName: 'Spool Failure Count',
      currentValue: 5,
      ragStatus: 'Green',
      unit: 'count/day',
      trend: 'Improving',
      trendData: JSON.stringify([12, 10, 8, 7, 6, 5, 5]),
      redThreshold: 20,
      amberThreshold: 10
    }
  ],

  PricingOrderFlow: [
    {
      kpiId: 'pricing.orders_stuck',
      kpiName: 'Orders Stuck (pricing error)',
      currentValue: 45,
      ragStatus: 'Red',
      unit: 'count',
      trend: 'Degrading',
      trendData: JSON.stringify([5, 8, 12, 20, 28, 38, 45]),
      redThreshold: 20,
      amberThreshold: 5
    },
    {
      kpiId: 'pricing.condition_errors',
      kpiName: 'Pricing Condition Errors',
      currentValue: 12,
      ragStatus: 'Red',
      unit: 'count',
      trend: 'Degrading',
      trendData: JSON.stringify([2, 3, 5, 7, 9, 11, 12]),
      redThreshold: 10,
      amberThreshold: 3
    },
    {
      kpiId: 'pricing.blocked_revenue',
      kpiName: 'Blocked Revenue',
      currentValue: 2300000,
      ragStatus: 'Amber',
      unit: 'EUR',
      trend: 'Degrading',
      trendData: JSON.stringify([100000, 250000, 500000, 900000, 1400000, 1900000, 2300000]),
      redThreshold: 500000,
      amberThreshold: 100000
    },
    {
      kpiId: 'pricing.quote_conversion_drop',
      kpiName: 'Quote-to-Order Conversion Drop',
      currentValue: 8.5,
      ragStatus: 'Amber',
      unit: '%',
      trend: 'Degrading',
      trendData: JSON.stringify([2, 3, 4, 5, 6, 7, 8.5]),
      redThreshold: 15,
      amberThreshold: 5
    },
    {
      kpiId: 'pricing.customer_complaints',
      kpiName: 'Customer Pricing Complaints',
      currentValue: 3,
      ragStatus: 'Green',
      unit: 'count/week',
      trend: 'Stable',
      trendData: JSON.stringify([2, 3, 2, 3, 3, 3, 3]),
      redThreshold: 5,
      amberThreshold: 2
    }
  ]
};
