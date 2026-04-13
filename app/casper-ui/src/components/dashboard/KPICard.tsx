import { useState } from 'react';
import { Search, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { RAGBadge } from '../shared/RAGBadge';
import type { KPIValue } from '../../types';

interface KPICardProps {
  kpi: KPIValue;
  onDrillDown: () => void;
}

export function KPICard({ kpi, onDrillDown }: KPICardProps) {
  const [hovered, setHovered] = useState(false);
  const isActionable = kpi.ragStatus !== 'Green';

  const TrendIcon = kpi.trend === 'Degrading' ? TrendingDown :
                    kpi.trend === 'Improving' ? TrendingUp : Minus;

  const trendColor = kpi.trend === 'Degrading' ? 'text-red-500' :
                     kpi.trend === 'Improving' ? 'text-emerald-500' : 'text-gray-400';

  const formattedValue = kpi.unit === 'EUR'
    ? `${(kpi.currentValue / 1000000).toFixed(1)}M`
    : kpi.unit === '%'
    ? `${kpi.currentValue}%`
    : kpi.currentValue.toLocaleString();

  return (
    <div
      className={`relative px-4 py-3 transition-all duration-200 ${
        isActionable ? 'cursor-pointer hover:bg-gray-50' : ''
      }`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={isActionable ? onDrillDown : undefined}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <RAGBadge status={kpi.ragStatus} pulse={kpi.ragStatus === 'Red'} />
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{kpi.kpiName}</p>
            {kpi.description && hovered && (
              <p className="text-xs text-gray-500 truncate mt-0.5">{kpi.description}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Sparkline (simplified) */}
          <div className="hidden sm:flex items-end gap-px h-6">
            {kpi.trendData.slice(-8).map((val, i) => {
              const max = Math.max(...kpi.trendData);
              const min = Math.min(...kpi.trendData);
              const range = max - min || 1;
              const height = Math.max(4, ((val - min) / range) * 24);
              const isLast = i === kpi.trendData.slice(-8).length - 1;
              return (
                <div
                  key={i}
                  className={`w-1 rounded-sm transition-all ${
                    isLast
                      ? kpi.ragStatus === 'Red' ? 'bg-red-500' :
                        kpi.ragStatus === 'Amber' ? 'bg-amber-500' : 'bg-emerald-500'
                      : 'bg-gray-300'
                  }`}
                  style={{ height: `${height}px` }}
                />
              );
            })}
          </div>

          {/* Value */}
          <div className="text-right">
            <span className={`text-lg font-bold ${
              kpi.ragStatus === 'Red' ? 'text-red-600' :
              kpi.ragStatus === 'Amber' ? 'text-amber-600' : 'text-gray-900'
            }`}>
              {formattedValue}
            </span>
            <span className="text-xs text-gray-400 ml-1">{kpi.unit !== 'EUR' && kpi.unit !== '%' ? kpi.unit : ''}</span>
          </div>

          {/* Trend */}
          <TrendIcon className={`h-4 w-4 ${trendColor}`} />

          {/* Drill-down button (visible on hover for Red/Amber) */}
          {isActionable && hovered && (
            <button
              onClick={(e) => { e.stopPropagation(); onDrillDown(); }}
              className="flex items-center gap-1 px-2 py-1 bg-blue-600 text-white text-xs font-medium rounded-md hover:bg-blue-700 transition-colors"
            >
              <Search className="h-3 w-3" />
              Investigate
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
