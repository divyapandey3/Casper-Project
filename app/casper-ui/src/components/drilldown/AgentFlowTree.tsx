import { useMemo, useCallback, useEffect, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  Position,
  MarkerType,
  Handle
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Loader2, CheckCircle2, XCircle, Clock, Pause, Zap, Database, Brain, Search, Send, Shield, FileText, BarChart3, AlertTriangle } from 'lucide-react';
import type { AgentExecution, AgentStatus } from '../../types';

// ============================================================
// TYPES
// ============================================================

export interface AgentStep {
  id: string;
  label: string;
  status: 'pending' | 'active' | 'done' | 'error';
  detail?: string;
  icon?: 'tool' | 'llm' | 'search' | 'sap' | 'send' | 'check' | 'data' | 'analysis';
  durationMs?: number;
}

export interface EnrichedExecution extends AgentExecution {
  steps?: AgentStep[];
  currentStep?: string;
  finding?: string;
  progress?: number; // 0-100
}

interface AgentFlowTreeProps {
  executions: EnrichedExecution[];
  activeExecutionId?: string;
}

// ============================================================
// CUSTOM NODE — Rich Agent Node
// ============================================================

const stepIconMap = {
  tool: Zap,
  llm: Brain,
  search: Search,
  sap: Database,
  send: Send,
  check: Shield,
  data: FileText,
  analysis: BarChart3,
};

