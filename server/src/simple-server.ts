// OpenClaw Connect Enterprise - 简化版后端 (内存存储，用于测试)

import Fastify from 'fastify';
import cors from '@fastify/cors';
import { v4 as uuid } from 'uuid';
import { readFileSync, writeFileSync, existsSync } from 'fs';

// 简单的内存数据库
class InMemoryDB {
  companies: any[] = [];
  agents: any[] = [];
  issues: any[] = [];
  goals: any[] = [];
  approvals: any[] = [];
  costEvents: any[] = [];
  activityLog: any[] = [];
  projects: any[] = [];

  constructor() {
    this.load();
  }

  save() {
    const data = {
      companies: this.companies,
      agents: this.agents,
      issues: this.issues,
      goals: this.goals,
      approvals: this.approvals,
      costEvents: this.costEvents,
      activityLog: this.activityLog,
      projects: this.projects,
    };
    writeFileSync('./db.json', JSON.stringify(data, null, 2));
  }

  load() {
    if (existsSync('./db.json')) {
      try {
        const data = JSON.parse(readFileSync('./db.json', 'utf-8'));
        this.companies = data.companies || [];
        this.agents = data.agents || [];
        this.issues = data.issues || [];
        this.goals = data.goals || [];
        this.approvals = data.approvals || [];
        this.costEvents = data.costEvents || [];
        this.activityLog = data.activityLog || [];
        this.projects = data.projects || [];
      } catch (e) {
        console.log('Starting fresh database');
      }
    }
  }
}

const db = new InMemoryDB();

const app = Fastify({ logger: true });

// CORS
app.register(cors, { origin: true });

// ========== 公司 API ==========

app.get('/api/companies', async () => {
  return db.companies;
});

