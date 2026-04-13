import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RoadmapSection } from './RoadmapSection';
import {
  Brain,
  Layers,
  Plug,
  Database,
  Server,
  Cloud,
  Globe,
  Rocket,
  Bot,
  Ticket,
  Building2,
  Shield,
  ChevronRight,
  ArrowRight,
  CheckCircle2,
  Zap,
  TrendingDown,
  Clock,
  BarChart3,
  Lock,
  RefreshCcw,
  AlertTriangle,
  FileText,
  Users,
  DollarSign,
  Activity,
  Cpu,
  Settings,
  Workflow,
  MonitorCheck,
  KeyRound,
  HardDrive,
  ShieldCheck,
  Link2,
  UserCheck,
  Package,
  CircleDot,
} from 'lucide-react';

/* ------------------------------------------------------------------ */
/*  DATA                                                               */
/* ------------------------------------------------------------------ */

const architectureLayers = [
  {
    color: '#86BC25',
    title: 'Orchestration Layer',
    subtitle: 'Central AI Router & Ticket Classifier',
    icon: Brain,
    items: [
      'NLP-based ticket classification',
      'Priority & SLA engine',
      'Agent dispatch & fallback logic',
      'Human escalation gateway',
    ],
  },
  {
    color: '#00A3E0',
    title: 'Micro-Agent Layer',
    subtitle: 'Specialized Autonomous Agents',
    icon: Layers,
    items: [
      'SAP Basis agents',
      'SAP Functional agents',
      'SaaS/COTS agents',
      'Infrastructure agents',
    ],
  },
  {
    color: '#86EB22',
    title: 'Integration & Connector Layer',
    subtitle: 'Secure Client Environment Bridge',
    icon: Plug,
    items: [
      'SAP RFC/BAPI connectors',
      'OData V2/V4 adapters',
      'Cloud Connector tunnels',
      'Streamable HTTP + OAuth 2.1',
    ],
  },
  {
    color: '#005587',
    title: 'Knowledge & Telemetry Layer',
    subtitle: 'Contextual Memory & Analytics',
    icon: Database,
    items: [
      'Runbook knowledge base',
      'Incident pattern DB',
      'Real-time telemetry',
      'Feedback loop',
    ],
  },
];

const principles = [
  {
    icon: Package,
    title: 'Develop Once, Deploy Many',
    desc: 'Agents are containerized with config-driven behavior',
  },
  {
    icon: Lock,
    title: 'Zero-Trust Connectivity',
    desc: 'Agents run inside client VPC/network',
  },
  {
    icon: RefreshCcw,
    title: 'Graceful Degradation',
    desc: 'Every agent has a human-escalation fallback',
  },
];

interface LandscapeProfile {
  id: number;
  emoji: string;
  name: string;
  color: string;
  connectivity: string;
  deployTime: string;
  complexity: string;
  primaryApi: string;
  systemAccess: string;
  agentHosting: string;
  identityLayer: string;
  monitoringPath: string;
  deploySpeed: string;
  agentComplexity: string;
}

const landscapes: LandscapeProfile[] = [
  {
    id: 1,
    emoji: '\u{1F3E2}',
    name: 'ECC On-Premise',
    color: '#86BC25',
    connectivity: 'RFC/BAPI',
    deployTime: '4-6 weeks',
    complexity: 'High',
    primaryApi: 'RFC / BAPI',
    systemAccess: 'Direct network / VPN',
    agentHosting: 'On-prem VM or container',
    identityLayer: 'SAP UME / LDAP',
    monitoringPath: 'SAP CCMS / Solution Manager',
    deploySpeed: '4-6 weeks',
    agentComplexity: 'High',
  },
  {
    id: 2,
    emoji: '\u{2601}\u{FE0F}',
    name: 'S/4HANA Private Cloud',
    color: '#00A3E0',
    connectivity: 'OData V2/V4',
    deployTime: '2-4 weeks',
    complexity: 'Medium',
    primaryApi: 'OData V2 / V4',
    systemAccess: 'Cloud Connector',
    agentHosting: 'BTP or client cloud',
    identityLayer: 'SAP IAS / Azure AD',
    monitoringPath: 'SAP Cloud ALM',
    deploySpeed: '2-4 weeks',
    agentComplexity: 'Medium',
  },
  {
    id: 3,
    emoji: '\u{1F310}',
    name: 'S/4HANA Public Cloud',
    color: '#86EB22',
    connectivity: 'OData V4 only',
    deployTime: '1-2 weeks',
    complexity: 'Low-Med',
    primaryApi: 'OData V4 only',
    systemAccess: 'API Gateway',
    agentHosting: 'BTP / SaaS sidecar',
    identityLayer: 'SAP IAS',
    monitoringPath: 'SAP Cloud ALM',
    deploySpeed: '1-2 weeks',
    agentComplexity: 'Low-Med',
  },
  {
    id: 4,
    emoji: '\u{1F680}',
    name: 'RISE with SAP',
    color: '#005587',
    connectivity: 'OData + RFC via CC',
    deployTime: '3-5 weeks',
    complexity: 'Medium-High',
    primaryApi: 'OData + RFC via CC',
    systemAccess: 'Private Link / CC',
    agentHosting: 'BTP or hybrid',
    identityLayer: 'SAP IAS / Corporate IdP',
    monitoringPath: 'Cloud ALM + custom',
    deploySpeed: '3-5 weeks',
    agentComplexity: 'Medium-High',
  },
];