function AgentNode({ data }: { data: {
  label: string;
  status: AgentStatus;
  agentId: string;
  duration?: number;
  steps?: AgentStep[];
  currentStep?: string;
  finding?: string;
  progress?: number;
  llmModel?: string;
  tokensUsed?: number;
  isOrchestrator?: boolean;
}}) {

  const statusStyles: Record<AgentStatus, { border: string; bg: string; glow: string; text: string }> = {
    Queued:    { border: 'border-gray-300', bg: 'bg-gray-50',     glow: '',                                            text: 'text-gray-400' },
    Running:   { border: 'border-blue-500', bg: 'bg-gradient-to-br from-blue-50 to-indigo-50', glow: 'shadow-[0_0_20px_rgba(59,130,246,0.35)]', text: 'text-blue-600' },
    Success:   { border: 'border-emerald-500', bg: 'bg-gradient-to-br from-emerald-50 to-green-50', glow: '', text: 'text-emerald-600' },
    Failed:    { border: 'border-red-500',  bg: 'bg-gradient-to-br from-red-50 to-rose-50', glow: '', text: 'text-red-600' },
    Waiting:   { border: 'border-amber-500', bg: 'bg-gradient-to-br from-amber-50 to-yellow-50', glow: 'shadow-[0_0_15px_rgba(245,158,11,0.3)]', text: 'text-amber-600' },
    Cancelled: { border: 'border-gray-300', bg: 'bg-gray-50',     glow: '',                                            text: 'text-gray-400' },
  };

  const style = statusStyles[data.status];
  const StatusIcon = data.status === 'Running' ? Loader2
    : data.status === 'Success' ? CheckCircle2
    : data.status === 'Failed' ? XCircle
    : data.status === 'Waiting' ? Pause
    : Clock;

  return (
    <div className={`relative rounded-xl border-2 transition-all duration-700 ${style.border} ${style.bg} ${style.glow} ${data.isOrchestrator ? 'min-w-[220px]' : 'min-w-[200px]'}`}>
      {/* Handles */}
      <Handle type="target" position={Position.Top} id="target" className="!bg-gray-400 !w-2 !h-2 !border-0" />
      <Handle type="source" position={Position.Bottom} id="source" className="!bg-gray-400 !w-2 !h-2 !border-0" />

      {/* Pulse ring for Running */}
      {data.status === 'Running' && (
        <>
          <div className="absolute -inset-[3px] rounded-xl border-2 border-blue-400 animate-[ping_2s_ease-in-out_infinite] opacity-20" />
          <div className="absolute -inset-[1px] rounded-xl border border-blue-300 animate-[pulse_1.5s_ease-in-out_infinite] opacity-40" />
        </>
      )}

      {/* Header */}
      <div className={`relative z-10 flex items-center gap-2 px-3 py-2.5 ${data.steps?.length ? 'border-b border-gray-200/60' : ''}`}>
        <StatusIcon className={`h-4 w-4 flex-shrink-0 ${style.text} ${data.status === 'Running' ? 'animate-spin' : ''}`} />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-gray-900 truncate">{data.label}</div>
          <div className="text-[10px] text-gray-400 font-mono">{data.agentId}</div>
        </div>
        {data.duration != null && data.duration > 0 && (
          <div className="text-[10px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded font-mono">
            {(data.duration / 1000).toFixed(1)}s
          </div>
        )}
      </div>

      {/* Progress bar for Running */}
      {data.status === 'Running' && data.progress != null && (
        <div className="h-1 bg-gray-200/50">
          <div
            className="h-full bg-blue-500 transition-all duration-1000 ease-out rounded-r"
            style={{ width: `${data.progress}%` }}
          />
        </div>
      )}

      {/* Steps — tool calls within the agent */}
      {data.steps && data.steps.length > 0 && (
        <div className="relative z-10 px-3 py-2 space-y-1.5">
          {data.steps.map((step) => {
            const StepIcon = stepIconMap[step.icon || 'tool'] || Zap;
            const isActive = step.status === 'active';
            const isDone = step.status === 'done';
            const isError = step.status === 'error';

            return (
              <div key={step.id}
                className={`flex items-center gap-2 py-1 px-2 rounded-md text-[11px] transition-all duration-500
                  ${isActive ? 'bg-blue-100/80 text-blue-800 font-medium' : ''}
                  ${isDone ? 'text-emerald-700' : ''}
                  ${isError ? 'text-red-700 bg-red-50' : ''}
                  ${step.status === 'pending' ? 'text-gray-400' : ''}
                `}
              >
                {isActive ? (
                  <Loader2 className="h-3 w-3 animate-spin text-blue-500 flex-shrink-0" />
                ) : isDone ? (
                  <CheckCircle2 className="h-3 w-3 text-emerald-500 flex-shrink-0" />
                ) : isError ? (
                  <XCircle className="h-3 w-3 text-red-500 flex-shrink-0" />
                ) : (
                  <StepIcon className="h-3 w-3 text-gray-300 flex-shrink-0" />
                )}
                <span className="truncate">{step.label}</span>
                {step.durationMs != null && isDone && (
                  <span className="ml-auto text-[9px] text-gray-400 font-mono flex-shrink-0">{step.durationMs}ms</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Finding summary — appears when agent completes */}
      {data.finding && data.status === 'Success' && (
        <div className="relative z-10 px-3 py-2 border-t border-emerald-200/60">
          <div className="text-[10px] text-emerald-600 font-medium mb-0.5">FINDING</div>
          <div className="text-[11px] text-emerald-800 leading-tight">{data.finding}</div>
        </div>
      )}

      {/* LLM Model badge */}
      {data.llmModel && (data.status === 'Running' || data.status === 'Success') && (
        <div className="relative z-10 px-3 py-1.5 border-t border-gray-200/40 flex items-center gap-2">
          <Brain className="h-3 w-3 text-purple-400" />
          <span className="text-[10px] text-purple-500 font-mono">{data.llmModel}</span>
          {data.tokensUsed ? (
            <span className="text-[10px] text-gray-400 ml-auto font-mono">{data.tokensUsed} tok</span>
          ) : null}
        </div>
      )}
    </div>
  );
}

const nodeTypes = { agentNode: AgentNode };

// ============================================================
// MAIN COMPONENT
// ============================================================

export function AgentFlowTree({ executions, activeExecutionId }: AgentFlowTreeProps) {
  const { nodes: initialNodes, edges: initialEdges } = useMemo(
    () => buildFlowGraph(executions, activeExecutionId),
    [executions, activeExecutionId]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    const { nodes: newNodes, edges: newEdges } = buildFlowGraph(executions, activeExecutionId);
    setNodes(newNodes);
    setEdges(newEdges);
  }, [executions, activeExecutionId, setNodes, setEdges]);

  return (
    <div className="h-full w-full min-h-[500px]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.4, maxZoom: 1 }}
        proOptions={{ hideAttribution: true }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        minZoom={0.3}
        maxZoom={1.5}
      >
        <Background color="#e2e8f0" gap={24} size={1} />
        <Controls showInteractive={false} position="bottom-left" />
        <MiniMap
          nodeColor={(node) => {
            const s = (node.data as { status: AgentStatus }).status;
            return s === 'Running' ? '#3b82f6'
              : s === 'Success' ? '#10b981'
              : s === 'Failed'  ? '#ef4444'
              : s === 'Waiting' ? '#f59e0b'
              : '#d1d5db';
          }}
          maskColor="rgba(248,250,252,0.85)"
          pannable
          zoomable
          style={{ border: '1px solid #e2e8f0', borderRadius: 8 }}
        />
      </ReactFlow>
    </div>
  );
}

// ============================================================
// LAYOUT ENGINE — Builds the DAG from executions
// ============================================================

function buildFlowGraph(
  executions: EnrichedExecution[],
  activeExecutionId?: string
): { nodes: Node[]; edges: Edge[] } {

  if (!executions.length) {
    return {
      nodes: [{
        id: 'empty',
        type: 'agentNode',
        position: { x: 200, y: 50 },
        data: {
          label: 'Casper Orchestrator',
          status: 'Queued' as AgentStatus,
          agentId: 'orchestrator',
          isOrchestrator: true,
        },
      }],
      edges: []
    };
  }

  const nodes: Node[] = [];
  const edges: Edge[] = [];

  // Separate orchestrator (root) from child agents
  const roots = executions.filter(e => !e.parentExecution_ID);
  const childMap = new Map<string, EnrichedExecution[]>();
  executions.forEach(e => {
    if (e.parentExecution_ID) {
      const children = childMap.get(e.parentExecution_ID) || [];
      children.push(e);
      childMap.set(e.parentExecution_ID, children);
    }
  });

  const VERTICAL_GAP = 200;
  const HORIZONTAL_GAP = 260;

  roots.forEach((root, ri) => {
    const children = childMap.get(root.ID) || [];
    const totalWidth = Math.max(1, children.length) * HORIZONTAL_GAP;
    const rootX = totalWidth / 2;

    // Root node (Orchestrator)
    nodes.push({
      id: root.ID,
      type: 'agentNode',
      position: { x: rootX - 110, y: ri * (VERTICAL_GAP * 3) },
      data: {
        label: root.agentName,
        status: root.status,
        agentId: root.agentId,
        duration: root.durationMs,
        steps: root.steps,
        currentStep: root.currentStep,
        finding: root.finding,
        progress: root.progress,
        isOrchestrator: true,
      },
    });

    // Level 1 children (Triage, Domain Agents, KPI Analyst)
    children.forEach((child, ci) => {
      const cx = ci * HORIZONTAL_GAP;
      const cy = (ri * (VERTICAL_GAP * 3)) + VERTICAL_GAP;

      nodes.push({
        id: child.ID,
        type: 'agentNode',
        position: { x: cx, y: cy },
        data: {
          label: child.agentName,
          status: child.status,
          agentId: child.agentId,
          duration: child.durationMs,
          steps: child.steps,
          currentStep: child.currentStep,
          finding: child.finding,
          progress: child.progress,
          llmModel: child.llmModel,
          tokensUsed: child.tokensUsed,
        },
      });

      // Edge from root → child
      const edgeIsActive = child.status === 'Running';
      const edgeIsDone = child.status === 'Success';
      const edgeIsFailed = child.status === 'Failed';
      const edgeIsPending = child.status === 'Queued';

      edges.push({
        id: `e-${root.ID}-${child.ID}`,
        source: root.ID,
        target: child.ID,
        sourceHandle: 'source',
        targetHandle: 'target',
        type: 'smoothstep',
        animated: edgeIsActive,
        style: {
          stroke: edgeIsActive ? '#3b82f6'
            : edgeIsDone ? '#10b981'
            : edgeIsFailed ? '#ef4444'
            : '#d1d5db',
          strokeWidth: edgeIsActive ? 3 : edgeIsDone ? 2.5 : 2,
          strokeDasharray: edgeIsPending ? '8 4' : undefined,
          opacity: edgeIsPending ? 0.4 : 1,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: edgeIsActive ? '#3b82f6'
            : edgeIsDone ? '#10b981'
            : edgeIsFailed ? '#ef4444'
            : '#d1d5db',
          width: 16,
          height: 16,
        },
      });

      // Level 2 grandchildren (sub-agents / sub-tasks)
      const grandchildren = childMap.get(child.ID) || [];
      const gcStartX = cx - ((grandchildren.length - 1) * 200) / 2;

      grandchildren.forEach((gc, gci) => {
        const gcx = gcStartX + gci * 200;
        const gcy = cy + VERTICAL_GAP;

        nodes.push({
          id: gc.ID,
          type: 'agentNode',
          position: { x: gcx, y: gcy },
          data: {
            label: gc.agentName,
            status: gc.status,
            agentId: gc.agentId,
            duration: gc.durationMs,
            steps: gc.steps,
            finding: gc.finding,
            progress: gc.progress,
            llmModel: gc.llmModel,
            tokensUsed: gc.tokensUsed,
          },
        });

        const gcActive = gc.status === 'Running';
        const gcDone = gc.status === 'Success';
        const gcPending = gc.status === 'Queued';

        edges.push({
          id: `e-${child.ID}-${gc.ID}`,
          source: child.ID,
          target: gc.ID,
          sourceHandle: 'source',
          targetHandle: 'target',
          type: 'smoothstep',
          animated: gcActive,
          style: {
            stroke: gcActive ? '#3b82f6' : gcDone ? '#10b981' : '#d1d5db',
            strokeWidth: gcActive ? 3 : 2,
            strokeDasharray: gcPending ? '8 4' : undefined,
            opacity: gcPending ? 0.4 : 1,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: gcActive ? '#3b82f6' : gcDone ? '#10b981' : '#d1d5db',
            width: 14,
            height: 14,
          },
        });
      });
    });
  });

  return { nodes, edges };
}
