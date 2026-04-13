import { useState, useEffect, useRef } from 'react';
import {
  Radio,
  Filter,
  Plug,
  DollarSign,
  BarChart3,
  Server,
  Cog,
  Cloud,
  Sparkles,
  Brain,
  Bot,
  Headphones,
  Layout,
  Activity,
  Bell,
  Eye,
  Search,
  Zap,
  Globe,
  Settings,
  ChevronRight,
  ToggleLeft,
  ToggleRight,
  Timer,
  TrendingUp,
  Cpu,
  type LucideIcon,
} from 'lucide-react';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface DeloitteAgent {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  model: 'claude-sonnet' | 'claude-haiku' | 'gpt-4o';
  phase: 'Phase 1 MVP' | 'Phase 1' | 'Phase 2';
  successRate: number;
  avgResponseTime: string;
  totalInvocations: number;
}

interface EcosystemAgent {
  name: string;
  provider: string;
  description: string;
  icon: LucideIcon;
  status: 'Connected' | 'Available' | 'Coming Soon';
}

interface RunningAgent {
  name: string;
  icon: LucideIcon;
  task: string;
  startOffset: number; // seconds already elapsed at mount
  model: string;
  progress: number;
}

/* ------------------------------------------------------------------ */
/*  Data                                                               */
/* ------------------------------------------------------------------ */

const DELOITTE_AGENTS: DeloitteAgent[] = [
  { id: 'monitoring-agent', name: 'Monitoring Agent', description: 'Continuous polling of SAP systems for anomalies and KPI calculation', icon: Radio, model: 'claude-haiku', phase: 'Phase 2', successRate: 99.2, avgResponseTime: '4.2s', totalInvocations: 12450 },
  { id: 'triage-agent', name: 'Triage Agent', description: 'Classifies, prioritizes, and routes incidents using vector search', icon: Filter, model: 'claude-haiku', phase: 'Phase 1', successRate: 97.8, avgResponseTime: '1.8s', totalInvocations: 8230 },
  { id: 'integration-agent', name: 'Integration Agent', description: 'IDoc failures, middleware errors, API issue diagnosis', icon: Plug, model: 'claude-sonnet', phase: 'Phase 1 MVP', successRate: 95.4, avgResponseTime: '6.5s', totalInvocations: 5120 },
  { id: 'pricing-agent', name: 'Pricing Error Agent', description: 'Pricing condition analysis, stuck orders, revenue impact', icon: DollarSign, model: 'claude-sonnet', phase: 'Phase 1', successRate: 94.1, avgResponseTime: '7.2s', totalInvocations: 3890 },
  { id: 'kpi-analyst-agent', name: 'KPI Analyst Agent', description: 'Maps incidents to KPIs, calculates business impact', icon: BarChart3, model: 'claude-haiku', phase: 'Phase 1', successRate: 98.5, avgResponseTime: '3.1s', totalInvocations: 7650 },
  { id: 'basis-agent', name: 'SAP Basis Agent', description: 'SM21 logs, ST22 dumps, system health diagnostics', icon: Server, model: 'claude-sonnet', phase: 'Phase 2', successRate: 93.7, avgResponseTime: '5.8s', totalInvocations: 2340 },
  { id: 'functional-agent', name: 'SAP Functional Agent', description: 'ABAP analysis, workflow diagnostics, transport management', icon: Cog, model: 'gpt-4o', phase: 'Phase 2', successRate: 91.2, avgResponseTime: '8.1s', totalInvocations: 1560 },
  { id: 'saas-agent', name: 'SaaS/COTS Agent', description: 'Generic REST/GraphQL connector for non-SAP applications', icon: Cloud, model: 'claude-haiku', phase: 'Phase 2', successRate: 96.3, avgResponseTime: '2.4s', totalInvocations: 890 },
];

const ECOSYSTEM_AGENTS: EcosystemAgent[] = [
  { name: 'SAP Joule', provider: 'SAP', description: 'AI copilot with native S/4HANA, SuccessFactors, and BTP integration', icon: Sparkles, status: 'Available' },
  { name: 'SAP AI Core Agents', provider: 'SAP', description: 'Pre-built AI agents for procurement, finance, and supply chain', icon: Brain, status: 'Available' },
  { name: 'Microsoft Copilot', provider: 'Microsoft', description: 'Enterprise AI assistant with Teams, M365, and Azure integration', icon: Bot, status: 'Connected' },
  { name: 'ServiceNow Virtual Agent', provider: 'ServiceNow', description: 'ITSM automation, predictive intelligence, and workflow orchestration', icon: Headphones, status: 'Connected' },
  { name: 'Atlassian Intelligence', provider: 'Atlassian', description: 'Jira and Confluence AI for project tracking and knowledge management', icon: Layout, status: 'Available' },
  { name: 'Datadog AI', provider: 'Datadog', description: 'AI-powered anomaly detection, root cause analysis, and auto-remediation', icon: Activity, status: 'Connected' },
  { name: 'PagerDuty AIOps', provider: 'PagerDuty', description: 'Intelligent alert grouping, noise reduction, and incident response automation', icon: Bell, status: 'Available' },
  { name: 'Dynatrace Davis AI', provider: 'Dynatrace', description: 'Causal AI for automatic root cause detection across full stack', icon: Eye, status: 'Coming Soon' },
  { name: 'Splunk ITSI', provider: 'Splunk', description: 'IT Service Intelligence with predictive analytics and ML-driven insights', icon: Search, status: 'Available' },
];

