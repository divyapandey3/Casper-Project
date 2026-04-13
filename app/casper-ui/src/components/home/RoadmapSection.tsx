import { useState, useRef } from 'react';
import {
  Calendar,
  Bot,
  Lightbulb,
  Rocket,
  Shield,
  BarChart3,
  Workflow,
  Zap,
  ChevronRight,
  Activity,
  Server,
  Layers,
} from 'lucide-react';

/* ------------------------------------------------------------------ */
/*  TYPES & DATA                                                       */
/* ------------------------------------------------------------------ */

interface Agent {
  name: string;
  status: string;
  type: 'Custom' | 'Native';
  snow: boolean;
  sap: boolean;
  oracle: boolean;
  oracleTBC?: boolean;
  week: number;
  notes?: string;
  phase: number;
}

const STATUS_COLORS: Record<string, string> = {
  Complete: '#86BC25',
  'Ready to Deploy': '#00A3E0',
  Build: '#0076A8',
  Design: '#E8A317',
  'Design Walkthrough': '#E8A317',
  'FS Creation': '#D97706',
  'SOP Creation': '#D97706',
  Ideation: '#75787B',
};

const WEEKS = [
  'Mar 8', 'Mar 15', 'Mar 22', 'Mar 29', 'Apr 5', 'Apr 12', 'Apr 19',
  'Apr 26', 'May 3', 'May 10', 'May 17', 'May 24', 'May 31', 'Jun 7',
  'Jun 14', 'Jun 21', 'Jun 28', 'Jul 5', 'Jul 12', 'Jul 19', 'Jul 26', 'Aug 2',
];

const CURRENT_WEEK = 5; // Apr 12

const PHASES = [
  { label: 'Phase 1', title: 'Foundation \u2014 ITSM & Core Agents', rows: [0, 12] },
  { label: 'Phase 2', title: 'Platform \u2014 Oracle & KPI', rows: [13, 16] },
  { label: 'Phase 3', title: 'Expansion \u2014 SAP Functional', rows: [17, 24] },
  { label: 'Phase 4', title: 'Advanced \u2014 Process Automation', rows: [25, 27] },
];

