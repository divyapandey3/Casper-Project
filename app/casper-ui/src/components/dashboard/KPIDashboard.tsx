import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Cpu, Box, DollarSign, RefreshCw, Clock, Radio, Zap, Plug } from 'lucide-react';
import { KPICard } from './KPICard';
import type { KPIValue, KPIDomain, DomainSummary } from '../../types';

// Mock data for demo — replaced by real API calls in production
const MOCK_KPIS: Record<KPIDomain, KPIValue[]> = {
  Integration: [
    { kpiId: 'integration.idoc_success_rate', kpiName: 'IDoc Success Rate', systemId: 'PRD-100', currentValue: 87, previousValue: 98, ragStatus: 'Red', trend: 'Degrading', trendData: [98, 97, 96, 95, 93, 90, 88, 87], unit: '%', redThreshold: 90, amberThreshold: 95, domain: 'Integration', description: 'Percentage of IDocs processed successfully' },
    { kpiId: 'integration.failed_messages', kpiName: 'Failed Message Count', systemId: 'PRD-100', currentValue: 52, previousValue: 8, ragStatus: 'Red', trend: 'Degrading', trendData: [5, 8, 12, 18, 30, 42, 48, 52], unit: 'count/hr', redThreshold: 50, amberThreshold: 20, domain: 'Integration' },
    { kpiId: 'integration.api_response_time', kpiName: 'API Response Time (p95)', systemId: 'PRD-100', currentValue: 1.8, previousValue: 1.2, ragStatus: 'Green', trend: 'Stable', trendData: [1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.8], unit: 's', redThreshold: 5, amberThreshold: 2, domain: 'Integration' }
  ],
  BatchProcessing: [
    { kpiId: 'batch.job_success_rate', kpiName: 'Job Success Rate', systemId: 'PRD-100', currentValue: 96, previousValue: 99, ragStatus: 'Amber', trend: 'Degrading', trendData: [99, 99, 98, 98, 97, 97, 96, 96], unit: '%', redThreshold: 95, amberThreshold: 98, domain: 'BatchProcessing' },
    { kpiId: 'batch.failed_jobs', kpiName: 'Failed/Cancelled Jobs', systemId: 'PRD-100', currentValue: 3, previousValue: 1, ragStatus: 'Green', trend: 'Stable', trendData: [1, 0, 2, 1, 1, 2, 3, 3], unit: 'count/day', redThreshold: 10, amberThreshold: 5, domain: 'BatchProcessing' }
  ],
  SystemHealth: [
    { kpiId: 'system.availability', kpiName: 'System Availability', systemId: 'PRD-100', currentValue: 99.8, previousValue: 99.9, ragStatus: 'Green', trend: 'Stable', trendData: [99.9, 99.9, 99.8, 99.9, 99.8, 99.9, 99.8, 99.8], unit: '%', redThreshold: 99.5, amberThreshold: 99.9, domain: 'SystemHealth' },
    { kpiId: 'system.abap_dumps', kpiName: 'ABAP Dump Count', systemId: 'PRD-100', currentValue: 12, previousValue: 8, ragStatus: 'Green', trend: 'Stable', trendData: [5, 8, 10, 12, 8, 6, 10, 12], unit: 'count/day', redThreshold: 100, amberThreshold: 50, domain: 'SystemHealth' }
  ],
  PricingOrderFlow: [
    { kpiId: 'pricing.orders_stuck', kpiName: 'Orders Stuck (Pricing Error)', systemId: 'PRD-100', currentValue: 45, previousValue: 2, ragStatus: 'Red', trend: 'Degrading', trendData: [2, 2, 5, 12, 25, 35, 42, 45], unit: 'count', redThreshold: 20, amberThreshold: 5, domain: 'PricingOrderFlow', description: 'Sales orders blocked due to pricing condition errors' },
    { kpiId: 'pricing.blocked_revenue', kpiName: 'Blocked Revenue', systemId: 'PRD-100', currentValue: 2300000, previousValue: 50000, ragStatus: 'Red', trend: 'Degrading', trendData: [50000, 80000, 200000, 600000, 1200000, 1800000, 2100000, 2300000], unit: 'EUR', redThreshold: 500000, amberThreshold: 100000, domain: 'PricingOrderFlow' },
    { kpiId: 'pricing.condition_errors', kpiName: 'Pricing Condition Errors', systemId: 'PRD-100', currentValue: 8, previousValue: 0, ragStatus: 'Amber', trend: 'Degrading', trendData: [0, 0, 1, 2, 4, 5, 7, 8], unit: 'count', redThreshold: 10, amberThreshold: 3, domain: 'PricingOrderFlow' }
  ]
};