const RUNNING_AGENTS: RunningAgent[] = [
  { name: 'Monitoring Agent', icon: Radio, task: 'Polling Cloud ALM for PRD-100', startOffset: 2.3, model: 'claude-haiku', progress: 45 },
  { name: 'Integration Agent', icon: Plug, task: 'Analyzing IDoc failure pattern for VENDOR_XYZ', startOffset: 5.8, model: 'claude-sonnet', progress: 72 },
  { name: 'Triage Agent', icon: Filter, task: 'Classifying incident CASPER-INC-2026-003', startOffset: 1.2, model: 'claude-haiku', progress: 28 },
  { name: 'KPI Analyst Agent', icon: BarChart3, task: 'Calculating revenue impact for pricing breach', startOffset: 3.1, model: 'claude-haiku', progress: 58 },
];

const POPULARITY_DATA = [
  { name: 'Monitoring Agent', invocations: 12450 },
  { name: 'Triage Agent', invocations: 8230 },
  { name: 'KPI Analyst Agent', invocations: 7650 },
  { name: 'Integration Agent', invocations: 5120 },
  { name: 'Pricing Error Agent', invocations: 3890 },
  { name: 'SAP Basis Agent', invocations: 2340 },
  { name: 'SAP Functional Agent', invocations: 1560 },
  { name: 'SaaS/COTS Agent', invocations: 890 },
];

const MAX_INVOCATIONS = 12450;

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

