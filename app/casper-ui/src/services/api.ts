import axios from 'axios';
import type { DashboardSummary, KPIValue, Incident, AgentExecution, ChatMessage, SuggestedPrompt } from '../types';

const API_BASE = import.meta.env.VITE_API_BASE || '/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' }
});

// ---- KPI Service ----

export async function getDashboardSummary(systemId?: string): Promise<DashboardSummary> {
  const { data } = await api.get('/kpi/getDashboardSummary', { params: { systemId } });
  return data;
}

export async function getDomainKPIs(domain: string, systemId?: string): Promise<KPIValue[]> {
  const { data } = await api.get('/kpi/getDomainKPIs', { params: { domain, systemId } });
  return data;
}

export async function getKPITrend(kpiId: string, systemId: string, period: string) {
  const { data } = await api.get('/kpi/getKPITrend', { params: { kpiId, systemId, period } });
  return data;
}

// ---- Orchestrator Service ----

export async function investigateKPI(kpiId: string, systemId: string): Promise<{ incidentId: string }> {
  const { data } = await api.post('/orchestrator/investigateKPI', { kpiId, systemId });
  return data;
}

export async function reportIncident(payload: {
  source: string; domain: string; summary: string; details: string; systemId: string; priority: string;
}): Promise<{ incidentId: string }> {
  const { data } = await api.post('/orchestrator/reportIncident', payload);
  return data;
}

export async function acceptResolution(incidentId: string): Promise<{ success: boolean; message: string }> {
  const { data } = await api.post('/orchestrator/acceptResolution', { incidentId });
  return data;
}

export async function denyResolution(incidentId: string, reason: string): Promise<{ success: boolean }> {
  const { data } = await api.post('/orchestrator/denyResolution', { incidentId, reason });
  return data;
}

export async function escalateIncident(incidentId: string, notes: string): Promise<{ success: boolean }> {
  const { data } = await api.post('/orchestrator/escalateIncident', { incidentId, notes });
  return data;
}

export async function manualHandle(incidentId: string, assignTo: string): Promise<{ success: boolean }> {
  const { data } = await api.post('/orchestrator/manualHandle', { incidentId, assignTo });
  return data;
}

// ---- Incident Queries ----

export async function getIncidents(filters?: Record<string, string>): Promise<Incident[]> {
  const { data } = await api.get('/orchestrator/Incidents', { params: filters });
  return data.value || data;
}

export async function getIncident(id: string): Promise<Incident> {
  const { data } = await api.get(`/orchestrator/Incidents(${id})`);
  return data;
}

export async function getAgentExecutions(incidentId: string): Promise<AgentExecution[]> {
  const { data } = await api.get('/orchestrator/AgentExecutions', {
    params: { $filter: `incident_ID eq '${incidentId}'`, $orderby: 'createdAt asc' }
  });
  return data.value || data;
}

// ---- Chat Service ----

export async function sendChatMessage(incidentId: string, message: string): Promise<{
  response: string; agentId: string; tokensUsed: number;
}> {
  const { data } = await api.post('/chat/sendMessage', { incidentId, message });
  return data;
}

export async function getSuggestedPrompts(incidentId: string): Promise<SuggestedPrompt[]> {
  const { data } = await api.get('/chat/getSuggestedPrompts', { params: { incidentId } });
  return data;
}

export async function getChatHistory(incidentId: string): Promise<ChatMessage[]> {
  const { data } = await api.get('/chat/getChatHistory', { params: { incidentId } });
  return data;
}

// ---- Orders Service ----

export async function getHoldOrders(maxRows = 500): Promise<any[]> {
  try {
    const { data } = await api.get('/orders/getHoldOrders', { params: { maxRows } });
    return data.value || data;
  } catch {
    return [];
  }
}

export async function getOrderSummary(): Promise<any> {
  try {
    const { data } = await api.get('/orders/getOrderSummary');
    return data.value ?? data;
  } catch {
    return null;
  }
}

// ---- Expense Service ----

export async function submitExpense(expense: any): Promise<{ success: boolean; invoiceNumber: string }> {
  try {
    const { data } = await api.post('/expense/submitExpense', expense);
    return data;
  } catch {
    // Fallback: return success so client-side localStorage flow continues
    return { success: true, invoiceNumber: expense.invoiceNumber };
  }
}

export async function getExpenses(filters?: Record<string, string>): Promise<any[]> {
  try {
    const { data } = await api.get('/expense/Expenses', { params: filters });
    return data.value || data;
  } catch {
    return [];
  }
}

// ---- Invoices Service ----

export async function getInvoices(maxRows = 500): Promise<any[]> {
  try {
    const { data } = await api.get('/invoices/getInvoices', { params: { maxRows } });
    return data.value || data;
  } catch {
    return [];
  }
}

export async function getAgeingSummary(): Promise<any> {
  try {
    const { data } = await api.get('/invoices/getAgeingSummary');
    return data.value ?? data;
  } catch {
    return null;
  }
}

// ---- Webhook Service ----

export async function getWebhookConfig(source: string) {
  const { data } = await api.get('/webhooks/getWebhookConfig', { params: { source } });
  return data;
}

export async function listWebhookSources() {
  const { data } = await api.get('/webhooks/listSources');
  return data;
}

export default api;
