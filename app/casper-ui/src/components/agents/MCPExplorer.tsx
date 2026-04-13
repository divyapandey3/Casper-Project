import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plug, Play, CheckCircle, XCircle, Loader2, ChevronDown, ChevronRight, Zap, Database, Server, Activity, DollarSign, FileText, Radio, Clock } from 'lucide-react';

interface MCPTool {
  name: string;
  description: string;
}

interface AgentTraceStep {
  step: string;
  status: string;
  tool?: string;
  result?: string;
  durationMs?: number;
  timestamp?: string;
}

interface PricingAnalysis {
  agent: string;
  version: string;
  transport: string;
  mcpServer: string;
  durationMs: number;
  dataSource: string;
  sapSystem: string;
  overallStatus: string;
  rootCauses: Array<{ type: string; severity: string; detail: string; count?: number; blockedRevenue?: number }>;
  pricingSummary: { totalConditions: number; expiredConditions: number; zeroAmountConditions: number; conditionTypes: Record<string, { count: number }> };
  orderSummary: { totalOrders: number; stuckOrders: number; blockedRevenue: number; currency: string };
  itemSummary: { totalItems: number; itemsWithPricingIssues: number };
  idocCorrelation: { totalIdocs: number; failedIdocs: number; orderRelatedIdocs: number };
  recommendation: { overallRecommendation: string; estimatedResolutionTime: string; actions: Array<{ priority: number; action: string; detail: string; effort: string; risk: string; automatable: boolean }> };
  agentTrace: AgentTraceStep[];
}