function modelBadge(model: string) {
  const styles: Record<string, string> = {
    'claude-sonnet': 'bg-purple-100 text-purple-800 border border-purple-200',
    'claude-haiku': 'bg-sky-100 text-sky-800 border border-sky-200',
    'gpt-4o': 'bg-emerald-100 text-emerald-800 border border-emerald-200',
  };
  return (
    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${styles[model] ?? 'bg-gray-100 text-gray-700'}`}>
      {model}
    </span>
  );
}

function phaseBadge(phase: string) {
  if (phase === 'Phase 1 MVP')
    return <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">Phase 1 MVP</span>;
  if (phase === 'Phase 1')
    return <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#86BC25]/15 text-[#5a8019] border border-[#86BC25]/30">Phase 1</span>;
  return <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#0076A8]/10 text-[#0076A8] border border-[#0076A8]/25">Phase 2</span>;
}

function statusBadge(status: 'Connected' | 'Available' | 'Coming Soon') {
  if (status === 'Connected')
    return <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-800 border border-green-200">Connected</span>;
  if (status === 'Available')
    return <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#0076A8]/10 text-[#0076A8] border border-[#0076A8]/25">Available</span>;
  return <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 border border-gray-200">Coming Soon</span>;
}

function actionButton(status: 'Connected' | 'Available' | 'Coming Soon') {
  if (status === 'Connected')
    return <button className="text-xs font-semibold px-3 py-1.5 rounded-md bg-[#86BC25]/10 text-[#5a8019] hover:bg-[#86BC25]/20 transition-colors border border-[#86BC25]/25">Manage</button>;
  if (status === 'Available')
    return <button className="text-xs font-semibold px-3 py-1.5 rounded-md bg-[#0076A8]/10 text-[#0076A8] hover:bg-[#0076A8]/20 transition-colors border border-[#0076A8]/25">Connect</button>;
  return <button className="text-xs font-semibold px-3 py-1.5 rounded-md bg-gray-100 text-gray-500 hover:bg-gray-200 transition-colors border border-gray-200">Notify Me</button>;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function AgentMonitor() {
  // Agent toggle states
  const [enabledAgents, setEnabledAgents] = useState<Record<string, boolean>>(
    () => Object.fromEntries(DELOITTE_AGENTS.map((a) => [a.id, true]))
  );

  // Running timers
  const [elapsed, setElapsed] = useState<number[]>(RUNNING_AGENTS.map((a) => a.startOffset));
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setElapsed((prev) => prev.map((t) => +(t + 0.1).toFixed(1)));
    }, 100);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const toggleAgent = (id: string) => {
    setEnabledAgents((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-[#1D1D1B]">
      {/* ============================================================ */}
      {/*  Page Header                                                  */}
      {/* ============================================================ */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-6 py-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#86BC25] to-[#6B9E1E] flex items-center justify-center">
                <Cpu className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[#1D1D1B]">Agent Hub</h1>
            </div>
            <p className="text-sm text-[#75787B] mt-1 ml-12">Manage, monitor, and connect your agent ecosystem</p>
          </div>

          {/* Summary stats */}
          <div className="flex items-center gap-6 ml-12 lg:ml-0">
            <div className="text-center">
              <p className="text-xs text-[#75787B] uppercase tracking-wide font-medium">Total Agents</p>
              <p className="text-lg font-bold text-[#1D1D1B]">
                8 <span className="text-xs font-normal text-[#75787B]">custom</span>{' '}
                + 9 <span className="text-xs font-normal text-[#75787B]">ecosystem</span>
              </p>
            </div>
            <div className="w-px h-10 bg-gray-200" />
            <div className="text-center">
              <p className="text-xs text-[#75787B] uppercase tracking-wide font-medium">Active Now</p>
              <p className="text-lg font-bold text-[#86BC25]">4</p>
            </div>
            <div className="w-px h-10 bg-gray-200" />
            <div className="text-center">
              <p className="text-xs text-[#75787B] uppercase tracking-wide font-medium">Success Rate</p>
              <p className="text-lg font-bold text-[#1D1D1B]">95.8%</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-6 py-8 space-y-12">
        {/* ============================================================ */}
        {/*  Section 1: Deloitte Agents                                  */}
        {/* ============================================================ */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-1 h-7 rounded-full bg-[#86BC25]" />
            <h2 className="text-sm font-bold uppercase tracking-widest text-[#1D1D1B]">Deloitte Agents</h2>
            <span className="text-[11px] text-[#75787B] font-medium ml-1">Custom-built for Project Casper</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {DELOITTE_AGENTS.map((agent) => {
              const Icon = agent.icon;
              const enabled = enabledAgents[agent.id];
              return (
                <div
                  key={agent.id}
                  className={`bg-white rounded-xl border transition-all duration-200 ${
                    enabled
                      ? 'border-gray-200 shadow-sm hover:shadow-md'
                      : 'border-gray-100 opacity-60'
                  }`}
                >
                  {/* Card header */}
                  <div className="flex items-start justify-between px-5 pt-5 pb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-[#86BC25]/10 flex items-center justify-center flex-shrink-0">
                        <Icon className="w-5 h-5 text-[#86BC25]" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-sm text-[#1D1D1B]">{agent.name}</h3>
                          {phaseBadge(agent.phase)}
                        </div>
                        <p className="text-[11px] text-[#75787B] font-mono mt-0.5">{agent.id}</p>
                      </div>
                    </div>

                    {/* Toggle */}
                    <button
                      onClick={() => toggleAgent(agent.id)}
                      className="flex-shrink-0 mt-1"
                      aria-label={`Toggle ${agent.name}`}
                    >
                      {enabled ? (
                        <ToggleRight className="w-7 h-7 text-[#86BC25]" />
                      ) : (
                        <ToggleLeft className="w-7 h-7 text-gray-300" />
                      )}
                    </button>
                  </div>

                  {/* Description + Model */}
                  <div className="px-5 pb-3">
                    <p className="text-xs text-[#75787B] leading-relaxed">{agent.description}</p>
                    <div className="mt-2">{modelBadge(agent.model)}</div>
                  </div>

                  {/* Stats row */}
                  <div className="border-t border-gray-100 px-5 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="text-center">
                        <p className="text-[10px] text-[#75787B] uppercase tracking-wide">Success</p>
                        <p className={`text-sm font-bold ${agent.successRate >= 95 ? 'text-[#86BC25]' : agent.successRate >= 90 ? 'text-amber-500' : 'text-red-500'}`}>
                          {agent.successRate}%
                        </p>
                      </div>
                      <div className="w-px h-6 bg-gray-100" />
                      <div className="text-center">
                        <p className="text-[10px] text-[#75787B] uppercase tracking-wide">Avg Time</p>
                        <p className="text-sm font-bold text-[#1D1D1B]">{agent.avgResponseTime}</p>
                      </div>
                      <div className="w-px h-6 bg-gray-100" />
                      <div className="text-center">
                        <p className="text-[10px] text-[#75787B] uppercase tracking-wide">Invocations</p>
                        <p className="text-sm font-bold text-[#1D1D1B]">{formatNumber(agent.totalInvocations)}</p>
                      </div>
                    </div>

                    <button className="flex items-center gap-1 text-[11px] font-semibold text-[#0076A8] hover:text-[#005C84] transition-colors">
                      <Settings className="w-3.5 h-3.5" />
                      Configure
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ============================================================ */}
        {/*  Section 2: SAP & Partner Ecosystem                          */}
        {/* ============================================================ */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-1 h-7 rounded-full bg-[#0076A8]" />
            <h2 className="text-sm font-bold uppercase tracking-widest text-[#1D1D1B]">SAP &amp; Partner Ecosystem</h2>
            <span className="text-[11px] text-[#75787B] font-medium ml-1">Available integrations</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {ECOSYSTEM_AGENTS.map((agent) => {
              const Icon = agent.icon;
              return (
                <div
                  key={agent.name}
                  className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all duration-200 p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-[#0076A8]/10 flex items-center justify-center flex-shrink-0">
                          <Icon className="w-5 h-5 text-[#0076A8]" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-sm text-[#1D1D1B]">{agent.name}</h3>
                          <p className="text-[11px] text-[#75787B]">{agent.provider}</p>
                        </div>
                      </div>
                      {statusBadge(agent.status)}
                    </div>
                    <p className="text-xs text-[#75787B] leading-relaxed mb-4">{agent.description}</p>
                  </div>
                  <div className="flex justify-end">
                    {actionButton(agent.status)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ============================================================ */}
        {/*  Section 3: Live Activity & Insights                         */}
        {/* ============================================================ */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-1 h-7 rounded-full bg-[#00A3E0]" />
            <h2 className="text-sm font-bold uppercase tracking-widest text-[#1D1D1B]">Live Activity &amp; Insights</h2>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* ---------- Currently Running ---------- */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
              <div className="px-5 pt-5 pb-3 border-b border-gray-100 flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#86BC25]" />
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#1D1D1B]">Currently Running</h3>
                <span className="relative flex h-2.5 w-2.5 ml-1">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#86BC25] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#86BC25]" />
                </span>
              </div>

              <div className="divide-y divide-gray-50">
                {RUNNING_AGENTS.map((agent, idx) => {
                  const Icon = agent.icon;
                  const secs = elapsed[idx];
                  return (
                    <div key={agent.name} className="px-5 py-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-md bg-[#86BC25]/10 flex items-center justify-center flex-shrink-0">
                            <Icon className="w-4 h-4 text-[#86BC25]" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold text-[#1D1D1B]">{agent.name}</p>
                              <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#86BC25] opacity-75" />
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#86BC25]" />
                              </span>
                            </div>
                            <p className="text-[11px] text-[#75787B] leading-snug">{agent.task}</p>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0 ml-3">
                          <div className="flex items-center gap-1 text-xs font-mono font-semibold text-[#1D1D1B]">
                            <Timer className="w-3 h-3 text-[#75787B]" />
                            {secs.toFixed(1)}s
                          </div>
                          <p className="text-[10px] text-[#75787B] mt-0.5">{agent.model}</p>
                        </div>
                      </div>
                      {/* Progress bar */}
                      <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#86BC25] to-[#00A3E0] rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(agent.progress + ((secs - agent.startOffset) * 2), 95)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ---------- Most Popular Agents (30 Days) ---------- */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
              <div className="px-5 pt-5 pb-3 border-b border-gray-100 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#0076A8]" />
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#1D1D1B]">Most Popular Agents (30 Days)</h3>
              </div>

              <div className="px-5 py-4 space-y-3">
                {POPULARITY_DATA.map((item, idx) => {
                  const pct = Math.round((item.invocations / MAX_INVOCATIONS) * 100);
                  return (
                    <div key={item.name}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-[#1D1D1B]">{item.name}</span>
                        <span className="text-xs font-semibold text-[#75787B]">{formatNumber(item.invocations)}</span>
                      </div>
                      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#86BC25] to-[#0076A8]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Summary stats */}
              <div className="border-t border-gray-100 px-5 py-4 grid grid-cols-3 gap-4">
                <div className="text-center">
                  <p className="text-[10px] text-[#75787B] uppercase tracking-wide font-medium">Total Invocations (30d)</p>
                  <p className="text-base font-bold text-[#1D1D1B] mt-0.5">42,130</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-[#75787B] uppercase tracking-wide font-medium">Avg Success Rate</p>
                  <p className="text-base font-bold text-[#86BC25] mt-0.5">95.8%</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-[#75787B] uppercase tracking-wide font-medium">Total Tokens Consumed</p>
                  <p className="text-base font-bold text-[#1D1D1B] mt-0.5">2.4M</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
