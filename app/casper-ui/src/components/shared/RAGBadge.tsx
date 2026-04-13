import type { RAGStatus } from '../../types';

interface RAGBadgeProps {
  status: RAGStatus;
  size?: 'sm' | 'md' | 'lg';
  pulse?: boolean;
  label?: string;
}

const colorMap: Record<RAGStatus, { bg: string; ring: string; text: string }> = {
  Red: { bg: 'bg-red-500', ring: 'ring-red-400', text: 'text-red-700' },
  Amber: { bg: 'bg-amber-500', ring: 'ring-amber-400', text: 'text-amber-700' },
  Green: { bg: 'bg-emerald-500', ring: 'ring-emerald-400', text: 'text-emerald-700' }
};

const sizeMap = {
  sm: 'h-3 w-3',
  md: 'h-4 w-4',
  lg: 'h-5 w-5'
};

export function RAGBadge({ status, size = 'md', pulse = false, label }: RAGBadgeProps) {
  const colors = colorMap[status];

  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="relative flex">
        <span className={`${sizeMap[size]} rounded-full ${colors.bg}`} />
        {pulse && (status === 'Red' || status === 'Amber') && (
          <span className={`absolute inset-0 rounded-full ${colors.bg} opacity-75 animate-ping`} />
        )}
      </span>
      {label && <span className={`text-sm font-medium ${colors.text}`}>{label}</span>}
    </span>
  );
}
