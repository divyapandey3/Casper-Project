import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, AlertCircle, Settings, Shield, Network, Globe, Home, Plug, Receipt, Package, FileText } from 'lucide-react';
import { KPIDashboard } from './components/dashboard/KPIDashboard';
import { DrillDownScreen } from './components/drilldown/DrillDownScreen';
import { BottomUpDrillDown } from './components/drilldown/BottomUpDrillDown';
import { IncidentList } from './components/incidents/IncidentList';
import { AgentMonitor } from './components/agents/AgentMonitor';
import { MCPExplorer } from './components/agents/MCPExplorer';
import { HomePage } from './components/home/HomePage';
import { ExpensePage } from './components/expense/ExpensePage';
import { OrdersPage } from './components/orders/OrdersPage';
import { InvoicesPage } from './components/invoices/InvoicesPage';
import { SplashScreen } from './components/shared/SplashScreen';
import { ToastProvider, ToastContainer, useToast } from './components/shared/ToastNotification';

/**
 * Deloitte brand colors:
 *   Primary Green: #86BC25
 *   Black:         #000000
 *   Blue:          #0076A8
 *   Cyan:          #00A3E0
 *   Teal:          #009A44
 *   Dark:          #1D1D1B
 *   Gray:          #75787B
 */

function Sidebar() {
  const location = useLocation();

  const navItems = [
    { path: '/', label: 'Home', icon: Home },
    { path: '/dashboard', label: 'KPI Dashboard', icon: LayoutDashboard },
    { path: '/incidents', label: 'Incidents', icon: AlertCircle },
    { path: '/agent-monitor', label: 'Agent Monitor', icon: Network },
    { path: '/mcp-explorer', label: 'MCP Explorer', icon: Plug },
    { path: '/orders', label: 'Order Management', icon: Package },
    { path: '/invoices', label: 'Invoice Management', icon: FileText },
    { path: '/expense', label: 'Expense & Reports', icon: Receipt },
    { path: '/ecosystem', label: 'Ecosystem Health', icon: Globe },
    { path: '/assessment', label: 'Readiness', icon: Shield },
    { path: '/admin', label: 'Admin', icon: Settings },
  ];

  return (
    <div className="w-64 bg-[#1D1D1B] text-white flex flex-col">
      {/* Logo — Casper ghost branded */}
      <div className="px-5 py-4 border-b border-gray-800">
        <div className="flex items-center gap-3">
          <img src="/casper-ghost.svg" alt="Casper" className="w-10 h-10 drop-shadow-[0_0_8px_rgba(200,210,255,0.4)]" />
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">Casper</h1>
            <p className="text-[10px] text-gray-500 tracking-wider uppercase">Agentic IT Operations</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4">
        {navItems.map(item => {
          const Icon = item.icon;
          const active = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-6 py-3 text-sm transition-all duration-200 ${
                active
                  ? 'bg-[#86BC25] text-white font-semibold shadow-[inset_3px_0_0_#fff]'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Tenant Selector */}
      <div className="px-6 py-3 border-t border-gray-800">
        <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Tenant</div>
        <div className="text-sm text-white font-medium">Demo Corp.</div>
        <div className="text-xs text-gray-500">PRD-100 | S/4HANA</div>
      </div>

      {/* Status Footer */}
      <div className="px-6 py-3 border-t border-gray-800">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#86BC25] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#86BC25]" />
          </span>
          <span className="text-xs text-gray-400">All Systems Online</span>
        </div>
        <div className="flex items-center justify-between mt-2">
          <div className="text-[10px] text-gray-600">5 Agents Active</div>
          <div className="text-[10px] text-gray-600">v1.0.0</div>
        </div>
      </div>
    </div>
  );
}

function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar />
      <main className="flex-1 overflow-auto">
        {children}
      </main>
    </div>
  );
}

/**
 * Demo Toast Trigger — fires sample toasts after the dashboard loads
 * to show the notification system is alive
 */
function DemoToastTrigger() {
  const { addToast } = useToast();

  useEffect(() => {
    // Fire a sequence of demo toasts to show the system is alive
    const t1 = setTimeout(() => {
      addToast({
        type: 'agent_complete',
        title: 'Monitoring Agent',
        message: 'Completed polling cycle — 4 systems healthy, 1 anomaly detected',
      });
    }, 4000);

    const t2 = setTimeout(() => {
      addToast({
        type: 'sre_alert',
        title: 'Datadog Alert',
        message: 'High CPU on sap-prd-01 (92%) — correlating with SAP events',
      });
    }, 8000);

    const t3 = setTimeout(() => {
      addToast({
        type: 'incident_new',
        title: 'New P1 Incident',
        message: 'CASPER-INC-2026-002: IDoc Failure Spike — 30 failures in 10 min',
      });
    }, 12000);

    const t4 = setTimeout(() => {
      addToast({
        type: 'servicenow',
        title: 'ServiceNow Sync',
        message: 'INC0012346 created — assigned to SAP_INTEGRATION_TEAM',
      });
    }, 16000);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [addToast]);

  return null;
}

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-[#000000]">{title}</h1>
      <p className="text-gray-500 mt-2">Coming in Phase 2</p>
      <div className="mt-6 p-8 bg-white rounded-xl border border-dashed border-gray-300 text-center">
        <div className="text-4xl mb-3">🚧</div>
        <p className="text-gray-400 text-sm">This module is part of the Phase 2 roadmap</p>
      </div>
    </div>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  return (
    <ToastProvider>
      <BrowserRouter>
        {/* Toast container renders outside of routing */}
        <ToastContainer />

        {/* Demo toasts fire on dashboard load */}
        <DemoToastTrigger />

        <Routes>
          {/* Full-screen drill-down views (no sidebar) */}
          <Route path="/kpi/:kpiId/drilldown" element={<DrillDownScreen />} />
          <Route path="/demo/bottom-up" element={<BottomUpDrillDown />} />

          {/* All other routes have sidebar */}
          <Route path="/" element={<AppLayout><HomePage /></AppLayout>} />
          <Route path="/dashboard" element={<AppLayout><KPIDashboard /></AppLayout>} />
          <Route path="/incidents" element={<AppLayout><IncidentList /></AppLayout>} />
          <Route path="/agent-monitor" element={<AppLayout><AgentMonitor /></AppLayout>} />
          <Route path="/mcp-explorer" element={<AppLayout><MCPExplorer /></AppLayout>} />
          <Route path="/orders" element={<AppLayout><OrdersPage /></AppLayout>} />
          <Route path="/invoices" element={<AppLayout><InvoicesPage /></AppLayout>} />
          <Route path="/expense" element={<AppLayout><ExpensePage /></AppLayout>} />
          <Route path="/ecosystem" element={<AppLayout><PlaceholderPage title="Ecosystem Health" /></AppLayout>} />
          <Route path="/assessment" element={<AppLayout><PlaceholderPage title="Readiness Assessment" /></AppLayout>} />
          <Route path="/admin" element={<AppLayout><PlaceholderPage title="Admin" /></AppLayout>} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