const comparisonFields: { label: string; key: keyof LandscapeProfile }[] = [
  { label: 'Primary API', key: 'primaryApi' },
  { label: 'System Access', key: 'systemAccess' },
  { label: 'Agent Hosting', key: 'agentHosting' },
  { label: 'Identity Layer', key: 'identityLayer' },
  { label: 'Monitoring Path', key: 'monitoringPath' },
  { label: 'Deploy Speed', key: 'deploySpeed' },
  { label: 'Agent Complexity', key: 'agentComplexity' },
];

type AgentCategory = 'basis' | 'functional' | 'saas' | 'infra';

interface AgentCard {
  name: string;
  trigger: string;
  action: string;
  savings: string;
  complexity: 'Low' | 'Medium' | 'High';
}

const agentCategories: {
  key: AgentCategory;
  label: string;
  color: string;
  icon: typeof Bot;
  agents: AgentCard[];
}[] = [
  {
    key: 'basis',
    label: 'SAP Basis',
    color: '#86BC25',
    icon: Server,
    agents: [
      { name: 'Job Monitor', trigger: 'Failed batch job alert', action: 'Analyze log, restart or escalate', savings: '40% reduction', complexity: 'Low' },
      { name: 'Transport Agent', trigger: 'Transport request created', action: 'Validate, import, verify', savings: '30% faster', complexity: 'Medium' },
      { name: 'Lock Manager', trigger: 'Lock entry threshold breach', action: 'Identify holder, resolve or notify', savings: '50% reduction', complexity: 'Low' },
      { name: 'System Health', trigger: 'Scheduled / threshold alert', action: 'Collect KPIs, trend analysis', savings: '25% proactive', complexity: 'Medium' },
    ],
  },
  {
    key: 'functional',
    label: 'SAP Functional',
    color: '#00A3E0',
    icon: Settings,
    agents: [
      { name: 'FICO Posting', trigger: 'Posting error / blocked doc', action: 'Diagnose, correct, repost', savings: '35% reduction', complexity: 'Medium' },
      { name: 'MM/Procurement', trigger: 'PO/GR discrepancy', action: 'Match, adjust, release', savings: '30% reduction', complexity: 'Medium' },
      { name: 'SD Order', trigger: 'Order block / pricing error', action: 'Validate config, resolve', savings: '25% faster', complexity: 'High' },
      { name: 'User Access', trigger: 'Access request ticket', action: 'Role lookup, provision, verify', savings: '60% reduction', complexity: 'Low' },
    ],
  },
  {
    key: 'saas',
    label: 'SaaS/COTS',
    color: '#86EB22',
    icon: Cloud,
    agents: [
      { name: 'ServiceNow Flow', trigger: 'SNOW incident / workflow fail', action: 'Triage, route, auto-resolve', savings: '30% reduction', complexity: 'Medium' },
      { name: 'Salesforce Admin', trigger: 'SF config / sync error', action: 'Diagnose, fix, validate', savings: '35% reduction', complexity: 'Low' },
      { name: 'Integration Sync', trigger: 'Middleware failure alert', action: 'Retry, remap, escalate', savings: '40% faster MTTR', complexity: 'High' },
      { name: 'Identity & SSO', trigger: 'Auth failure / lockout', action: 'Reset, verify federation', savings: '55% reduction', complexity: 'Low' },
    ],
  },
  {
    key: 'infra',
    label: 'Infrastructure',
    color: '#005587',
    icon: Cpu,
    agents: [
      { name: 'Certificate Monitor', trigger: 'Cert expiry < 30 days', action: 'Alert, auto-renew, validate', savings: '90% outage prevention', complexity: 'Low' },
      { name: 'Disk/Storage', trigger: 'Storage threshold alert', action: 'Cleanup, archive, expand', savings: '45% proactive', complexity: 'Low' },
      { name: 'Patch Compliance', trigger: 'Patch cycle / CVE alert', action: 'Scan, stage, deploy, verify', savings: '30% improvement', complexity: 'High' },
    ],
  },
];