const AGENTS: Agent[] = [
  { name: 'New Incident Creation', status: 'Ready to Deploy', type: 'Custom', snow: true, sap: false, oracle: false, week: 0, phase: 1 },
  { name: 'Smart Ticket Triaging', status: 'Ready to Deploy', type: 'Custom', snow: true, sap: false, oracle: false, week: 0, phase: 1 },
  { name: 'Incident Router', status: 'Ready to Deploy', type: 'Custom', snow: true, sap: false, oracle: false, week: 0, phase: 1 },
  { name: 'Incident Classifier', status: 'Ready to Deploy', type: 'Custom', snow: true, sap: false, oracle: false, week: 0, phase: 1 },
  { name: 'Incident Analyzer', status: 'Ready to Deploy', type: 'Custom', snow: true, sap: false, oracle: false, week: 0, phase: 1 },
  { name: 'Similar Incident Summarizer', status: 'Ready to Deploy', type: 'Custom', snow: true, sap: false, oracle: false, week: 0, phase: 1 },
  { name: 'Incident Resolution Validator', status: 'Ready to Deploy', type: 'Custom', snow: true, sap: false, oracle: false, week: 0, phase: 1 },
  { name: 'Incident Resolution Note Structuring', status: 'Ready to Deploy', type: 'Custom', snow: true, sap: false, oracle: false, week: 0, phase: 1 },
  { name: 'Knowledge Article Generation', status: 'Ready to Deploy', type: 'Custom', snow: true, sap: false, oracle: false, week: 0, phase: 1 },
  { name: 'Missing Pricing in SAP', status: 'Ready to Deploy', type: 'Custom', snow: false, sap: true, oracle: false, week: 0, notes: 'Working with CAT', phase: 1 },
  { name: 'Batch Job Monitoring', status: 'Ready to Deploy', type: 'Custom', snow: false, sap: true, oracle: true, week: 0, notes: 'Working with CAT', phase: 1 },
  { name: 'RCA Identifier', status: 'Complete', type: 'Custom', snow: false, sap: true, oracle: true, week: 0, notes: 'Identifies root cause based on search', phase: 1 },
  { name: 'MAS-KB Integration', status: 'Complete', type: 'Custom', snow: false, sap: true, oracle: true, week: 0, notes: 'Integration with Knowledgebase', phase: 1 },
  { name: 'Out of the Box Agents from Oracle', status: 'Ready to Deploy', type: 'Native', snow: false, sap: false, oracle: true, week: 2, notes: '82 Agents + 79 Generative + 44 Predictive Agents', phase: 2 },
  { name: 'Custom Agents in Oracle AI Agent Studio', status: 'Ready to Deploy', type: 'Native', snow: false, sap: false, oracle: true, week: 2, notes: '19 Oracle AI Studio Agents - Dev by Deloitte', phase: 2 },
  { name: 'WalkMe Joule Action Bar', status: 'Ideation', type: 'Native', snow: false, sap: true, oracle: false, week: 7, notes: 'SAP Joule Action Bar', phase: 2 },
  { name: 'KPI Dashboard', status: 'Build', type: 'Custom', snow: false, sap: true, oracle: true, week: 8, phase: 2 },
  { name: 'KPI Evaluator', status: 'Build', type: 'Custom', snow: false, sap: true, oracle: false, oracleTBC: true, week: 10, phase: 3 },
  { name: 'SAP Middleware Error Handling', status: 'Build', type: 'Custom', snow: false, sap: true, oracle: false, week: 12, phase: 3 },
  { name: 'Expense Entry for Separated User', status: 'Build', type: 'Custom', snow: false, sap: true, oracle: false, oracleTBC: true, week: 12, notes: 'Swift', phase: 3 },
  { name: 'Data Recon Agent', status: 'Design', type: 'Custom', snow: false, sap: true, oracle: false, oracleTBC: true, week: 14, phase: 3 },
  { name: 'Customer & Supplier Onboarding', status: 'Design', type: 'Custom', snow: false, sap: true, oracle: false, oracleTBC: true, week: 16, phase: 3 },
  { name: 'Document Posting Error', status: 'FS Creation', type: 'Custom', snow: false, sap: true, oracle: false, oracleTBC: true, week: 16, phase: 3 },
  { name: 'SAP Joule Agents', status: 'Ideation', type: 'Native', snow: false, sap: true, oracle: false, week: 14, notes: '24 agents in Beta from SAP', phase: 3 },
  { name: 'PGI Reversal Assist', status: 'FS Creation', type: 'Custom', snow: false, sap: true, oracle: false, oracleTBC: true, week: 18, phase: 3 },
  { name: 'Realtime Order Status Visibility (OSV)', status: 'SOP Creation', type: 'Custom', snow: false, sap: true, oracle: true, week: 20, phase: 4 },
  { name: 'Period End Close', status: 'SOP Creation', type: 'Custom', snow: false, sap: true, oracle: false, oracleTBC: true, week: 20, phase: 4 },
  { name: 'Phantom Inventory Cleaner', status: 'Ideation', type: 'Custom', snow: false, sap: true, oracle: false, oracleTBC: true, week: 21, phase: 4 },
];

const RECOMMENDATIONS = [
  {
    icon: Server,
    title: 'Add SRE Integration Agents',
    description: 'Datadog, Splunk, PagerDuty webhook agents for cross-platform correlation.',
  },
  {
    icon: Workflow,
    title: 'Build Change Request Automation',
    description: 'Auto-create RFC/CRs in ServiceNow when agents recommend fixes.',
  },
  {
    icon: Activity,
    title: 'Add Predictive Maintenance',
    description: 'ML-based prediction of batch job failures and pricing condition expirations.',
  },
  {
    icon: Layers,
    title: 'Cross-Platform Agent Orchestration',
    description: 'A2A protocol enabling SAP agents to coordinate with Oracle and SNOW agents.',
  },
  {
    icon: Shield,
    title: 'Self-Healing Capabilities',
    description: 'Graduate from "recommend fix" to "auto-fix with approval" for low-risk operations.',
  },
  {
    icon: BarChart3,
    title: 'Agent Performance Analytics',
    description: 'Real-time dashboards tracking resolution accuracy, MTTR, and ticket deflection per agent.',
  },
];

/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */

function StatusBadge({ status }: { status: string }) {
  const color = STATUS_COLORS[status] ?? '#75787B';
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold leading-tight whitespace-nowrap"
      style={{ backgroundColor: `${color}22`, color, border: `1px solid ${color}44` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      {status}
    </span>
  );
}

function TypeBadge({ type }: { type: 'Custom' | 'Native' }) {
  if (type === 'Native') {
    return (
      <span className="inline-flex rounded-full bg-purple-600 px-2 py-0.5 text-[10px] font-semibold text-white whitespace-nowrap">
        Native
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full border border-white/30 px-2 py-0.5 text-[10px] font-semibold text-white/60 whitespace-nowrap">
      Custom
    </span>
  );
}

function TechDots({ sap, oracle, oracleTBC, snow }: { sap: boolean; oracle: boolean; oracleTBC?: boolean; snow: boolean }) {
  return (
    <span className="inline-flex items-center gap-1">
      {snow && <span className="h-2 w-2 rounded-full bg-cyan-400" title="ServiceNow" />}
      {sap && <span className="h-2 w-2 rounded-full bg-[#86BC25]" title="SAP" />}
      {oracle && <span className="h-2 w-2 rounded-full bg-blue-500" title="Oracle" />}
      {oracleTBC && <span className="h-2 w-2 rounded-full border border-blue-500 bg-transparent" title="Oracle (TBC)" />}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  COMPONENT                                                          */
/* ------------------------------------------------------------------ */

export function RoadmapSection() {
  const [hoveredRow, setHoveredRow] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const COL_W = 54; // px per week column

  return (
    <section className="w-full" style={{ backgroundColor: '#1D1D1B' }}>
      <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:px-8">
        {/* Badge + Title */}
        <div className="mb-10 text-center">
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#86BC25]/30 bg-[#86BC25]/10 px-3 py-1 text-xs font-semibold tracking-wider text-[#86BC25]">
            <Calendar className="h-3 w-3" /> ROADMAP
          </span>
          <h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl">
            Agent Development{' '}
            <span className="text-[#86BC25]">Roadmap</span>
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-white/50">
            22-week delivery timeline spanning Mar 8, 2026 to Aug 2, 2026 — tracking 28 AI agents across
            SAP, Oracle, and ServiceNow platforms.
          </p>
        </div>

        {/* Summary Stats */}
        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: 'Total Agents', value: '28', icon: Bot, color: '#86BC25' },
            { label: 'Ready to Deploy', value: '15', icon: Rocket, color: '#00A3E0' },
            { label: 'In Development', value: '8', icon: Zap, color: '#0076A8' },
            { label: 'Ideation / Design', value: '5', icon: Lightbulb, color: '#E8A317' },
            { label: 'Platforms', value: 'SAP \u00b7 Oracle \u00b7 SNOW', icon: Layers, color: '#75787B' },
          ].map((s) => (
            <div
              key={s.label}
              className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3"
            >
              <s.icon className="h-5 w-5 shrink-0" style={{ color: s.color }} />
              <div>
                <div className="text-lg font-bold text-white">{s.value}</div>
                <div className="text-[11px] text-white/40">{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Gantt Chart */}
        <div className="rounded-xl border border-white/10 bg-white/[0.02]">
          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 border-b border-white/10 px-4 py-3 text-[11px] text-white/50">
            <span className="font-semibold text-white/70">Legend:</span>
            {Object.entries(STATUS_COLORS).map(([label, color]) => (
              <span key={label} className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                {label}
              </span>
            ))}
            <span className="ml-auto inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#86BC25]" /> SAP
              <span className="h-2 w-2 rounded-full bg-blue-500" /> Oracle
              <span className="h-2 w-2 rounded-full bg-cyan-400" /> SNOW
            </span>
          </div>

          {/* Scrollable area */}
          <div className="overflow-x-auto" ref={scrollRef} style={{ scrollbarColor: '#86BC2566 #1D1D1B' }}>
            <div style={{ minWidth: `${320 + WEEKS.length * COL_W + 20}px` }}>
              {/* Week header */}
              <div className="flex border-b border-white/10">
                <div className="w-[320px] shrink-0 px-4 py-2 text-[11px] font-semibold text-white/40">
                  Agent
                </div>
                <div className="relative flex">
                  {WEEKS.map((w, i) => (
                    <div
                      key={i}
                      className="flex shrink-0 items-center justify-center border-l border-white/5 text-[10px] text-white/30"
                      style={{ width: COL_W }}
                    >
                      <span className={i === CURRENT_WEEK ? 'font-bold text-[#86BC25]' : ''}>
                        {w}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Rows */}
              {AGENTS.map((agent, idx) => {
                const phaseStart = PHASES.find(
                  (p) => idx >= p.rows[0] && idx <= p.rows[1],
                );
                const isPhaseFirst = phaseStart && idx === phaseStart.rows[0];
                const statusColor = STATUS_COLORS[agent.status] ?? '#75787B';

                return (
                  <div key={idx}>
                    {/* Phase divider */}
                    {isPhaseFirst && phaseStart && (
                      <div className="flex items-center gap-2 border-t border-[#86BC25]/20 bg-[#86BC25]/5 px-4 py-1.5">
                        <ChevronRight className="h-3 w-3 text-[#86BC25]" />
                        <span className="text-[11px] font-bold text-[#86BC25]">
                          {phaseStart.label}:
                        </span>
                        <span className="text-[11px] text-white/50">{phaseStart.title}</span>
                      </div>
                    )}
                    {/* Agent row */}
                    <div
                      className="group flex transition-colors hover:bg-white/[0.04]"
                      style={{
                        backgroundColor: hoveredRow === idx ? 'rgba(255,255,255,0.04)' : undefined,
                      }}
                      onMouseEnter={() => setHoveredRow(idx)}
                      onMouseLeave={() => setHoveredRow(null)}
                      title={agent.notes ?? ''}
                    >
                      {/* Left info column */}
                      <div className="flex w-[320px] shrink-0 items-center gap-2 border-b border-white/5 px-4 py-2">
                        <span className="min-w-0 flex-1 truncate text-xs font-medium text-white/80">
                          {agent.name}
                        </span>
                        <TechDots sap={agent.sap} oracle={agent.oracle} oracleTBC={agent.oracleTBC} snow={agent.snow} />
                        <TypeBadge type={agent.type} />
                        <StatusBadge status={agent.status} />
                      </div>

                      {/* Timeline cells */}
                      <div className="relative flex border-b border-white/5">
                        {/* Gradient bar from week 0 to agent.week */}
                        {agent.week > 0 && (
                          <div
                            className="pointer-events-none absolute top-1/2 h-[6px] -translate-y-1/2 rounded-full"
                            style={{
                              left: COL_W * 0.5,
                              width: COL_W * agent.week,
                              background: `linear-gradient(90deg, ${statusColor}11, ${statusColor}66)`,
                            }}
                          />
                        )}

                        {WEEKS.map((_, wi) => {
                          const isCurrent = wi === CURRENT_WEEK;
                          const isTarget = wi === agent.week;
                          return (
                            <div
                              key={wi}
                              className="relative flex shrink-0 items-center justify-center border-l border-white/5"
                              style={{ width: COL_W, height: 36 }}
                            >
                              {/* TODAY line */}
                              {isCurrent && (
                                <div className="absolute inset-y-0 left-1/2 -translate-x-1/2">
                                  <div className="h-full w-px bg-[#86BC25]/40" />
                                </div>
                              )}
                              {/* Target marker */}
                              {isTarget && (
                                <span
                                  className="relative z-10 h-3.5 w-3.5 rounded-full border-2 shadow-lg"
                                  style={{
                                    backgroundColor: statusColor,
                                    borderColor: `${statusColor}88`,
                                    boxShadow: `0 0 8px ${statusColor}66`,
                                  }}
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* TODAY label row */}
              <div className="flex">
                <div className="w-[320px] shrink-0" />
                <div className="relative flex">
                  {WEEKS.map((_, wi) => (
                    <div
                      key={wi}
                      className="flex shrink-0 items-center justify-center"
                      style={{ width: COL_W, height: 22 }}
                    >
                      {wi === CURRENT_WEEK && (
                        <span className="rounded bg-[#86BC25] px-1.5 py-0.5 text-[9px] font-bold text-[#1D1D1B]">
                          TODAY
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Recommendations */}
        <div className="mt-14">
          <h3 className="mb-6 text-center text-xl font-bold text-white">
            Recommended <span className="text-[#86BC25]">Improvements</span>
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {RECOMMENDATIONS.map((rec) => (
              <div
                key={rec.title}
                className="group rounded-lg border border-white/10 bg-white/[0.03] p-5 transition-all hover:border-[#86BC25]/30 hover:bg-white/[0.06]"
              >
                <div className="mb-3 flex items-center gap-2">
                  <rec.icon className="h-5 w-5 text-[#86BC25]" />
                  <h4 className="text-sm font-semibold text-white">{rec.title}</h4>
                </div>
                <p className="text-xs leading-relaxed text-white/50">{rec.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