export function MCPExplorer() {
  const navigate = useNavigate();
  const [tools, setTools] = useState<MCPTool[]>([]);
  const [loadingTools, setLoadingTools] = useState(true);
  const [analysis, setAnalysis] = useState<PricingAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [expandedTool, setExpandedTool] = useState<string | null>(null);
  const [toolResult, setToolResult] = useState<Record<string, any>>({});
  const [runningTool, setRunningTool] = useState<string | null>(null);
  const [activeTraceStep, setActiveTraceStep] = useState(-1);

  // Fetch MCP tools on mount
  useEffect(() => {
    async function fetchTools() {
      try {
        const res = await fetch('/api/pricing/listMCPTools()');
        const data = await res.json();
        const parsed = JSON.parse(data.value || '{}');
        setTools(parsed.tools || []);
      } catch (e) {
        console.error('Failed to fetch MCP tools:', e);
      }
      setLoadingTools(false);
    }
    fetchTools();
  }, []);

  async function runPricingAnalysis() {
    setAnalyzing(true);
    setAnalysis(null);
    setActiveTraceStep(0);

    try {
      const res = await fetch('/api/pricing/analyzePricing()');
      const data = await res.json();
      const parsed = JSON.parse(data.value || '{}');
      setAnalysis(parsed);

      // Animate trace steps
      if (parsed.agentTrace) {
        for (let i = 0; i < parsed.agentTrace.length; i++) {
          setActiveTraceStep(i);
          await new Promise(r => setTimeout(r, 200));
        }
      }
    } catch (e) {
      console.error('Pricing analysis failed:', e);
    }
    setAnalyzing(false);
  }

  async function runTool(toolName: string) {
    setRunningTool(toolName);
    try {
      const res = await fetch(`/api/pricing/callMCPTool(toolName='${toolName}',args='${encodeURIComponent('{}')}')`);
      const data = await res.json();
      const parsed = JSON.parse(data.value || '{}');
      setToolResult(prev => ({ ...prev, [toolName]: parsed }));
    } catch (e) {
      setToolResult(prev => ({ ...prev, [toolName]: { error: String(e) } }));
    }
    setRunningTool(null);
  }

  const statusColor = (status: string) => {
    if (status === 'Red' || status === 'critical' || status === 'high') return 'text-red-600 bg-red-50 border-red-200';
    if (status === 'Amber' || status === 'medium') return 'text-amber-600 bg-amber-50 border-amber-200';
    return 'text-emerald-600 bg-emerald-50 border-emerald-200';
  };

  return (
    <div className="p-8 space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/dashboard')} className="p-2 hover:bg-gray-100 rounded-lg">
            <ArrowLeft className="h-5 w-5 text-gray-500" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-[#000000] flex items-center gap-2">
              <Plug className="h-6 w-6 text-[#0076A8]" />
              MCP Agent Explorer
            </h1>
            <p className="text-sm text-[#75787B] mt-1">
              Model Context Protocol — SAP S/4HANA tools powered by ADT Data Preview
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-full">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-xs font-medium text-emerald-700">SAP Connected (LIVE)</span>
          </div>
        </div>
      </div>

      {/* MCP Server Info Banner */}
      <div className="bg-gradient-to-r from-[#0076A8] to-[#005C84] rounded-xl p-5 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Server className="h-8 w-8 opacity-80" />
            <div>
              <div className="font-bold text-lg">sap-adt-mcp-server v1.0.0</div>
              <div className="text-sm opacity-80">Custom MCP Server wrapping SAP ADT Data Preview freestyle SQL</div>
            </div>
          </div>
          <div className="flex items-center gap-6 text-sm">
            <div className="text-center">
              <div className="text-2xl font-bold">{tools.length}</div>
              <div className="text-xs opacity-70">MCP Tools</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">8</div>
              <div className="text-xs opacity-70">SAP Tables</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-bold">In-Memory</div>
              <div className="text-xs opacity-70">Transport</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Column 1: MCP Tools */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-[#000000] flex items-center gap-2">
            <Database className="h-5 w-5 text-[#0076A8]" />
            Available MCP Tools
          </h2>

          {loadingTools ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-[#0076A8]" />
            </div>
          ) : (
            <div className="space-y-2">
              {tools.map(tool => {
                const isExpanded = expandedTool === tool.name;
                const hasResult = toolResult[tool.name];
                const isRunning = runningTool === tool.name;
                const icon = tool.name.includes('pricing') ? DollarSign
                  : tool.name.includes('sales') || tool.name.includes('order') ? FileText
                  : tool.name.includes('idoc') ? Activity
                  : tool.name.includes('connection') || tool.name.includes('system') ? Server
                  : Database;
                const Icon = icon;

                return (
                  <div key={tool.name} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                    <div
                      className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50"
                      onClick={() => setExpandedTool(isExpanded ? null : tool.name)}
                    >
                      <Icon className="h-4 w-4 text-[#0076A8] flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-mono font-medium text-gray-800 truncate">{tool.name}</div>
                        <div className="text-xs text-gray-500 truncate">{tool.description.substring(0, 80)}...</div>
                      </div>
                      {isExpanded ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                    </div>

                    {isExpanded && (
                      <div className="border-t border-gray-100 px-4 py-3 bg-gray-50">
                        <p className="text-xs text-gray-600 mb-3">{tool.description}</p>
                        <button
                          onClick={() => runTool(tool.name)}
                          disabled={isRunning}
                          className="flex items-center gap-2 px-3 py-1.5 bg-[#0076A8] text-white rounded-md text-xs font-medium hover:bg-[#005C84] disabled:opacity-50"
                        >
                          {isRunning ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
                          {isRunning ? 'Running...' : 'Execute Tool'}
                        </button>

                        {hasResult && (
                          <div className="mt-3 bg-white rounded-md border border-gray-200 p-3 max-h-48 overflow-auto">
                            <pre className="text-[10px] text-gray-700 whitespace-pre-wrap">
                              {JSON.stringify(hasResult, null, 2).substring(0, 2000)}
                              {JSON.stringify(hasResult, null, 2).length > 2000 ? '\n... (truncated)' : ''}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Column 2: Pricing Agent Analysis */}
        <div className="xl:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#000000] flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-[#86BC25]" />
              Pricing Agent — MCP-Powered Analysis
            </h2>
            <button
              onClick={runPricingAnalysis}
              disabled={analyzing}
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#86BC25] to-[#6B9E1E] text-white rounded-lg text-sm font-semibold hover:shadow-lg transition-all disabled:opacity-50"
            >
              {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              {analyzing ? 'Analyzing...' : 'Run Pricing Analysis'}
            </button>
          </div>

          {!analysis && !analyzing && (
            <div className="bg-white rounded-xl border border-dashed border-gray-300 p-12 text-center">
              <DollarSign className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-sm">Click "Run Pricing Analysis" to invoke the MCP-powered pricing agent</p>
              <p className="text-gray-400 text-xs mt-2">The agent will call 4 MCP tools against live SAP data and perform cross-reference analysis</p>
            </div>
          )}

          {analyzing && !analysis && (
            <div className="bg-white rounded-xl border border-blue-200 p-8">
              <div className="flex items-center gap-3 mb-4">
                <Loader2 className="h-5 w-5 animate-spin text-[#0076A8]" />
                <span className="text-sm font-medium text-[#0076A8]">Pricing Agent executing MCP tool chain...</span>
              </div>
              <div className="space-y-2">
                {['Connecting to SAP MCP Server', 'Reading KONP (pricing conditions)', 'Reading VBAK (sales orders)', 'Reading VBAP (order items)', 'Reading EDIDC (IDocs)', 'Cross-referencing data', 'Generating recommendation'].map((step, i) => (
                  <div key={i} className={`flex items-center gap-2 text-xs ${i <= activeTraceStep ? 'text-emerald-600' : 'text-gray-400'}`}>
                    {i < activeTraceStep ? <CheckCircle className="h-3.5 w-3.5" /> : i === activeTraceStep ? <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" /> : <div className="h-3.5 w-3.5 rounded-full border border-gray-300" />}
                    {step}
                  </div>
                ))}
              </div>
            </div>
          )}

          {analysis && (
            <div className="space-y-4">
              {/* Status Banner */}
              <div className={`rounded-xl border-2 p-5 ${
                analysis.overallStatus === 'Red' ? 'border-red-300 bg-red-50' :
                analysis.overallStatus === 'Amber' ? 'border-amber-300 bg-amber-50' :
                'border-emerald-300 bg-emerald-50'
              }`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${
                      analysis.overallStatus === 'Red' ? 'bg-red-500' :
                      analysis.overallStatus === 'Amber' ? 'bg-amber-500' : 'bg-emerald-500'
                    }`} />
                    <span className="font-bold text-lg">Overall: {analysis.overallStatus}</span>
                    <span className="text-sm text-gray-600">|</span>
                    <span className="text-sm text-gray-600">{analysis.rootCauses.length} root causes identified</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    <span className="flex items-center gap-1"><Radio className="h-3 w-3" /> {analysis.dataSource.toUpperCase()}</span>
                    <span className="flex items-center gap-1"><Server className="h-3 w-3" /> {analysis.sapSystem}</span>
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {analysis.durationMs}ms</span>
                    <span className="flex items-center gap-1"><Plug className="h-3 w-3" /> MCP ({analysis.transport})</span>
                  </div>
                </div>
              </div>

              {/* Data Summary Cards */}
              <div className="grid grid-cols-4 gap-3">
                <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
                  <div className="text-2xl font-bold text-[#0076A8]">{analysis.pricingSummary.totalConditions}</div>
                  <div className="text-xs text-gray-500 mt-1">Pricing Conditions</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">KONP via MCP</div>
                </div>
                <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
                  <div className="text-2xl font-bold text-[#86BC25]">{analysis.orderSummary.totalOrders}</div>
                  <div className="text-xs text-gray-500 mt-1">Sales Orders</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">VBAK via MCP</div>
                </div>
                <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
                  <div className="text-2xl font-bold text-amber-600">{analysis.orderSummary.stuckOrders}</div>
                  <div className="text-xs text-gray-500 mt-1">Stuck Orders</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">Blocked/Rejected</div>
                </div>
                <div className="bg-white rounded-lg border border-gray-200 p-4 text-center">
                  <div className="text-2xl font-bold text-red-600">{analysis.itemSummary.itemsWithPricingIssues}</div>
                  <div className="text-xs text-gray-500 mt-1">Items w/o Pricing</div>
                  <div className="text-[10px] text-gray-400 mt-0.5">VBAP zero net price</div>
                </div>
              </div>

              {/* Root Causes */}
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
                  <h3 className="font-semibold text-sm text-gray-800">Root Causes</h3>
                </div>
                <div className="divide-y divide-gray-100">
                  {analysis.rootCauses.map((rc, i) => (
                    <div key={i} className="px-5 py-3 flex items-start gap-3">
                      <div className={`mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusColor(rc.severity)}`}>
                        {rc.severity.toUpperCase()}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-gray-800">{rc.type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</div>
                        <div className="text-xs text-gray-500 mt-0.5">{rc.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommendations */}
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-3 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                  <h3 className="font-semibold text-sm text-gray-800">Recommended Actions</h3>
                  <span className="text-xs text-gray-500">Est. time: {analysis.recommendation.estimatedResolutionTime}</span>
                </div>
                <div className="divide-y divide-gray-100">
                  {analysis.recommendation.actions.map((action, i) => (
                    <div key={i} className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-6 h-6 rounded-full bg-[#0076A8] text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                          {action.priority}
                        </div>
                        <div className="flex-1">
                          <div className="text-sm font-medium text-gray-800">{action.action}</div>
                          <div className="text-xs text-gray-500 mt-0.5">{action.detail}</div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">{action.effort}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full ${action.risk === 'Low' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{action.risk} risk</span>
                          {action.automatable && <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">Automatable</span>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Agent Trace */}
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
                  <h3 className="font-semibold text-sm text-gray-800">Agent Execution Trace (MCP Tool Chain)</h3>
                </div>
                <div className="px-5 py-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    {analysis.agentTrace.filter(t => t.tool || t.step === 'start' || t.step === 'complete').map((t, i) => (
                      <div key={i} className="flex items-center gap-1">
                        {i > 0 && <div className="w-4 h-px bg-gray-300" />}
                        <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                          t.status === 'success' || t.status === 'complete' ? 'bg-emerald-100 text-emerald-700' :
                          t.status === 'running' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                        }`}>
                          {t.status === 'success' || t.status === 'complete' ? <CheckCircle className="h-3 w-3" /> : <Zap className="h-3 w-3" />}
                          {t.tool || t.step}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 text-xs text-gray-400">
                    Total: {analysis.durationMs}ms | MCP Server: {analysis.mcpServer} | Transport: {analysis.transport}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