const deploymentPhases = [
  {
    phase: 'Phase 0',
    title: 'Discovery & Assessment',
    duration: '2 weeks',
    color: '#005587',
    items: [
      'Run Readiness Assessment',
      'Identify SAP landscape profile',
      'Analyze historical tickets',
      'Identify pilot ticket types',
      'Validate API availability',
    ],
    deliverable: 'Readiness Report',
  },
  {
    phase: 'Phase 1',
    title: 'Pilot 2-3 Agents',
    duration: '4-6 weeks',
    color: '#86BC25',
    items: [
      'Deploy agent runtime container',
      'Configure MCP tool connections',
      'Shadow mode observation',
      'Validate transport & connectors',
      'Measure accuracy & MTTR',
    ],
    deliverable: 'Pilot Results Dashboard',
  },
  {
    phase: 'Phase 2',
    title: 'Expand 5-10 Agents',
    duration: '6-8 weeks',
    color: '#00A3E0',
    items: [
      'Enable auto-resolve for pilot agents',
      'Deploy next wave of agents',
      'A2A protocol orchestration',
      'SLA tracking integration',
      'Knowledge base enrichment',
    ],
    deliverable: 'Expanded Fleet + SLA Report',
  },
  {
    phase: 'Phase 3',
    title: 'Operate & Optimize',
    duration: 'Ongoing',
    color: '#86EB22',
    items: [
      'Continuous monitoring & alerting',
      'Monthly model tuning',
      'Adapt agents for migrations',
      'Quarterly Business Reviews',
      'Proactive alerting expansion',
    ],
    deliverable: 'Monthly Ops Report',
  },
];

/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */

