import {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Zap,
  ExternalLink,
  Info,
  X,
} from 'lucide-react';

/* ============================================================
   Types
   ============================================================ */

export type ToastType =
  | 'agent_complete'
  | 'incident_new'
  | 'sre_alert'
  | 'servicenow'
  | 'info';

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message: string;
  timestamp: Date;
  /** milliseconds before auto-dismiss (default 5000) */
  duration?: number;
}

type AddToastPayload = Omit<Toast, 'id' | 'timestamp'>;

/* ============================================================
   Appearance config per toast type
   ============================================================ */

const toastConfig: Record<
  ToastType,
  {
    icon: typeof CheckCircle2;
    borderColor: string;   // Tailwind arbitrary-value left-border
    iconColor: string;     // Tailwind text color
    progressColor: string; // Tailwind bg color for progress bar
  }
> = {
  agent_complete: {
    icon: CheckCircle2,
    borderColor: 'border-l-[#86BC25]',
    iconColor: 'text-[#86BC25]',
    progressColor: 'bg-[#86BC25]',
  },
  incident_new: {
    icon: AlertTriangle,
    borderColor: 'border-l-red-500',
    iconColor: 'text-red-500',
    progressColor: 'bg-red-500',
  },
  sre_alert: {
    icon: Zap,
    borderColor: 'border-l-orange-500',
    iconColor: 'text-orange-500',
    progressColor: 'bg-orange-500',
  },
  servicenow: {
    icon: ExternalLink,
    borderColor: 'border-l-[#0076A8]',
    iconColor: 'text-[#0076A8]',
    progressColor: 'bg-[#0076A8]',
  },
  info: {
    icon: Info,
    borderColor: 'border-l-gray-400',
    iconColor: 'text-gray-400',
    progressColor: 'bg-gray-400',
  },
};

/* ============================================================
   Reducer
   ============================================================ */

const MAX_VISIBLE = 4;

type Action =
  | { type: 'ADD'; toast: Toast }
  | { type: 'REMOVE'; id: string };

function toastReducer(state: Toast[], action: Action): Toast[] {
  switch (action.type) {
    case 'ADD': {
      const next = [...state, action.toast];
      // Trim oldest if over max
      return next.length > MAX_VISIBLE ? next.slice(next.length - MAX_VISIBLE) : next;
    }
    case 'REMOVE':
      return state.filter((t) => t.id !== action.id);
    default:
      return state;
  }
}

/* ============================================================
   Context
   ============================================================ */

interface ToastContextValue {
  toasts: Toast[];
  addToast: (payload: AddToastPayload) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/* ============================================================
   Provider
   ============================================================ */

let _counter = 0;
function uid(): string {
  return `toast-${Date.now()}-${++_counter}`;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, dispatch] = useReducer(toastReducer, []);

  const addToast = useCallback((payload: AddToastPayload) => {
    const toast: Toast = {
      ...payload,
      id: uid(),
      timestamp: new Date(),
    };
    dispatch({ type: 'ADD', toast });
  }, []);

  const removeToast = useCallback((id: string) => {
    dispatch({ type: 'REMOVE', id });
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast }}>
      {children}
      <ToastContainer />
    </ToastContext.Provider>
  );
}

/* ============================================================
   Hook
   ============================================================ */

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a <ToastProvider>');
  return { addToast: ctx.addToast };
}

/* ============================================================
   Single toast card
   ============================================================ */

function ToastCard({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  const config = toastConfig[toast.type];
  const Icon = config.icon;
  const duration = toast.duration ?? 5000;

  // Auto-dismiss
  useEffect(() => {
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [duration, onClose]);

  // Progress bar animation — we drive width from 100% to 0% via a ref
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Trigger reflow then animate
    const bar = barRef.current;
    if (!bar) return;
    // Start at full width
    bar.style.width = '100%';
    // Force layout so the browser registers the starting value
    bar.getBoundingClientRect();
    // Transition to 0
    bar.style.transition = `width ${duration}ms linear`;
    bar.style.width = '0%';
  }, [duration]);

  const timeStr = toast.timestamp.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div
      className={`
        relative overflow-hidden
        w-80 bg-[#1D1D1B] text-white rounded-lg shadow-2xl
        border-l-4 ${config.borderColor}
        animate-[slideInRight_300ms_ease-out_forwards]
      `}
    >
      {/* Body */}
      <div className="flex items-start gap-3 p-3 pr-8">
        <Icon className={`h-5 w-5 mt-0.5 shrink-0 ${config.iconColor}`} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold leading-tight truncate">{toast.title}</p>
          <p className="text-xs text-gray-300 mt-0.5 line-clamp-2">{toast.message}</p>
          <p className="text-[10px] text-gray-500 mt-1">{timeStr}</p>
        </div>
      </div>

      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-2 right-2 text-gray-500 hover:text-white transition-colors cursor-pointer"
        aria-label="Dismiss toast"
      >
        <X className="h-3.5 w-3.5" />
      </button>

      {/* Progress bar */}
      <div className="h-[2px] w-full bg-white/10">
        <div ref={barRef} className={`h-full ${config.progressColor}`} />
      </div>
    </div>
  );
}

/* ============================================================
   Container (bottom-right)
   ============================================================ */

export function ToastContainer() {
  const ctx = useContext(ToastContext);
  if (!ctx) return null;
  const { toasts, removeToast } = ctx;

  return (
    <div className="fixed bottom-4 right-4 z-[9999] flex flex-col-reverse gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto">
          <ToastCard toast={t} onClose={() => removeToast(t.id)} />
        </div>
      ))}
    </div>
  );
}
