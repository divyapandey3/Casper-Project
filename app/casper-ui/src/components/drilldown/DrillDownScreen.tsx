import { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, CheckCircle, XCircle, MessageCircle, Wrench, ArrowUpRight,
  Clock, AlertTriangle, Play, RotateCcw, Activity, Zap, ExternalLink
} from 'lucide-react';
import { AgentFlowTree } from './AgentFlowTree';
import { ExecutionTimeline } from './ExecutionTimeline';
import { ChatPanel } from './ChatPanel';
import { RAGBadge } from '../shared/RAGBadge';
import { useAgentSimulation } from './useAgentSimulation';
import type { Incident, SuggestedPrompt } from '../../types';

// ============================================================
// MOCK DATA — Demo incident
// ============================================================

const MOCK_INCIDENT: Incident = {
  ID: 'demo-incident-1',
  incidentNumber: 'CASPER-INC-2026-001',
  source: 'TopDown',
  domain: 'PricingOrderFlow',
  category: 'KPI Breach: pricing.orders_stuck',
  priority: 'P1',
  status: 'Diagnosing',
  summary: 'Orders Stuck (Pricing Error) — 45 orders blocked, €2.3M revenue at risk',
  rootCause: undefined, // Will be revealed after agents complete
  recommendation: undefined,
  businessImpact: JSON.stringify({
    revenue: '€2,300,000 blocked',
    sla: 'Order fulfillment SLA breached for 12 customers',
    customers: '12 customers affected, 3 strategic accounts'
  }),
  affectedKPIs: ['pricing.orders_stuck', 'pricing.blocked_revenue', 'pricing.condition_errors'],
  snowIncidentNumber: 'INC0012345',
  snowSyncStatus: 'Synced',
  createdAt: new Date().toISOString(),
  systemId: 'PRD-100'
};

const MOCK_PROMPTS: SuggestedPrompt[] = [
  { prompt: 'Which customers are affected by the pricing error?', category: 'impact' },
  { prompt: 'What happens if I create a new condition type instead?', category: 'alternatives' },
  { prompt: 'Will the stuck orders auto-reprice after the fix?', category: 'action' },
  { prompt: 'What are the risks of the recommended fix?', category: 'risk' },
  { prompt: 'Generate a change request description', category: 'action' }
];

// ============================================================
// DRILLDOWN SCREEN
// ============================================================

