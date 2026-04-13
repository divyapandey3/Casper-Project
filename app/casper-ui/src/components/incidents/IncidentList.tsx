import { useState, useMemo, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Filter,
  ChevronUp,
  ChevronDown,
  Activity,
  Clock,
  Bot,
  Flame,
  Zap,
  ExternalLink,
  Server,
} from 'lucide-react';
import type { Incident, Priority, IncidentStatus, KPIDomain } from '../../types';

// ---------------------------------------------------------------------------
// Mock data — realistic SAP scenarios
// ---------------------------------------------------------------------------
const MOCK_INCIDENTS: Incident[] = [
  {
    ID: 'inc-001',
    incidentNumber: 'CASP-2026-001',
    source: 'BottomUp',
    domain: 'Integration',
    category: 'IDoc Processing',
    priority: 'P1',
    status: 'Diagnosing',
    summary: 'IDoc failure spike — 1,247 MATMAS IDocs stuck in status 51 on PI channel PROD_ERP_01',
    rootCause: 'RFC destination SM59 connection pool exhausted',
    snowIncidentNumber: 'INC0041892',
    snowSyncStatus: 'Synced',
    createdAt: '2026-04-11T08:12:00Z',
    systemId: 'ERP-PROD-01',
  },
  {
    ID: 'inc-002',
    incidentNumber: 'CASP-2026-002',
    source: 'TopDown',
    domain: 'PricingOrderFlow',
    category: 'Pricing Conditions',
    priority: 'P1',
    status: 'AwaitingAction',
    summary: 'Pricing condition type ZPR1 expired across 3 sales orgs — orders failing VK11 validation',
    businessImpact: '~$2.4M daily revenue at risk',
    snowIncidentNumber: 'INC0041903',
    snowSyncStatus: 'Synced',
    createdAt: '2026-04-11T07:45:00Z',
    systemId: 'S4H-PROD',
  },
  {
    ID: 'inc-003',
    incidentNumber: 'CASP-2026-003',
    source: 'BottomUp',
    domain: 'BatchProcessing',
    category: 'Job Scheduling',
    priority: 'P2',
    status: 'Triaged',
    summary: 'Batch job RMMRP_MRP_RUN SLA breach — MRP run exceeded 4hr window by 47 min',
    snowIncidentNumber: 'INC0041910',
    snowSyncStatus: 'Pending',
    createdAt: '2026-04-11T06:30:00Z',
    systemId: 'ERP-PROD-01',
  },
  {
    ID: 'inc-004',
    incidentNumber: 'CASP-2026-004',
    source: 'SREWebhook',
    domain: 'SystemHealth',
    category: 'Infrastructure',
    priority: 'P2',
    status: 'Diagnosing',
    summary: 'Datadog alert — CPU utilisation sustained above 92% on app server sapapp-prod-03',
    sreSource: 'datadog',
    createdAt: '2026-04-11T09:01:00Z',
    systemId: 'sapapp-prod-03',
  },
  {
    ID: 'inc-005',
    incidentNumber: 'CASP-2026-005',
    source: 'SREWebhook',
    domain: 'SystemHealth',
    category: 'Security',
    priority: 'P3',
    status: 'Triaged',
    summary: 'Splunk anomaly — 38 failed login attempts for SAP* user across 4 clients in 15 min',
    sreSource: 'splunk',
    snowIncidentNumber: 'INC0041925',
    snowSyncStatus: 'Synced',
    createdAt: '2026-04-11T08:50:00Z',
    systemId: 'ERP-PROD-01',
  },
  {
    ID: 'inc-006',
    incidentNumber: 'CASP-2026-006',
    source: 'BottomUp',
    domain: 'SystemHealth',
    category: 'ABAP Runtime',
    priority: 'P3',
    status: 'Resolved',
    summary: 'ABAP dump spike — 124 DBSQL_SQL_ERROR short dumps in transaction VA01 over last hour',
    rootCause: 'Missing DB index on VBAK for custom Z-field ZZREGION',
    resolvedBy: 'casper-agent',
    resolvedAt: '2026-04-11T07:58:00Z',
    createdAt: '2026-04-11T06:15:00Z',
    systemId: 'ERP-PROD-01',
  },
  {
    ID: 'inc-007',
    incidentNumber: 'CASP-2026-007',
    source: 'BottomUp',
    domain: 'Integration',
    category: 'Middleware',
    priority: 'P2',
    status: 'Escalated',
    summary: 'Middleware queue buildup — 8,400+ messages in XI adapter SOAP_ORDERS queue, growing at 200/min',
    snowIncidentNumber: 'INC0041930',
    snowSyncStatus: 'Synced',
    createdAt: '2026-04-11T09:20:00Z',
    systemId: 'PI-PROD-01',
  },
  {
    ID: 'inc-008',
    incidentNumber: 'CASP-2026-008',
    source: 'TopDown',
    domain: 'PricingOrderFlow',
    category: 'Order Analytics',
    priority: 'P3',
    status: 'Triaged',
    summary: 'Quote-to-order conversion dropped 18% WoW — VA21 incomplete orders up across AMER region',
    createdAt: '2026-04-11T05:00:00Z',
    systemId: 'S4H-PROD',
  },
  {
    ID: 'inc-009',
    incidentNumber: 'CASP-2026-009',
    source: 'Manual',
    domain: 'BatchProcessing',
    category: 'Data Load',
    priority: 'P4',
    status: 'Resolved',
    summary: 'LSMW data load for vendor master records completed with 12 warning entries — manual review done',
    resolvedBy: 'j.smith@deloitte.com',
    resolvedAt: '2026-04-11T04:30:00Z',
    createdAt: '2026-04-11T02:00:00Z',
    systemId: 'ERP-PROD-01',
  },
  {
    ID: 'inc-010',
    incidentNumber: 'CASP-2026-010',
    source: 'BottomUp',
    domain: 'Integration',
    category: 'RFC Connectivity',
    priority: 'P2',
    status: 'Accepted',
    summary: 'RFC destination SM59 connection to BW system timing out — delta load to HANA failing',
    snowIncidentNumber: 'INC0041945',
    snowSyncStatus: 'Synced',
    createdAt: '2026-04-11T08:00:00Z',
    systemId: 'BW-PROD-01',
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const PRIORITY_CONFIG: Record<Priority, { bg: string; text: string; ring: string }> = {
  P1: { bg: 'bg-red-100', text: 'text-red-700', ring: 'ring-red-300' },
  P2: { bg: 'bg-orange-100', text: 'text-orange-700', ring: 'ring-orange-300' },
  P3: { bg: 'bg-yellow-100', text: 'text-yellow-700', ring: 'ring-yellow-300' },
  P4: { bg: 'bg-slate-100', text: 'text-slate-600', ring: 'ring-slate-300' },
};

const STATUS_CONFIG: Record<IncidentStatus, { bg: string; text: string }> = {
  New: { bg: 'bg-blue-100', text: 'text-blue-700' },
  Triaged: { bg: 'bg-indigo-100', text: 'text-indigo-700' },
  Diagnosing: { bg: 'bg-purple-100', text: 'text-purple-700' },
  AwaitingAction: { bg: 'bg-amber-100', text: 'text-amber-700' },
  Accepted: { bg: 'bg-emerald-100', text: 'text-emerald-700' },
  Denied: { bg: 'bg-red-100', text: 'text-red-600' },
  ManualHandle: { bg: 'bg-gray-100', text: 'text-gray-700' },
  Resolved: { bg: 'bg-green-100', text: 'text-green-700' },
  Escalated: { bg: 'bg-rose-100', text: 'text-rose-700' },
};

const SOURCE_LABELS: Record<Incident['source'], string> = {
  TopDown: 'Top-Down',
  BottomUp: 'Bottom-Up',
  SREWebhook: 'SRE Webhook',
  Manual: 'Manual',
};

const DOMAIN_LABELS: Record<KPIDomain | 'Other', string> = {
  Integration: 'Integration',
  BatchProcessing: 'Batch Processing',
  SystemHealth: 'System Health',
  PricingOrderFlow: 'Pricing / Order Flow',
  Other: 'Other',
};

function formatRelativeTime(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

type SortKey = 'priority' | 'incidentNumber' | 'summary' | 'domain' | 'source' | 'status' | 'createdAt';
type SortDir = 'asc' | 'desc';

const PRIORITY_ORDER: Record<Priority, number> = { P1: 0, P2: 1, P3: 2, P4: 3 };

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function IncidentList() {
  const navigate = useNavigate();

  // Data
  const [incidents, setIncidents] = useState<Incident[]>(MOCK_INCIDENTS);
  const [newIncidentId, setNewIncidentId] = useState<string | null>(null);

  // Filters
  const [priorityFilter, setPriorityFilter] = useState<Priority | ''>('');
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | ''>('');
  const [domainFilter, setDomainFilter] = useState<KPIDomain | 'Other' | ''>('');
  const [sourceFilter, setSourceFilter] = useState<Incident['source'] | ''>('');

  // Sort
  const [sortKey, setSortKey] = useState<SortKey>('createdAt');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  // Filtered + sorted
  const filtered = useMemo(() => {
    let list = [...incidents];
    if (priorityFilter) list = list.filter((i) => i.priority === priorityFilter);
    if (statusFilter) list = list.filter((i) => i.status === statusFilter);
    if (domainFilter) list = list.filter((i) => i.domain === domainFilter);
    if (sourceFilter) list = list.filter((i) => i.source === sourceFilter);

    list.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'priority':
          cmp = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
          break;
        case 'createdAt':
          cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
        default:
          cmp = String(a[sortKey]).localeCompare(String(b[sortKey]));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [incidents, priorityFilter, statusFilter, domainFilter, sourceFilter, sortKey, sortDir]);

  // Stats
  const stats = useMemo(() => {
    const open = incidents.filter((i) => i.status !== 'Resolved' && i.status !== 'Denied');
    const p1Active = incidents.filter(
      (i) => i.priority === 'P1' && i.status !== 'Resolved' && i.status !== 'Denied',
    );
    const resolved = incidents.filter((i) => i.status === 'Resolved');
    const agentResolved = resolved.filter((i) => i.resolvedBy === 'casper-agent');
    const avgResMin =
      resolved.length > 0
        ? Math.round(
            resolved.reduce((acc, i) => {
              const start = new Date(i.createdAt).getTime();
              const end = i.resolvedAt ? new Date(i.resolvedAt).getTime() : Date.now();
              return acc + (end - start) / 60000;
            }, 0) / resolved.length,
          )
        : 0;

    return {
      totalOpen: open.length,
      p1Active: p1Active.length,
      avgResMin,
      agentPct: resolved.length > 0 ? Math.round((agentResolved.length / resolved.length) * 100) : 0,
    };
  }, [incidents]);

  // Sort handler
  const handleSort = useCallback(
    (key: SortKey) => {
      if (sortKey === key) {
        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortKey(key);
        setSortDir('asc');
      }
    },
    [sortKey],
  );

  // Demo incident trigger
  const triggerDemo = useCallback(() => {
    const id = `inc-demo-${Date.now()}`;
    const demo: Incident = {
      ID: id,
      incidentNumber: `CASP-2026-${String(incidents.length + 1).padStart(3, '0')}`,
      source: 'SREWebhook',
      domain: 'SystemHealth',
      category: 'Infrastructure',
      priority: 'P1',
      status: 'New',
      summary: 'PagerDuty alert — Memory utilisation at 97% on HANA node hdb-prod-02, OOM kill imminent',
      sreSource: 'pagerduty',
      createdAt: new Date().toISOString(),
      systemId: 'hdb-prod-02',
    };
    setIncidents((prev) => [demo, ...prev]);
    setNewIncidentId(id);
  }, [incidents.length]);

  // Auto-advance demo incident status after 2s
  useEffect(() => {
    if (!newIncidentId) return;
    const timer = setTimeout(() => {
      setIncidents((prev) =>
        prev.map((i) => (i.ID === newIncidentId ? { ...i, status: 'Diagnosing' as IncidentStatus } : i)),
      );
      setNewIncidentId(null);
    }, 2000);
    return () => clearTimeout(timer);
  }, [newIncidentId]);

  // Column header helper
  const ColHeader = ({ label, field }: { label: string; field: SortKey }) => (
    <th
      className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 cursor-pointer select-none hover:text-slate-800 transition-colors"
      onClick={() => handleSort(field)}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        {sortKey === field ? (
          sortDir === 'asc' ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )
        ) : (
          <ChevronDown className="h-3.5 w-3.5 opacity-0 group-hover:opacity-30" />
        )}
      </span>
    </th>
  );

  // Select helper
  const SelectFilter = <T extends string>({
    value,
    onChange,
    options,
    placeholder,
  }: {
    value: T | '';
    onChange: (v: T | '') => void;
    options: Record<string, string>;
    placeholder: string;
  }) => (
    <select
      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm focus:border-[#86BC25] focus:ring-1 focus:ring-[#86BC25] outline-none transition"
      value={value}
      onChange={(e) => onChange(e.target.value as T | '')}
    >
      <option value="">{placeholder}</option>
      {Object.entries(options).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );

  return (
    <div className="min-h-screen bg-slate-50 p-6 lg:p-8">
      {/* -------- Header -------- */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <AlertTriangle className="h-7 w-7 text-[#86BC25]" />
          <h1 className="text-2xl font-bold uppercase tracking-wide text-black">Incidents</h1>
          <span className="rounded-full bg-slate-200 px-3 py-0.5 text-sm font-semibold text-slate-700">
            {filtered.length}
          </span>
        </div>
        <button
          onClick={triggerDemo}
          className="inline-flex items-center gap-2 rounded-lg bg-[#86BC25] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6B9E1E] active:scale-[0.98]"
        >
          <Zap className="h-4 w-4" />
          Trigger Demo Incident
        </button>
      </div>

      {/* -------- Stats Bar -------- */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={<Flame className="h-5 w-5 text-orange-500" />} label="Total Open" value={stats.totalOpen} accent="text-orange-600" />
        <StatCard icon={<AlertTriangle className="h-5 w-5 text-red-500" />} label="P1 Active" value={stats.p1Active} accent="text-red-600" />
        <StatCard icon={<Clock className="h-5 w-5 text-[#0076A8]" />} label="Avg Resolution" value={`${stats.avgResMin}m`} accent="text-[#0076A8]" />
        <StatCard icon={<Bot className="h-5 w-5 text-[#86BC25]" />} label="Agent-Resolved" value={`${stats.agentPct}%`} accent="text-[#86BC25]" />
      </div>

      {/* -------- Filter Bar -------- */}
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <Filter className="h-4 w-4 text-slate-400" />
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Filters</span>

        <SelectFilter<Priority>
          value={priorityFilter}
          onChange={setPriorityFilter}
          options={{ P1: 'P1 — Critical', P2: 'P2 — High', P3: 'P3 — Medium', P4: 'P4 — Low' }}
          placeholder="All Priorities"
        />
        <SelectFilter<IncidentStatus>
          value={statusFilter}
          onChange={setStatusFilter}
          options={{
            New: 'New',
            Triaged: 'Triaged',
            Diagnosing: 'Diagnosing',
            AwaitingAction: 'Awaiting Action',
            Accepted: 'Accepted',
            Denied: 'Denied',
            ManualHandle: 'Manual Handle',
            Resolved: 'Resolved',
            Escalated: 'Escalated',
          }}
          placeholder="All Statuses"
        />
        <SelectFilter<KPIDomain | 'Other'>
          value={domainFilter}
          onChange={setDomainFilter}
          options={{
            Integration: 'Integration',
            BatchProcessing: 'Batch Processing',
            SystemHealth: 'System Health',
            PricingOrderFlow: 'Pricing / Order Flow',
          }}
          placeholder="All Domains"
        />
        <SelectFilter<Incident['source']>
          value={sourceFilter}
          onChange={setSourceFilter}
          options={{ TopDown: 'Top-Down', BottomUp: 'Bottom-Up', SREWebhook: 'SRE Webhook', Manual: 'Manual' }}
          placeholder="All Sources"
        />

        {(priorityFilter || statusFilter || domainFilter || sourceFilter) && (
          <button
            className="ml-auto text-xs font-medium text-[#0076A8] hover:underline"
            onClick={() => {
              setPriorityFilter('');
              setStatusFilter('');
              setDomainFilter('');
              setSourceFilter('');
            }}
          >
            Clear all
          </button>
        )}
      </div>

      {/* -------- Table -------- */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100">
            <thead className="bg-slate-50">
              <tr>
                <ColHeader label="Priority" field="priority" />
                <ColHeader label="Incident #" field="incidentNumber" />
                <ColHeader label="Summary" field="summary" />
                <ColHeader label="Domain" field="domain" />
                <ColHeader label="Source" field="source" />
                <ColHeader label="Status" field="status" />
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  ServiceNow #
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  System
                </th>
                <ColHeader label="Time" field="createdAt" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filtered.map((inc) => {
                const pCfg = PRIORITY_CONFIG[inc.priority];
                const sCfg = STATUS_CONFIG[inc.status];
                const isNew = inc.ID === newIncidentId;

                return (
                  <tr
                    key={inc.ID}
                    onClick={() => navigate(`/kpi/${inc.ID}/drilldown`)}
                    className={`cursor-pointer transition-colors hover:bg-slate-50 ${
                      isNew ? 'animate-slide-in bg-green-50/60' : ''
                    }`}
                  >
                    {/* Priority */}
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${pCfg.bg} ${pCfg.text} ${pCfg.ring}`}
                      >
                        {inc.priority}
                      </span>
                    </td>

                    {/* Incident # */}
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-[#0076A8]">
                      {inc.incidentNumber}
                    </td>

                    {/* Summary */}
                    <td className="max-w-xs truncate px-4 py-3 text-sm text-slate-700" title={inc.summary}>
                      {inc.summary}
                    </td>

                    {/* Domain */}
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">
                      {DOMAIN_LABELS[inc.domain]}
                    </td>

                    {/* Source */}
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        {inc.source === 'SREWebhook' && inc.sreSource && (
                          <Activity className="h-3.5 w-3.5 text-slate-400" />
                        )}
                        {SOURCE_LABELS[inc.source]}
                        {inc.sreSource && (
                          <span className="text-xs text-slate-400">({inc.sreSource})</span>
                        )}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold ${sCfg.bg} ${sCfg.text}`}
                      >
                        {inc.status === 'AwaitingAction' ? 'Awaiting Action' : inc.status}
                      </span>
                    </td>

                    {/* ServiceNow # */}
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      {inc.snowIncidentNumber ? (
                        <span className="inline-flex items-center gap-1 text-[#0076A8]">
                          {inc.snowIncidentNumber}
                          <ExternalLink className="h-3 w-3" />
                        </span>
                      ) : (
                        <span className="text-slate-300">--</span>
                      )}
                    </td>

                    {/* System */}
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">
                      {inc.systemId ? (
                        <span className="inline-flex items-center gap-1">
                          <Server className="h-3.5 w-3.5 text-slate-400" />
                          {inc.systemId}
                        </span>
                      ) : (
                        <span className="text-slate-300">--</span>
                      )}
                    </td>

                    {/* Time */}
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {formatRelativeTime(inc.createdAt)}
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-sm text-slate-400">
                    No incidents match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline keyframes for slide-in animation */}
      <style>{`
        @keyframes slide-in {
          0% {
            opacity: 0;
            transform: translateX(-24px);
          }
          100% {
            opacity: 1;
            transform: translateX(0);
          }
        }
        .animate-slide-in {
          animation: slide-in 0.4s ease-out;
        }
      `}</style>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stat card sub-component
// ---------------------------------------------------------------------------

function StatCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  accent: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-50">{icon}</div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
        <p className={`text-2xl font-bold ${accent}`}>{value}</p>
      </div>
    </div>
  );
}