const DOMAIN_CONFIG: Record<KPIDomain, { label: string; icon: typeof Activity; gradient: string; accentColor: string }> = {
  Integration:     { label: 'Integration',          icon: Activity,    gradient: 'from-[#0076A8] to-[#005C84]',  accentColor: '#0076A8' },
  BatchProcessing: { label: 'Batch Processing',     icon: Cpu,         gradient: 'from-[#62B5E5] to-[#0076A8]',  accentColor: '#62B5E5' },
  SystemHealth:    { label: 'System Health',         icon: Box,         gradient: 'from-[#009A44] to-[#007A35]',  accentColor: '#009A44' },
  PricingOrderFlow:{ label: 'Pricing / Order Flow',  icon: DollarSign,  gradient: 'from-[#86BC25] to-[#6B9E1E]',  accentColor: '#86BC25' }
};

export function KPIDashboard() {
  const navigate = useNavigate();
  const [kpis, setKpis] = useState(MOCK_KPIS);
  const [refreshing, setRefreshing] = useState(false);
  const [sapConnected, setSapConnected] = useState(false);
  const [sapInfo, setSapInfo] = useState<{ system?: string; idocs?: number; successRate?: number }>({});

  // Fetch real SAP data on mount
  useEffect(() => {
    async function fetchSAPData() {
      try {
        // Test SAP connection
        const connRes = await fetch('/api/idoc/testConnection');
        const connData = await connRes.json();
        const conn = JSON.parse(connData.value || '{}');
        if (conn.connected) {
          setSapConnected(true);

          // Get real IDoc overview
          const overviewRes = await fetch('/api/idoc/getOverview(daysBack=365)');
          const overviewData = await overviewRes.json();
          const overview = JSON.parse(overviewData.value || '{}');

          setSapInfo({
            system: 'S4PCLNT200',
            idocs: overview.totalIdocsInSystem || overview.totalIdocs,
            successRate: overview.successRate,
          });

          // Update Integration KPIs with REAL data
          if (overview.dataSource === 'live') {
            setKpis(prev => ({
              ...prev,
              Integration: prev.Integration.map(k => {
                if (k.kpiId === 'integration.idoc_success_rate') {
                  return {
                    ...k,
                    currentValue: overview.successRate,
                    ragStatus: overview.successRate < 90 ? 'Red' as const : overview.successRate < 95 ? 'Amber' as const : 'Green' as const,
                    trend: overview.successRate >= 95 ? 'Improving' as const : 'Stable' as const,
                    description: `LIVE from SAP S4PCLNT200 — ${overview.totalIdocs} IDocs in period`,
                  };
                }
                if (k.kpiId === 'integration.failed_messages') {
                  return {
                    ...k,
                    currentValue: overview.failedIdocs,
                    ragStatus: overview.failedIdocs > 50 ? 'Red' as const : overview.failedIdocs > 20 ? 'Amber' as const : 'Green' as const,
                    trend: overview.failedIdocs === 0 ? 'Improving' as const : 'Stable' as const,
                    description: `LIVE from SAP — ${overview.failedIdocs} failed IDocs`,
                  };
                }
                return k;
              }),
            }));
          }
        }
      } catch (e) {
        console.log('SAP connection check failed (using mock data):', e);
      }
    }
    fetchSAPData();
  }, []);

  function getDomainSummary(domain: KPIDomain): DomainSummary {
    const domainKPIs = kpis[domain] || [];
    return {
      red: domainKPIs.filter(k => k.ragStatus === 'Red').length,
      amber: domainKPIs.filter(k => k.ragStatus === 'Amber').length,
      green: domainKPIs.filter(k => k.ragStatus === 'Green').length,
      total: domainKPIs.length
    };
  }

  function handleKPIDrillDown(kpi: KPIValue) {
    navigate(`/kpi/${kpi.kpiId}/drilldown?system=${kpi.systemId}`);
  }

  async function handleRefresh() {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 1500);
  }

  return (
    <div className="p-8 space-y-6">
      {/* Header — Deloitte branded */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#000000]">KPI Dashboard</h1>
          <p className="text-sm text-[#75787B] mt-1">
            Real-time application health monitoring — click any Red/Amber KPI to investigate
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-gray-400">
            <Clock className="h-3.5 w-3.5" />
            Last refresh: {new Date().toLocaleTimeString()}
          </div>
          <button
            onClick={() => navigate('/mcp-explorer')}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#86BC25] to-[#6B9E1E] text-white rounded-lg hover:shadow-lg transition-all text-sm font-medium"
          >
            <Plug className="h-4 w-4" />
            MCP Agent Explorer
          </button>
          <button
            onClick={() => navigate('/demo/bottom-up')}
            className="flex items-center gap-2 px-4 py-2 bg-[#0076A8] text-white rounded-lg hover:bg-[#005C84] transition-colors text-sm font-medium"
          >
            <Radio className="h-4 w-4" />
            Bottom-Up Demo
          </button>
          <button
            onClick={handleRefresh}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* SAP Live Connection Banner */}
      {sapConnected && (
        <div className="flex items-center gap-3 bg-gradient-to-r from-emerald-50 to-green-50 border border-emerald-200 rounded-xl px-5 py-2.5">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <Zap className="h-4 w-4 text-emerald-600" />
            <span className="text-sm font-bold text-emerald-800">SAP S/4HANA Connected</span>
          </div>
          <div className="h-4 w-px bg-emerald-200" />
          <span className="text-xs text-emerald-700">
            {sapInfo.system} &bull; {sapInfo.idocs} IDocs &bull; {sapInfo.successRate}% Success Rate
          </span>
          <div className="ml-auto text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-medium">
            LIVE DATA
          </div>
        </div>
      )}

      {/* Summary Bar */}
      <div className="flex items-center gap-6 bg-white rounded-xl border border-gray-200 px-6 py-3">
        <div className="text-sm font-semibold text-[#000000]">System: {sapConnected ? 'S4P (Live)' : 'PRD-100'}</div>
        <div className="h-4 w-px bg-gray-200" />
        {(['Integration', 'BatchProcessing', 'SystemHealth', 'PricingOrderFlow'] as KPIDomain[]).map(d => {
          const s = getDomainSummary(d);
          return (
            <div key={d} className="flex items-center gap-2 text-xs">
              <span className="text-gray-500">{DOMAIN_CONFIG[d].label}:</span>
              {s.red > 0 && <span className="font-bold text-red-600">{s.red}R</span>}
              {s.amber > 0 && <span className="font-bold text-amber-600">{s.amber}A</span>}
              <span className="font-bold text-emerald-600">{s.green}G</span>
            </div>
          );
        })}
      </div>

      {/* Domain Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {(Object.keys(DOMAIN_CONFIG) as KPIDomain[]).map(domain => {
          const config = DOMAIN_CONFIG[domain];
          const summary = getDomainSummary(domain);
          const domainKPIs = kpis[domain] || [];
          const Icon = config.icon;
          const worstStatus = summary.red > 0 ? 'Red' : summary.amber > 0 ? 'Amber' : 'Green';

          return (
            <div
              key={domain}
              className={`rounded-xl border-2 overflow-hidden transition-all duration-300 ${
                worstStatus === 'Red' ? 'border-red-300 shadow-red-100 shadow-lg' :
                worstStatus === 'Amber' ? 'border-amber-300 shadow-amber-100 shadow-lg' :
                'border-gray-200 shadow-sm'
              }`}
            >
              {/* Domain Header */}
              <div className={`bg-gradient-to-r ${config.gradient} px-4 py-3 flex items-center justify-between`}>
                <div className="flex items-center gap-2 text-white">
                  <Icon className="h-5 w-5" />
                  <span className="font-semibold text-sm">{config.label}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {summary.red > 0 && (
                    <span className="bg-red-100 text-red-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {summary.red} Red
                    </span>
                  )}
                  {summary.amber > 0 && (
                    <span className="bg-amber-100 text-amber-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {summary.amber} Amber
                    </span>
                  )}
                  {summary.green > 0 && (
                    <span className="bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      {summary.green} Green
                    </span>
                  )}
                </div>
              </div>

              {/* KPI List */}
              <div className="bg-white divide-y divide-gray-100">
                {domainKPIs.map(kpi => (
                  <KPICard
                    key={kpi.kpiId}
                    kpi={kpi}
                    onDrillDown={() => handleKPIDrillDown(kpi)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