export function DrillDownScreen() {
  const { kpiId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const systemId = searchParams.get('system') || 'PRD-100';

  const [incident, setIncident] = useState<Incident>(MOCK_INCIDENT);
  const [actionTaken, setActionTaken] = useState(false);
  const [showTimeline, setShowTimeline] = useState(true);

  // Agent simulation
  const {
    executions,
    timeline,
    isRunning,
    isComplete,
    startSimulation,
    resetSimulation,
  } = useAgentSimulation('pricing');

  // Reveal root cause and recommendation when simulation completes
  useEffect(() => {
    if (isComplete) {
      // Simulate progressive reveal with slight delay
      const t1 = setTimeout(() => {
        setIncident(prev => ({
          ...prev,
          status: 'AwaitingAction',
          rootCause: 'Pricing condition ZPR1 for material group ELECTRONICS expired on 2026-04-09. 45 sales orders created after expiry have no valid pricing condition, causing them to be blocked in billing. The condition was originally valid from 2025-01-01 to 2026-04-09. All affected orders reference partner profiles VENDOR_X (30 orders) and VENDOR_Y (15 orders).',
          recommendation: 'Extend pricing condition ZPR1 validity to 2026-12-31 in transaction VK11 for material group ELECTRONICS. The 45 blocked orders will auto-reprice on the next billing run. No manual order changes required.',
        }));
      }, 500);
      return () => clearTimeout(t1);
    }
  }, [isComplete]);

  const handleAccept = () => {
    setActionTaken(true);
    setIncident(prev => ({ ...prev, status: 'Accepted', engineerAction: 'Accepted' }));
  };

  const handleDeny = () => {
    setActionTaken(true);
    setIncident(prev => ({ ...prev, status: 'Denied', engineerAction: 'Denied' }));
  };

  const handleEscalate = () => {
    setActionTaken(true);
    setIncident(prev => ({ ...prev, status: 'Escalated', engineerAction: 'Escalated' }));
  };

  const handleReplay = () => {
    setActionTaken(false);
    setIncident(MOCK_INCIDENT);
    resetSimulation();
    setTimeout(() => startSimulation(), 300);
  };

  let businessImpact: Record<string, string> = {};
  try {
    businessImpact = incident.businessImpact ? JSON.parse(incident.businessImpact) : {};
  } catch { businessImpact = {}; }

  // Stats from executions
  const completedCount = executions.filter(e => e.status === 'Success').length;
  const runningCount = executions.filter(e => e.status === 'Running').length;
  const totalTokens = executions.reduce((sum, e) => sum + (e.tokensUsed || 0), 0);
  const totalDuration = executions.reduce((max, e) => Math.max(max, e.durationMs || 0), 0);

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* ===== TOP BAR (Deloitte branded) ===== */}
      <div className="flex items-center gap-3 px-6 py-3 bg-white border-b border-gray-200 shadow-sm">
        <button onClick={() => navigate('/')} className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors">
          <ArrowLeft className="h-5 w-5 text-gray-600" />
        </button>
        <img src="/casper-ghost.svg" alt="Casper" className="w-8 h-8" />
        <div className="flex-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-[#000000]">{incident.incidentNumber}</h1>
            <RAGBadge status="Red" size="sm" />
            <span className="text-xs px-2 py-0.5 bg-red-100 text-red-700 rounded font-bold tracking-wide">{incident.priority}</span>
            {incident.snowIncidentNumber && (
              <a href="#" className="flex items-center gap-1 text-xs px-2 py-0.5 bg-[#0076A8]/10 text-[#0076A8] rounded hover:bg-[#0076A8]/20 transition-colors">
                <ExternalLink className="h-3 w-3" />
                SNOW: {incident.snowIncidentNumber}
              </a>
            )}
            {/* Status badge */}
            <span className={`text-xs px-2 py-0.5 rounded font-medium ${
              isRunning ? 'bg-blue-100 text-blue-700 animate-pulse' :
              isComplete && !actionTaken ? 'bg-amber-100 text-amber-700' :
              actionTaken ? 'bg-emerald-100 text-emerald-700' :
              'bg-gray-100 text-gray-600'
            }`}>
              {isRunning ? 'Diagnosing...' : isComplete && !actionTaken ? 'Awaiting Action' : actionTaken ? incident.status : 'Queued'}
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">{incident.summary}</p>
        </div>

        {/* Replay / Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleReplay}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0076A8] border border-[#0076A8]/30 rounded-lg hover:bg-[#0076A8]/5 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Replay
          </button>
          <div className="flex items-center gap-1.5 text-xs text-gray-400">
            <Clock className="h-3.5 w-3.5" />
            {new Date(incident.createdAt).toLocaleTimeString()}
          </div>
        </div>
      </div>

      {/* ===== MAIN CONTENT — 3 Column Layout ===== */}
      <div className="flex-1 flex overflow-hidden">

        {/* ---- LEFT: Root Cause + Actions ---- */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">

          {/* Analysis Progress Indicator (while running) */}
          {isRunning && (
            <div className="bg-gradient-to-r from-[#0076A8]/5 to-[#86BC25]/5 border border-[#0076A8]/20 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Activity className="h-6 w-6 text-[#0076A8] animate-pulse" />
                </div>
                <div className="flex-1">
                  <div className="text-sm font-semibold text-[#000000]">Agents are investigating...</div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {runningCount} agent{runningCount !== 1 ? 's' : ''} active | {completedCount} completed | {timeline.length} events
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-3 text-center">
                  <div>
                    <div className="text-lg font-bold text-[#0076A8]">{runningCount}</div>
                    <div className="text-[10px] text-gray-400">Active</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-[#86BC25]">{completedCount}</div>
                    <div className="text-[10px] text-gray-400">Done</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-gray-700">{totalTokens.toLocaleString()}</div>
                    <div className="text-[10px] text-gray-400">Tokens</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-gray-700">{(totalDuration / 1000).toFixed(1)}s</div>
                    <div className="text-[10px] text-gray-400">Duration</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Root Cause Analysis (revealed after completion) */}
          <div className={`bg-white border rounded-xl p-5 transition-all duration-700 ${incident.rootCause ? 'border-gray-200' : 'border-dashed border-gray-300'}`}>
            <h2 className="text-sm font-bold text-[#000000] flex items-center gap-2 mb-3 uppercase tracking-wide">
              <AlertTriangle className={`h-4 w-4 ${incident.rootCause ? 'text-red-500' : 'text-gray-300'}`} />
              Root Cause Analysis
            </h2>
            {incident.rootCause ? (
              <div className="animate-in fade-in duration-700">
                <p className="text-sm text-gray-700 leading-relaxed">{incident.rootCause}</p>
              </div>
            ) : (
              <div className="flex items-center gap-3 py-4">
                <div className="h-2 flex-1 bg-gray-100 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-[#0076A8] to-[#86BC25] rounded-full animate-[shimmer_2s_infinite]"
                       style={{ width: `${Math.min(95, (completedCount / 5) * 100)}%`, transition: 'width 1s ease-out' }} />
                </div>
                <span className="text-xs text-gray-400">Analyzing...</span>
              </div>
            )}
          </div>

          {/* Business Impact */}
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h2 className="text-sm font-bold text-[#000000] mb-3 uppercase tracking-wide">Business Impact</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {Object.entries(businessImpact).map(([key, value]) => (
                <div key={key} className="bg-gradient-to-br from-red-50 to-rose-50 border border-red-200 rounded-lg p-3">
                  <div className="text-[10px] text-red-500 font-bold uppercase tracking-wider">{key}</div>
                  <div className="text-sm text-red-800 font-semibold mt-1">{value}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Affected KPIs */}
          {incident.affectedKPIs && (
            <div className="bg-white border border-gray-200 rounded-xl p-5">
              <h2 className="text-sm font-bold text-[#000000] mb-3 uppercase tracking-wide">Affected KPIs</h2>
              <div className="flex flex-wrap gap-2">
                {incident.affectedKPIs.map(kpi => (
                  <span key={kpi} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-700 rounded-lg text-xs font-medium border border-red-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                    {kpi}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Recommendation + Action Buttons */}
          <div className={`border-2 rounded-xl p-5 transition-all duration-500 ${
            incident.recommendation
              ? 'bg-white border-[#86BC25]/40 shadow-[0_0_15px_rgba(134,188,37,0.1)]'
              : 'bg-gray-50 border-dashed border-gray-300'
          }`}>
            <h2 className="text-sm font-bold text-[#000000] mb-2 uppercase tracking-wide flex items-center gap-2">
              <Zap className={`h-4 w-4 ${incident.recommendation ? 'text-[#86BC25]' : 'text-gray-300'}`} />
              Recommended Fix
            </h2>

            {incident.recommendation ? (
              <>
                <p className="text-sm text-gray-700 leading-relaxed mb-5">{incident.recommendation}</p>

                {!actionTaken ? (
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={handleAccept}
                      className="flex items-center gap-2 px-5 py-2.5 bg-[#86BC25] text-white rounded-lg hover:bg-[#6B9E1E] transition-all font-semibold text-sm shadow-sm hover:shadow-md"
                    >
                      <CheckCircle className="h-4 w-4" />
                      Accept & Execute
                    </button>
                    <button
                      onClick={handleDeny}
                      className="flex items-center gap-2 px-4 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium text-sm"
                    >
                      <XCircle className="h-4 w-4" />
                      Deny
                    </button>
                    <button
                      className="flex items-center gap-2 px-4 py-2.5 bg-[#0076A8] text-white rounded-lg hover:bg-[#005C84] transition-colors font-medium text-sm"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Ask Question
                    </button>
                    <button
                      className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium text-sm"
                    >
                      <Wrench className="h-4 w-4" />
                      Manual Handle
                    </button>
                    <button
                      onClick={handleEscalate}
                      className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium text-sm"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                      Escalate
                    </button>
                  </div>
                ) : (
                  <div className={`p-4 rounded-lg font-medium text-sm ${
                    incident.status === 'Accepted' ? 'bg-[#86BC25]/10 text-[#4B6B10] border border-[#86BC25]/30' :
                    incident.status === 'Denied' ? 'bg-red-50 text-red-700 border border-red-200' :
                    'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}>
                    {incident.status === 'Accepted' && '✅ Resolution accepted — executing fix via VK11. ServiceNow INC0012345 will be auto-resolved.'}
                    {incident.status === 'Denied' && '❌ Resolution denied — incident reassigned for manual review.'}
                    {incident.status === 'Escalated' && '⬆️ Incident escalated to SAP Functional Lead.'}
                  </div>
                )}
              </>
            ) : (
              <div className="py-4 text-sm text-gray-400 italic">
                Recommendation will appear once all agents complete their analysis...
              </div>
            )}
          </div>

          {/* Chat Panel */}
          <ChatPanel
            incidentId={incident.ID}
            suggestedPrompts={MOCK_PROMPTS}
          />
        </div>

        {/* ---- CENTER: Agent Flow Tree ---- */}
        <div className="w-[460px] xl:w-[540px] border-l border-gray-200 bg-gray-50 flex flex-col">
          <div className="px-4 py-3 bg-white border-b border-gray-200 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold text-[#000000] uppercase tracking-wider">Agent Execution Flow</h2>
              <p className="text-[10px] text-gray-400 mt-0.5">
                {isRunning ? 'Live — agents executing in real-time' : isComplete ? 'Investigation complete' : 'Initializing...'}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[10px]">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" /> Running</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Done</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gray-300 border border-dashed border-gray-400" /> Queued</span>
            </div>
          </div>
          <div className="flex-1">
            <AgentFlowTree executions={executions} />
          </div>

          {/* Execution Summary Bar */}
          <div className="px-4 py-3 bg-white border-t border-gray-200">
            <div className="grid grid-cols-4 gap-2 text-center">
              <div>
                <div className="text-base font-bold text-[#86BC25]">{completedCount}</div>
                <div className="text-[10px] text-gray-400">Completed</div>
              </div>
              <div>
                <div className="text-base font-bold text-[#0076A8]">{runningCount}</div>
                <div className="text-[10px] text-gray-400">Active</div>
              </div>
              <div>
                <div className="text-base font-bold text-gray-700">{totalTokens.toLocaleString()}</div>
                <div className="text-[10px] text-gray-400">Tokens</div>
              </div>
              <div>
                <div className="text-base font-bold text-gray-700">{(totalDuration / 1000).toFixed(1)}s</div>
                <div className="text-[10px] text-gray-400">Duration</div>
              </div>
            </div>
          </div>
        </div>

        {/* ---- RIGHT: Execution Timeline Log ---- */}
        {showTimeline && (
          <div className="w-[300px] xl:w-[340px] border-l border-gray-200 bg-white flex flex-col">
            <ExecutionTimeline events={timeline} isRunning={isRunning} />
          </div>
        )}
      </div>
    </div>
  );
}