function ComplexityBadge({ level }: { level: string }) {
  const colors: Record<string, string> = {
    Low: 'bg-green-900/40 text-green-400 border-green-700/50',
    Medium: 'bg-yellow-900/40 text-yellow-400 border-yellow-700/50',
    High: 'bg-red-900/40 text-red-400 border-red-700/50',
    'Low-Med': 'bg-emerald-900/40 text-emerald-400 border-emerald-700/50',
    'Medium-High': 'bg-orange-900/40 text-orange-400 border-orange-700/50',
  };
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${colors[level] ?? 'bg-gray-800 text-gray-300 border-gray-600'}`}>
      {level}
    </span>
  );
}

function SectionBadge({ label }: { label: string }) {
  return (
    <span className="inline-block text-xs font-bold tracking-[0.2em] uppercase px-3 py-1 rounded-full bg-[#86BC25]/15 text-[#86BC25] border border-[#86BC25]/30 mb-4">
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  COMPONENT                                                          */
/* ------------------------------------------------------------------ */

export function HomePage() {
  const [selectedLandscape, setSelectedLandscape] = useState<number | null>(null);
  const [activeAgentCategory, setActiveAgentCategory] = useState<AgentCategory>('basis');
  const [activePricingModel, setActivePricingModel] = useState<number>(0);

  const currentAgentCat = agentCategories.find((c) => c.key === activeAgentCategory)!;

  return (
    <div className="min-h-screen bg-[#1D1D1B] text-white overflow-x-hidden">
      {/* ============================================================= */}
      {/* SECTION 1 — HERO BANNER                                       */}
      {/* ============================================================= */}
      <section className="relative min-h-[92vh] flex items-center justify-center bg-gradient-to-br from-[#1D1D1B] via-[#0d2818] to-[#1D1D1B] overflow-hidden">
        {/* Decorative grid + glow */}
        <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: 'linear-gradient(#86BC25 1px, transparent 1px), linear-gradient(90deg, #86BC25 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full bg-[#86BC25]/5 blur-[160px]" />

        <div className="relative z-10 max-w-6xl mx-auto px-6 text-center">
          {/* Deloitte label */}
          <p className="text-[#86BC25] text-sm font-semibold tracking-[0.25em] uppercase mb-6">Deloitte Managed Services</p>

          {/* Ghost icon */}
          <div className="mx-auto mb-8 w-24 h-24 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center backdrop-blur-sm">
            <img src="/casper-ghost.svg" alt="Casper" className="w-14 h-14" />
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight mb-5 bg-gradient-to-r from-white via-white to-[#86BC25] bg-clip-text text-transparent">
            Agentic IT Application<br />Support Ecosystem
          </h1>
          <p className="text-lg sm:text-xl text-gray-400 max-w-3xl mx-auto mb-10 leading-relaxed">
            Autonomous micro-agents &mdash; SAP landscape-aware, protocol-driven, client-deployable
          </p>

          {/* CTA */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#86BC25] hover:bg-[#76a821] text-[#1D1D1B] font-semibold rounded-xl transition-all shadow-lg shadow-[#86BC25]/20"
            >
              <BarChart3 className="w-5 h-5" /> View Live KPI Dashboard
            </Link>
            <Link
              to="/assessment"
              className="inline-flex items-center gap-2 px-7 py-3.5 border border-white/20 hover:border-[#86BC25]/60 hover:bg-white/5 text-white font-semibold rounded-xl transition-all"
            >
              <Zap className="w-5 h-5" /> Run Readiness Assessment
            </Link>
          </div>

          {/* Stats bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto">
            {[
              { value: '8', label: 'Micro-Agents' },
              { value: '4', label: 'SAP Landscapes' },
              { value: '3', label: 'Pricing Models' },
              { value: '95%', label: 'MTTR Improvement' },
            ].map((s) => (
              <div key={s.label} className="bg-white/5 border border-white/10 rounded-xl px-4 py-5 backdrop-blur-sm">
                <div className="text-2xl font-bold text-[#86BC25]">{s.value}</div>
                <div className="text-xs text-gray-400 mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-gray-500 text-xs animate-bounce">
          <span>Scroll to explore</span>
          <ChevronRight className="w-4 h-4 rotate-90" />
        </div>
      </section>

      {/* Green divider */}
      <div className="h-1 bg-gradient-to-r from-transparent via-[#86BC25] to-transparent" />

      {/* ============================================================= */}
      {/* SECTION 2 — HUB-AND-SPOKE ARCHITECTURE                       */}
      {/* ============================================================= */}
      <section className="py-24 bg-[#f8f9fa] text-[#1D1D1B]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <SectionBadge label="Architecture" />
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-4">Hub-and-Spoke Agentic Architecture</h2>
            <p className="text-gray-600 max-w-3xl mx-auto leading-relaxed">
              We develop, test, and package micro-agents centrally &mdash; then deploy lightweight runtime containers into each client&#39;s environment. The orchestrator routes incoming tickets to the right specialist agent. Protocol stack: <span className="font-semibold text-[#0076A8]">MCP</span> for agent-to-tool, <span className="font-semibold text-[#0076A8]">A2A</span> for agent-to-agent, <span className="font-semibold text-[#0076A8]">Streamable HTTP</span> transport.
            </p>
          </div>

          {/* 4 Architecture layers */}
          <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-6 mb-16">
            {architectureLayers.map((layer) => {
              const Icon = layer.icon;
              return (
                <div
                  key={layer.title}
                  className="group rounded-xl border border-gray-200 bg-white p-6 hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
                  style={{ borderTopColor: layer.color, borderTopWidth: 4 }}
                >
                  <div className="w-12 h-12 rounded-lg flex items-center justify-center mb-4" style={{ backgroundColor: `${layer.color}15` }}>
                    <Icon className="w-6 h-6" style={{ color: layer.color }} />
                  </div>
                  <h3 className="text-lg font-bold mb-1">{layer.title}</h3>
                  <p className="text-sm text-gray-500 mb-4">{layer.subtitle}</p>
                  <ul className="space-y-2">
                    {layer.items.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm text-gray-600">
                        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: layer.color }} />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          {/* Client vs Deloitte visual */}
          <div className="relative flex flex-col md:flex-row items-stretch gap-0 mb-16 rounded-2xl overflow-hidden border border-gray-200 shadow-lg">
            {/* Client side */}
            <div className="flex-1 bg-gradient-to-br from-gray-50 to-gray-100 p-8">
              <div className="flex items-center gap-2 text-sm font-bold text-gray-500 uppercase tracking-wider mb-4">
                <Building2 className="w-4 h-4" /> Client Environment
              </div>
              <div className="space-y-3">
                {['SAP ECC / S/4HANA', 'ServiceNow / Salesforce', 'On-Prem Infrastructure', 'Corporate Identity Provider'].map((item) => (
                  <div key={item} className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700">
                    <CircleDot className="w-3.5 h-3.5 text-gray-400" /> {item}
                  </div>
                ))}
              </div>
            </div>

            {/* Secure Tunnel */}
            <div className="flex items-center justify-center bg-[#005587] px-6 py-4 md:py-0">
              <div className="flex flex-col items-center gap-2 text-white text-center">
                <Shield className="w-8 h-8" />
                <span className="text-xs font-bold tracking-wider uppercase">Secure Tunnel</span>
                <span className="text-[10px] text-blue-200">MCP + A2A + HTTP</span>
              </div>
            </div>

            {/* Deloitte side */}
            <div className="flex-1 bg-gradient-to-br from-[#1D1D1B] to-[#2a2a28] p-8 text-white">
              <div className="flex items-center gap-2 text-sm font-bold text-[#86BC25] uppercase tracking-wider mb-4">
                <Bot className="w-4 h-4" /> Deloitte Agent Platform
              </div>
              <div className="space-y-3">
                {['AI Orchestrator & Router', 'Micro-Agent Fleet', 'Knowledge Base & Telemetry', 'Deployment & Config Manager'].map((item) => (
                  <div key={item} className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-sm font-medium text-gray-300">
                    <CircleDot className="w-3.5 h-3.5 text-[#86BC25]" /> {item}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 3 Principle cards */}
          <div className="grid md:grid-cols-3 gap-6">
            {principles.map((p) => {
              const Icon = p.icon;
              return (
                <div key={p.title} className="flex items-start gap-4 bg-white border border-gray-200 rounded-xl p-6 hover:shadow-md transition-shadow">
                  <div className="w-10 h-10 rounded-lg bg-[#86BC25]/10 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-[#86BC25]" />
                  </div>
                  <div>
                    <h4 className="font-bold mb-1">{p.title}</h4>
                    <p className="text-sm text-gray-500">{p.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Green divider */}
      <div className="h-1 bg-gradient-to-r from-transparent via-[#86BC25] to-transparent" />

      {/* ============================================================= */}
      {/* SECTION 3 — SAP LANDSCAPE PROFILES                            */}
      {/* ============================================================= */}
      <section className="py-24 bg-[#1D1D1B]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <SectionBadge label="SAP Landscapes" />
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-4">SAP Landscape Profiles</h2>
            <p className="text-gray-400 max-w-3xl mx-auto leading-relaxed">
              Agent connectivity, API access, and deployment approach differ dramatically across SAP deployment models.
            </p>
          </div>

          {/* 4 Landscape cards */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            {landscapes.map((l) => {
              const isSelected = selectedLandscape === l.id;
              return (
                <button
                  key={l.id}
                  onClick={() => setSelectedLandscape(isSelected ? null : l.id)}
                  className={`relative text-left rounded-xl border p-6 transition-all duration-300 cursor-pointer ${
                    isSelected
                      ? 'bg-white/10 border-white/30 shadow-2xl scale-[1.03]'
                      : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06] hover:border-white/20'
                  }`}
                >
                  <div className="text-4xl mb-3">{l.emoji}</div>
                  <h3 className="text-lg font-bold mb-2" style={{ color: l.color }}>{l.name}</h3>
                  <div className="space-y-2 text-sm text-gray-400">
                    <div className="flex justify-between"><span>Connectivity</span><span className="text-gray-200 font-medium">{l.connectivity}</span></div>
                    <div className="flex justify-between"><span>Deploy</span><span className="text-gray-200 font-medium">{l.deployTime}</span></div>
                    <div className="flex justify-between"><span>Complexity</span><ComplexityBadge level={l.complexity} /></div>
                  </div>
                  {isSelected && (
                    <div className="mt-4 pt-4 border-t border-white/10 space-y-2 text-sm text-gray-400 animate-[fadeIn_0.3s_ease-in-out]">
                      <div><span className="text-gray-500">API:</span> <span className="text-gray-200">{l.primaryApi}</span></div>
                      <div><span className="text-gray-500">Access:</span> <span className="text-gray-200">{l.systemAccess}</span></div>
                      <div><span className="text-gray-500">Hosting:</span> <span className="text-gray-200">{l.agentHosting}</span></div>
                      <div><span className="text-gray-500">Identity:</span> <span className="text-gray-200">{l.identityLayer}</span></div>
                      <div><span className="text-gray-500">Monitoring:</span> <span className="text-gray-200">{l.monitoringPath}</span></div>
                    </div>
                  )}
                  <div className="absolute top-4 right-4 w-3 h-3 rounded-full" style={{ backgroundColor: l.color }} />
                </button>
              );
            })}
          </div>

          {/* Comparison table */}
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-white/5">
                  <th className="text-left text-gray-400 font-semibold px-5 py-3 border-b border-white/10">Dimension</th>
                  {landscapes.map((l) => (
                    <th key={l.id} className="text-left font-semibold px-5 py-3 border-b border-white/10" style={{ color: l.color }}>{l.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisonFields.map((f, i) => (
                  <tr key={f.key} className={i % 2 === 0 ? 'bg-white/[0.02]' : ''}>
                    <td className="px-5 py-3 text-gray-400 font-medium border-b border-white/5">{f.label}</td>
                    {landscapes.map((l) => (
                      <td key={l.id} className="px-5 py-3 text-gray-300 border-b border-white/5">{String(l[f.key])}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Green divider */}
      <div className="h-1 bg-gradient-to-r from-transparent via-[#86BC25] to-transparent" />

      {/* ============================================================= */}
      {/* SECTION 4 — MICRO-AGENT CATALOG                               */}
      {/* ============================================================= */}
      <section className="py-24 bg-[#f8f9fa] text-[#1D1D1B]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-12">
            <SectionBadge label="Agent Catalog" />
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-4">Micro-Agent Catalog</h2>
            <p className="text-gray-600 max-w-3xl mx-auto leading-relaxed">
              Each agent adapts its connectivity method based on the client&#39;s SAP landscape profile.
            </p>
          </div>

          {/* Category tabs */}
          <div className="flex flex-wrap justify-center gap-3 mb-12">
            {agentCategories.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeAgentCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  onClick={() => setActiveAgentCategory(cat.key)}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold border transition-all ${
                    isActive
                      ? 'text-white shadow-lg'
                      : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                  }`}
                  style={isActive ? { backgroundColor: cat.color, borderColor: cat.color } : undefined}
                >
                  <Icon className="w-4 h-4" />
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Agent cards */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {currentAgentCat.agents.map((agent) => (
              <div
                key={agent.name}
                className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
                style={{ borderTopColor: currentAgentCat.color, borderTopWidth: 4 }}
              >
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-bold text-lg">{agent.name}</h4>
                  <ComplexityBadge level={agent.complexity} />
                </div>
                <div className="space-y-3 text-sm">
                  <div>
                    <span className="text-gray-400 text-xs uppercase tracking-wider font-semibold">Trigger</span>
                    <p className="text-gray-600 mt-0.5">{agent.trigger}</p>
                  </div>
                  <div>
                    <span className="text-gray-400 text-xs uppercase tracking-wider font-semibold">Action</span>
                    <p className="text-gray-600 mt-0.5">{agent.action}</p>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <div className="flex items-center gap-2">
                    <TrendingDown className="w-4 h-4" style={{ color: currentAgentCat.color }} />
                    <span className="text-sm font-bold" style={{ color: currentAgentCat.color }}>{agent.savings}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Green divider */}
      <div className="h-1 bg-gradient-to-r from-transparent via-[#86BC25] to-transparent" />

      {/* ============================================================= */}
      {/* SECTION 5 — DEPLOYMENT PLAYBOOK                               */}
      {/* ============================================================= */}
      <section className="py-24 bg-[#1D1D1B]">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-16">
            <SectionBadge label="Deployment" />
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-4">Deployment Playbook</h2>
            <p className="text-gray-400 max-w-3xl mx-auto leading-relaxed">
              SAP landscape profile drives connector selection and agent hosting model. Start with shadow mode, prove value, then expand.
            </p>
          </div>

          {/* Vertical timeline */}
          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-6 md:left-1/2 top-0 bottom-0 w-0.5 bg-gradient-to-b from-[#005587] via-[#86BC25] via-[#00A3E0] to-[#86EB22]" />

            <div className="space-y-16">
              {deploymentPhases.map((phase, idx) => {
                const isLeft = idx % 2 === 0;
                return (
                  <div key={phase.phase} className={`relative flex flex-col md:flex-row items-start ${isLeft ? '' : 'md:flex-row-reverse'}`}>
                    {/* Timeline dot */}
                    <div className="absolute left-6 md:left-1/2 -translate-x-1/2 w-4 h-4 rounded-full border-4 border-[#1D1D1B] z-10" style={{ backgroundColor: phase.color }} />

                    {/* Spacer */}
                    <div className="hidden md:block md:w-1/2" />

                    {/* Card */}
                    <div className={`ml-14 md:ml-0 ${isLeft ? 'md:pr-12' : 'md:pl-12'} md:w-1/2`}>
                      <div className="bg-white/[0.04] border border-white/10 rounded-xl p-6 hover:bg-white/[0.07] transition-colors">
                        <div className="flex items-center gap-3 mb-3">
                          <span className="text-xs font-bold px-2.5 py-1 rounded-full text-white" style={{ backgroundColor: phase.color }}>
                            {phase.phase}
                          </span>
                          <span className="text-xs text-gray-500 flex items-center gap-1"><Clock className="w-3 h-3" /> {phase.duration}</span>
                        </div>
                        <h3 className="text-xl font-bold mb-3">{phase.title}</h3>
                        <ul className="space-y-2 mb-4">
                          {phase.items.map((item) => (
                            <li key={item} className="flex items-start gap-2 text-sm text-gray-400">
                              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: phase.color }} />
                              {item}
                            </li>
                          ))}
                        </ul>
                        <div className="flex items-center gap-2 pt-3 border-t border-white/10">
                          <FileText className="w-4 h-4 text-gray-500" />
                          <span className="text-sm text-gray-400">Deliverable:</span>
                          <span className="text-sm font-semibold" style={{ color: phase.color }}>{phase.deliverable}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Green divider */}
      <div className="h-1 bg-gradient-to-r from-transparent via-[#86BC25] to-transparent" />

      {/* ============================================================= */}
      {/* SECTION 6 — MONETIZATION & COST MODELS                        */}
      {/* ============================================================= */}
      <section className="py-24 bg-[#f8f9fa] text-[#1D1D1B]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <SectionBadge label="Pricing" />
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-4">Monetization &amp; Cost Models</h2>
            <p className="text-gray-600 max-w-3xl mx-auto leading-relaxed">
              Three pricing models &mdash; individually or blended.
            </p>
          </div>

          {/* 3 Model selector cards */}
          <div className="grid md:grid-cols-3 gap-6 mb-16">
            {[
              {
                icon: Bot,
                emoji: '\u{1F916}',
                title: 'Per-Agent Subscription',
                isActive: activePricingModel === 0,
                details: [
                  { label: 'Low complexity', value: '$1.5-2.5K/mo' },
                  { label: 'Medium complexity', value: '$3-5K/mo' },
                  { label: 'High complexity', value: '$5-8K/mo' },
                  { label: 'Platform fee', value: '$5-10K/mo' },
                  { label: 'SAP premium', value: '+15-25%' },
                ],
                color: '#86BC25',
              },
              {
                icon: Ticket,
                emoji: '\u{1F3AB}',
                title: 'Ticket-Based',
                isActive: activePricingModel === 1,
                details: [
                  { label: 'Auto-resolved', value: '$15-25/ticket' },
                  { label: 'Assisted resolution', value: '$8-15/ticket' },
                  { label: 'Triage only', value: '$3-5/ticket' },
                  { label: 'Monthly minimum', value: '$5K/mo' },
                ],
                color: '#00A3E0',
              },
              {
                icon: Building2,
                emoji: '\u{1F3E2}',
                title: 'Managed Service',
                isActive: activePricingModel === 2,
                details: [
                  { label: 'Tier 1 Auto', value: '60-70%' },
                  { label: 'Tier 2 Assisted', value: '20-25%' },
                  { label: 'Tier 3 Human', value: '10-15%' },
                  { label: 'Bundle range', value: '$25-100K/mo' },
                ],
                color: '#005587',
              },
            ].map((model, idx) => (
              <button
                key={model.title}
                onClick={() => setActivePricingModel(idx)}
                className={`text-left rounded-xl border p-6 transition-all duration-300 cursor-pointer ${
                  model.isActive
                    ? 'bg-white shadow-xl border-gray-300 scale-[1.02]'
                    : 'bg-white/80 border-gray-200 hover:shadow-md'
                }`}
                style={model.isActive ? { borderTopColor: model.color, borderTopWidth: 4 } : undefined}
              >
                <div className="text-3xl mb-3">{model.emoji}</div>
                <h3 className="text-lg font-bold mb-4" style={model.isActive ? { color: model.color } : undefined}>{model.title}</h3>
                <div className="space-y-2">
                  {model.details.map((d) => (
                    <div key={d.label} className="flex justify-between text-sm">
                      <span className="text-gray-500">{d.label}</span>
                      <span className="font-semibold text-gray-800">{d.value}</span>
                    </div>
                  ))}
                </div>
              </button>
            ))}
          </div>

          {/* ROI Card */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1D1D1B] to-[#2a2a28] text-white p-8 md:p-12">
            <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-[#86BC25]/5 blur-[100px]" />
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-6">
                <DollarSign className="w-6 h-6 text-[#86BC25]" />
                <h3 className="text-2xl font-bold">ROI Projection</h3>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                  <div className="text-sm text-gray-400 mb-1">Current Cost</div>
                  <div className="text-2xl font-bold text-red-400">$180K/mo</div>
                  <div className="text-xs text-gray-500 mt-1">25 FTEs</div>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                  <div className="text-sm text-gray-400 mb-1">Agent Platform</div>
                  <div className="text-2xl font-bold text-[#00A3E0]">$35-50K/mo</div>
                  <div className="text-xs text-gray-500 mt-1">Platform + agents</div>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                  <div className="text-sm text-gray-400 mb-1">Reduced Team</div>
                  <div className="text-2xl font-bold text-yellow-400">13-15 FTEs</div>
                  <div className="text-xs text-gray-500 mt-1">Optimized workforce</div>
                </div>
                <div className="bg-[#86BC25]/10 border border-[#86BC25]/30 rounded-xl p-5">
                  <div className="text-sm text-[#86BC25] mb-1">Net Savings</div>
                  <div className="text-2xl font-bold text-[#86BC25]">$80-95K/mo</div>
                  <div className="text-xs text-gray-400 mt-1">45-55% reduction</div>
                </div>
              </div>

              {/* Arrow flow */}
              <div className="hidden lg:flex items-center justify-center mt-6 gap-3 text-gray-500 text-sm">
                <span>Current State</span>
                <ArrowRight className="w-4 h-4 text-[#86BC25]" />
                <span>Agent Deployment</span>
                <ArrowRight className="w-4 h-4 text-[#86BC25]" />
                <span>Team Optimization</span>
                <ArrowRight className="w-4 h-4 text-[#86BC25]" />
                <span className="text-[#86BC25] font-semibold">Net Savings</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Green divider before roadmap */}
      <div className="h-1 bg-gradient-to-r from-transparent via-[#86BC25] to-transparent" />

      {/* SECTION 7 — ROADMAP */}
      <RoadmapSection />

      {/* Final green divider */}
      <div className="h-1 bg-gradient-to-r from-transparent via-[#86BC25] to-transparent" />

      {/* Footer CTA */}
      <section className="py-20 bg-[#1D1D1B] text-center">
        <div className="max-w-3xl mx-auto px-6">
          <img src="/casper-ghost.svg" alt="Casper" className="w-12 h-12 mx-auto mb-6 opacity-60" />
          <h2 className="text-2xl sm:text-3xl font-extrabold mb-4">Ready to Transform IT Support?</h2>
          <p className="text-gray-400 mb-8">
            Start with our Readiness Assessment to identify which micro-agents will deliver the highest ROI for your SAP landscape.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/assessment"
              className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#86BC25] hover:bg-[#76a821] text-[#1D1D1B] font-semibold rounded-xl transition-all shadow-lg shadow-[#86BC25]/20"
            >
              <Zap className="w-5 h-5" /> Start Readiness Assessment
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-7 py-3.5 border border-white/20 hover:border-[#86BC25]/60 hover:bg-white/5 text-white font-semibold rounded-xl transition-all"
            >
              <BarChart3 className="w-5 h-5" /> View Dashboard
            </Link>
          </div>
          <p className="text-gray-600 text-xs mt-10">Deloitte Managed Services &mdash; Agentic IT Support Ecosystem &mdash; Project Casper</p>
        </div>
      </section>
    </div>
  );
}