app.post('/api/companies', async (request: any) => {
  const company = { id: uuid(), ...request.body, budgetMonthlyCents: 0, spentMonthlyCents: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  db.companies.push(company);
  db.save();
  return company;
});

app.get('/api/companies/:id', async (request: any) => {
  const company = db.companies.find(c => c.id === request.params.id);
  if (!company) return { error: 'Not found' };
  return company;
});

app.patch('/api/companies/:id', async (request: any) => {
  const idx = db.companies.findIndex(c => c.id === request.params.id);
  if (idx === -1) return { error: 'Not found' };
  db.companies[idx] = { ...db.companies[idx], ...request.body, updatedAt: new Date().toISOString() };
  db.save();
  return db.companies[idx];
});

app.post('/api/companies/:id/budget', async (request: any) => {
  const idx = db.companies.findIndex(c => c.id === request.params.id);
  if (idx === -1) return { error: 'Not found' };
  db.companies[idx].budgetMonthlyCents = request.body.budgetCents;
  db.save();
  return db.companies[idx];
});

// ========== Agent API ==========

app.get('/api/agents', async (request: any) => {
  const { companyId, status } = request.query || {};
  let list = db.agents;
  if (companyId) list = list.filter(a => a.companyId === companyId);
  if (status) list = list.filter(a => a.status === status);
  return { agents: list, total: list.length };
});

app.get('/api/agents/org-chart/:companyId', async (request: any) => {
  return db.agents.filter(a => a.companyId === request.params.companyId && a.status !== 'terminated');
});

app.post('/api/agents', async (request: any) => {
  const agent = { 
    id: uuid(), 
    ...request.body, 
    status: request.body.status || 'active',
    budgetMonthlyCents: request.body.budgetMonthlyCents || 0,
    spentMonthlyCents: 0,
    createdAt: new Date().toISOString(), 
    updatedAt: new Date().toISOString() 
  };
  db.agents.push(agent);
  db.save();
  return agent;
});

app.get('/api/agents/:id', async (request: any) => {
  return db.agents.find(a => a.id === request.params.id) || { error: 'Not found' };
});

app.patch('/api/agents/:id', async (request: any) => {
  const idx = db.agents.findIndex(a => a.id === request.params.id);
  if (idx === -1) return { error: 'Not found' };
  db.agents[idx] = { ...db.agents[idx], ...request.body, updatedAt: new Date().toISOString() };
  db.save();
  return db.agents[idx];
});

app.post('/api/agents/:id/pause', async (request: any) => {
  const idx = db.agents.findIndex(a => a.id === request.params.id);
  if (idx === -1) return { error: 'Not found' };
  db.agents[idx].status = 'paused';
  db.agents[idx].updatedAt = new Date().toISOString();
  db.save();
  return db.agents[idx];
});

app.post('/api/agents/:id/resume', async (request: any) => {
  const idx = db.agents.findIndex(a => a.id === request.params.id);
  if (idx === -1) return { error: 'Not found' };
  db.agents[idx].status = 'active';
  db.agents[idx].updatedAt = new Date().toISOString();
  db.save();
  return db.agents[idx];
});

app.post('/api/agents/:id/terminate', async (request: any) => {
  const idx = db.agents.findIndex(a => a.id === request.params.id);
  if (idx === -1) return { error: 'Not found' };
  db.agents[idx].status = 'terminated';
  db.agents[idx].updatedAt = new Date().toISOString();
  db.save();
  return db.agents[idx];
});

// ========== 任务 API ==========

app.get('/api/issues', async (request: any) => {
  const { companyId, status, priority } = request.query || {};
  let list = db.issues;
  if (companyId) list = list.filter(i => i.companyId === companyId);
  if (status) list = list.filter(i => i.status === status);
  if (priority) list = list.filter(i => i.priority === priority);
  return { issues: list, total: list.length };
});

app.post('/api/issues', async (request: any) => {
  const issue = { 
    id: uuid(), 
    ...request.body, 
    status: request.body.status || 'open',
    priority: request.body.priority || 'medium',
    createdAt: new Date().toISOString(), 
    updatedAt: new Date().toISOString() 
  };
  db.issues.push(issue);
  db.save();
  return issue;
});

app.patch('/api/issues/:id', async (request: any) => {
  const idx = db.issues.findIndex(i => i.id === request.params.id);
  if (idx === -1) return { error: 'Not found' };
  db.issues[idx] = { ...db.issues[idx], ...request.body, updatedAt: new Date().toISOString() };
  if (request.body.status === 'completed') {
    db.issues[idx].completedAt = new Date().toISOString();
  }
  db.save();
  return db.issues[idx];
});

app.post('/api/issues/:id/assign', async (request: any) => {
  const idx = db.issues.findIndex(i => i.id === request.params.id);
  if (idx === -1) return { error: 'Not found' };
  db.issues[idx].assigneeId = request.body.assigneeId;
  db.issues[idx].status = 'in_progress';
  db.issues[idx].updatedAt = new Date().toISOString();
  db.save();
  return db.issues[idx];
});

// ========== 目标 API ==========

app.get('/api/goals', async (request: any) => {
  const { companyId, status } = request.query || {};
  let list = db.goals;
  if (companyId) list = list.filter(g => g.companyId === companyId);
  if (status) list = list.filter(g => g.status === status);
  return list;
});

app.post('/api/goals', async (request: any) => {
  const goal = { 
    id: uuid(), 
    ...request.body, 
    status: request.body.status || 'active',
    createdAt: new Date().toISOString(), 
    updatedAt: new Date().toISOString() 
  };
  db.goals.push(goal);
  db.save();
  return goal;
});

app.patch('/api/goals/:id', async (request: any) => {
  const idx = db.goals.findIndex(g => g.id === request.params.id);
  if (idx === -1) return { error: 'Not found' };
  db.goals[idx] = { ...db.goals[idx], ...request.body, updatedAt: new Date().toISOString() };
  db.save();
  return db.goals[idx];
});

app.get('/api/goals/:id/progress', async (request: any) => {
  const goal = db.goals.find(g => g.id === request.params.id);
  if (!goal) return { error: 'Not found' };
  const goalIssues = db.issues.filter(i => i.goalId === goal.id);
  const completed = goalIssues.filter(i => i.status === 'completed').length;
  const total = goalIssues.length;
  return {
    goal,
    progress: total > 0 ? Math.round((completed / total) * 100) : 0,
    total,
    completed,
    pending: total - completed,
  };
});

// ========== 审批 API ==========

app.get('/api/approvals', async (request: any) => {
  const { companyId, status } = request.query || {};
  let list = db.approvals;
  if (companyId) list = list.filter(a => a.companyId === companyId);
  if (status) list = list.filter(a => a.status === status);
  return { approvals: list, total: list.length };
});

app.post('/api/approvals', async (request: any) => {
  const approval = { 
    id: uuid(), 
    ...request.body, 
    status: 'pending',
    createdAt: new Date().toISOString(), 
    updatedAt: new Date().toISOString() 
  };
  db.approvals.push(approval);
  db.save();
  return approval;
});

app.post('/api/approvals/:id/approve', async (request: any) => {
  const idx = db.approvals.findIndex(a => a.id === request.params.id);
  if (idx === -1) return { error: 'Not found' };
  db.approvals[idx].status = 'approved';
  db.approvals[idx].approvedBy = request.body.approvedBy;
  db.approvals[idx].approvedAt = new Date().toISOString();
  db.approvals[idx].reason = request.body.reason;
  db.approvals[idx].updatedAt = new Date().toISOString();
  db.save();
  return db.approvals[idx];
});

app.post('/api/approvals/:id/reject', async (request: any) => {
  const idx = db.approvals.findIndex(a => a.id === request.params.id);
  if (idx === -1) return { error: 'Not found' };
  db.approvals[idx].status = 'rejected';
  db.approvals[idx].approvedBy = request.body.approvedBy;
  db.approvals[idx].rejectionReason = request.body.rejectionReason;
  db.approvals[idx].approvedAt = new Date().toISOString();
  db.approvals[idx].updatedAt = new Date().toISOString();
  db.save();
  return db.approvals[idx];
});

// ========== 成本 API ==========

app.get('/api/costs/summary/:companyId', async (request: any) => {
  const company = db.companies.find(c => c.id === request.params.companyId);
  if (!company) return { error: 'Not found' };
  
  const events = db.costEvents.filter(e => e.companyId === request.params.companyId);
  const spendCents = events.reduce((sum, e) => sum + e.costCents, 0);
  const budgetCents = company.budgetMonthlyCents || 0;
  
  return {
    companyId: request.params.companyId,
    spendCents,
    budgetCents,
    utilizationPercent: budgetCents > 0 ? (spendCents / budgetCents) * 100 : 0,
  };
});

app.get('/api/costs/by-agent/:companyId', async (request: any) => {
  const events = db.costEvents.filter(e => e.companyId === request.params.companyId);
  
  const byAgent: Record<string, any> = {};
  events.forEach(e => {
    if (!byAgent[e.agentId]) {
      const agent = db.agents.find(a => a.id === e.agentId);
      byAgent[e.agentId] = {
        agentId: e.agentId,
        agentName: agent?.name || 'Unknown',
        agentStatus: agent?.status || 'unknown',
        costCents: 0,
        inputTokens: 0,
        outputTokens: 0,
      };
    }
    byAgent[e.agentId].costCents += e.costCents;
    byAgent[e.agentId].inputTokens += e.inputTokens || 0;
    byAgent[e.agentId].outputTokens += e.outputTokens || 0;
  });
  
  return Object.values(byAgent);
});

// 健康检查
app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));

const PORT = parseInt(process.env.PORT || '3100', 10);

app.listen({ port: PORT, host: '0.0.0.0' }, (err) => {
  if (err) {
    app.log.error(err);
    process.exit(1);
  }
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});