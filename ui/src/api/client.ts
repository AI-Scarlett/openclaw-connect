// API 客户端

import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://106.52.101.202:3100';

const client = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 请求拦截器 - 添加 JWT
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// 响应拦截器 - 统一错误处理
client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ============== Companies API ==============

export const companiesApi = {
  list: (params?: { limit?: number; offset?: number }) => 
    client.get('/api/companies', { params }),
  
  get: (companyId: string) => 
    client.get(`/api/companies/${companyId}`),
  
  create: (data: { name: string; slug: string; description?: string }) => 
    client.post('/api/companies', data),
  
  update: (companyId: string, data: Partial<{ name: string; description: string }>) => 
    client.patch(`/api/companies/${companyId}`, data),
  
  setBudget: (companyId: string, budgetCents: number) => 
    client.post(`/api/companies/${companyId}/budget`, { budgetCents }),
  
  getMembers: (companyId: string) => 
    client.get(`/api/companies/${companyId}/members`),
  
  addMember: (companyId: string, userId: string, role?: string) => 
    client.post(`/api/companies/${companyId}/members`, { userId, role }),
};

// ============== Agents API ==============

export const agentsApi = {
  list: (params: { companyId: string; status?: string; role?: string }) => 
    client.get('/api/agents', { params }),
  
  get: (agentId: string) => 
    client.get(`/api/agents/${agentId}`),
  
  create: (data: any) => 
    client.post('/api/agents', data),
  
  update: (agentId: string, data: any) => 
    client.patch(`/api/agents/${agentId}`, data),
  
  pause: (agentId: string) => 
    client.post(`/api/agents/${agentId}/pause`),
  
  resume: (agentId: string) => 
    client.post(`/api/agents/${agentId}/resume`),
  
  terminate: (agentId: string) => 
    client.post(`/api/agents/${agentId}/terminate`),
  
  getOrgChart: (companyId: string) => 
    client.get(`/api/agents/org-chart/${companyId}`),
  
  createApiKey: (agentId: string, name: string) => 
    client.post(`/api/agents/${agentId}/api-keys`, { name }),
};

// ============== Costs API ==============

export const costsApi = {
  createEvent: (data: any) => 
    client.post('/api/costs/events', data),
  
  getSummary: (companyId: string, from?: string, to?: string) => 
    client.get(`/api/costs/summary/${companyId}`, { params: { from, to } }),
  
  getByAgent: (companyId: string, from?: string, to?: string) => 
    client.get(`/api/costs/by-agent/${companyId}`, { params: { from, to } }),
  
  getByProject: (companyId: string, from?: string, to?: string) => 
    client.get(`/api/costs/by-project/${companyId}`, { params: { from, to } }),
  
  resetBudget: (companyId: string) => 
    client.post(`/api/costs/reset/${companyId}`),
};

// ============== Issues API ==============

export const issuesApi = {
  list: (params: { companyId: string; status?: string; projectId?: string; assigneeId?: string }) => 
    client.get('/api/issues', { params }),
  
  get: (issueId: string) => 
    client.get(`/api/issues/${issueId}`),
  
  create: (data: any) => 
    client.post('/api/issues', data),
  
  update: (issueId: string, data: any) => 
    client.patch(`/api/issues/${issueId}`, data),
  
  assign: (issueId: string, assigneeId: string) => 
    client.post(`/api/issues/${issueId}/assign`, { assigneeId }),
  
  checkout: (issueId: string, agentId: string) => 
    client.post(`/api/issues/${issueId}/checkout`, { agentId }),
  
  complete: (issueId: string, sessionId: string) => 
    client.post(`/api/issues/${issueId}/complete`, { sessionId }),
  
  getUnassigned: (companyId: string) => 
    client.get(`/api/issues/unassigned/${companyId}`),
};

// ============== Goals API ==============

export const goalsApi = {
  list: (params: { companyId: string; status?: string }) => 
    client.get('/api/goals', { params }),
  
  get: (goalId: string) => 
    client.get(`/api/goals/${goalId}`),
  
  create: (data: any) => 
    client.post('/api/goals', data),
  
  update: (goalId: string, data: any) => 
    client.patch(`/api/goals/${goalId}`, data),
  
  delete: (goalId: string) => 
    client.delete(`/api/goals/${goalId}`),
  
  getProgress: (goalId: string) => 
    client.get(`/api/goals/${goalId}/progress`),
};

// ============== Approvals API ==============

export const approvalsApi = {
  list: (params: { companyId: string; status?: string; type?: string; limit?: number; offset?: number }) => 
    client.get('/api/approvals', { params }),
  
  get: (approvalId: string) => 
    client.get(`/api/approvals/${approvalId}`),
  
  create: (data: any) => 
    client.post('/api/approvals', data),
  
  approve: (approvalId: string, approvedBy: string, reason?: string) => 
    client.post(`/api/approvals/${approvalId}/approve`, { approvedBy, reason }),
  
  reject: (approvalId: string, approvedBy: string, rejectionReason: string) => 
    client.post(`/api/approvals/${approvalId}/reject`, { approvedBy, rejectionReason }),
};

export default client;