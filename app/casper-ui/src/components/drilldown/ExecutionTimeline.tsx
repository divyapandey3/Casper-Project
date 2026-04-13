import { useEffect, useRef } from 'react';
import { Zap, Brain, CheckCircle2, AlertTriangle, Play, Search, Send } from 'lucide-react';
import type { TimelineEvent } from './useAgentSimulation';

interface ExecutionTimelineProps {
  events: TimelineEvent[];
  isRunning: boolean;
}

const agentColors: Record<string, string> = {
  'orchestrator':       'border-l-[#86BC25]',  // Deloitte green
  'triage-agent':       'border-l-violet-400',
  'pricing-agent':      'border-l-[#0076A8]',  // Deloitte blue
  'integration-agent':  'border-l-orange-400',
  'kpi-analyst-agent':  'border-l-[#00A3E0]',  // Deloitte cyan
};

const agentDotColors: Record<string, string> = {
  'orchestrator':       'bg-[#86BC25]',
  'triage-agent':       'bg-violet-400',
  'pricing-agent':      'bg-[#0076A8]',
  'integration-agent':  'bg-orange-400',
  'kpi-analyst-agent':  'bg-[#00A3E0]',
};

const typeIcons: Record<string, typeof Zap> = {
  started: Play,
  tool_call: Zap,
  llm_call: Brain,
  finding: Search,
  completed: CheckCircle2,
  error: AlertTriangle,
  waiting: Send,
};

export function ExecutionTimeline({ events, isRunning }: ExecutionTimelineProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to latest event
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [events.length]);

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-2.5 border-b border-gray-200 bg-white flex items-center gap-2">
        <h3 className="text-xs font-semibold text-gray-700 uppercase tracking-wider">Execution Log</h3>
        {isRunning && (
          <span className="flex items-center gap-1 text-[10px] text-[#0076A8] font-medium">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0076A8] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0076A8]"></span>
            </span>
            LIVE
          </span>
        )}
        <span className="ml-auto text-[10px] text-gray-400">{events.length} events</span>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        {events.map((event, idx) => {
          const Icon = typeIcons[event.type] || Zap;
          const borderColor = agentColors[event.agentId] || 'border-l-gray-300';
          const dotColor = agentDotColors[event.agentId] || 'bg-gray-300';
          const isLatest = idx === events.length - 1 && isRunning;

          return (
            <div
              key={event.id}
              className={`relative border-l-2 pl-3 py-1.5 transition-all duration-500
                ${borderColor}
                ${isLatest ? 'bg-blue-50/50 rounded-r-md' : ''}
              `}
            >
              {/* Connector dot */}
              <div className={`absolute -left-[5px] top-3 w-2 h-2 rounded-full ${dotColor} ring-2 ring-white`} />

              <div className="flex items-start gap-2">
                <Icon className={`h-3 w-3 mt-0.5 flex-shrink-0 ${
                  event.type === 'completed' ? 'text-emerald-500'
                  : event.type === 'error' ? 'text-red-500'
                  : event.type === 'started' ? 'text-[#0076A8]'
                  : 'text-gray-400'
                }`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">{event.agentName}</span>
                    <span className="text-[9px] text-gray-300">
                      {event.timestamp.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-700 leading-snug mt-0.5">{event.message}</p>
                  {event.detail && (
                    <p className="text-[10px] text-gray-400 mt-0.5 italic">{event.detail}</p>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {events.length === 0 && (
          <div className="flex items-center justify-center h-full text-gray-400 text-xs">
            Waiting for investigation to start...
          </div>
        )}
      </div>
    </div>
  );
}
