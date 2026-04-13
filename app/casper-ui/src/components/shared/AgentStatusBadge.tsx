import type { AgentStatus } from '../../types';
import { Loader2, CheckCircle2, XCircle, Clock, Pause, Ban } from 'lucide-react';

interface AgentStatusBadgeProps {
  status: AgentStatus;
  showLabel?: boolean;
}

const statusConfig: Record<AgentStatus, {
  icon: typeof Loader2;
  color: string;
  bgColor: string;
  label: string;
  animate?: boolean;
}> = {
  Queued: { icon: Clock, color: 'text-gray-400', bgColor: 'bg-gray-100', label: 'Queued' },
  Running: { icon: Loader2, color: 'text-blue-500', bgColor: 'bg-blue-50', label: 'Running', animate: true },
  Success: { icon: CheckCircle2, color: 'text-emerald-500', bgColor: 'bg-emerald-50', label: 'Complete' },
  Failed: { icon: XCircle, color: 'text-red-500', bgColor: 'bg-red-50', label: 'Failed' },
  Waiting: { icon: Pause, color: 'text-amber-500', bgColor: 'bg-amber-50', label: 'Waiting' },
  Cancelled: { icon: Ban, color: 'text-gray-400', bgColor: 'bg-gray-50', label: 'Cancelled' }
};

export function AgentStatusBadge({ status, showLabel = true }: AgentStatusBadgeProps) {
  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${config.bgColor} ${config.color}`}>
      <Icon className={`h-3 w-3 ${config.animate ? 'animate-spin' : ''}`} />
      {showLabel && config.label}
    </span>
  );
}
