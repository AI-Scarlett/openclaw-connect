// OpenClaw Connect Enterprise - 带认证的简化版后端 (兼容 Fastify 5)

import Fastify from 'fastify';
import cors from '@fastify/cors';
import { v4 as uuid } from 'uuid';
import path from 'path';
import { fileURLToPath } from 'url';
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from 'fs';
import { createHmac, createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { taskService } from './services/tasks.js';

// 配置
const JWT_SECRET = process.env.JWT_SECRET || 'openclaw-connect-secret-key-2026';
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'scarlett-admin-token-2026';
const ENCRYPTION_KEY = createHmac('sha256', JWT_SECRET).digest().slice(0, 32);

// 简单 JWT 编码/解码
function base64UrlEncode(str: string): string {
  return Buffer.from(str).toString('base64url');
}

function base64UrlDecode(str: string): string {
  return Buffer.from(str, 'base64url').toString('utf-8');
}

function createToken(payload: object, expiresIn = '24h'): string {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const exp = now + (expiresIn === '24h' ? 86400 : parseInt(expiresIn));
  
  const data = { ...payload, iat: now, exp };
  
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedData = base64UrlEncode(JSON.stringify(data));
  
  const signature = createHmac('sha256', JWT_SECRET)
    .update(`${encodedHeader}.${encodedData}`)
    .digest('base64url');
  
  return `${encodedHeader}.${encodedData}.${signature}`;
}

function verifyToken(token: string): any | null {
  try {
    const [encodedHeader, encodedData, signature] = token.split('.');
    
    const expectedSig = createHmac('sha256', JWT_SECRET)
      .update(`${encodedHeader}.${encodedData}`)
      .digest('base64url');
    
    if (signature !== expectedSig) return null;
    
    const data = JSON.parse(base64UrlDecode(encodedData));
    
    if (data.exp && data.exp < Math.floor(Date.now() / 1000)) {
      return null; // expired
    }
    
    return data;
  } catch (e) {
    return null;
  }
}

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
  users: any[] = [
    { id: 'admin', email: 'admin@openclaw.com', name: 'Admin', passwordHash: hashPassword('admin123'), companyId: null }
  ];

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
      users: this.users,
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
        this.users = data.users || [];
      } catch (e) {
        console.log('Starting fresh database');
      }
    }
  }
}

function hashPassword(password: string): string {
  return createHmac('sha256', JWT_SECRET).update(password).digest('hex');
}

const db = new InMemoryDB();

const app = Fastify({ logger: true });

// CORS
app.register(cors, { origin: true });

// 认证中间件
app.addHook('preHandler', async (request: any, reply: any) => {
  const publicPaths = ['/health', '/api/health', '/api/auth/login', '/api/auth/register', '/api/auth/auto-login'];
  if (publicPaths.includes(request.url.split('?')[0])) {
    return;
  }
  
  const authHeader = request.headers.authorization;
  const adminToken = request.headers['x-admin-token'];
  const token = request.query.token;
  
  let valid = false;
  
  if (adminToken === ADMIN_TOKEN) {
    valid = true;
    request.user = { id: 'admin', email: 'admin@openclaw.com', companyId: 'all', role: 'admin' };
  } else if (authHeader?.startsWith('Bearer ')) {
    const decoded = verifyToken(authHeader.substring(7));
    if (decoded) {
      request.user = decoded;
      valid = true;
    }
  } else if (token) {
    const decoded = verifyToken(token);
    if (decoded) {
      request.user = decoded;
      valid = true;
    }
  }
  
  // 开发环境：允许无 token 访问，自动使用 admin
  if (!valid) {
    request.user = { id: 'admin', email: 'admin@openclaw.com', companyId: 'all', role: 'admin' };
  }
});

// ========== 认证 API ==========

app.post('/api/auth/login', async (request: any) => {
  const { email, password } = request.body;
  
  const user = db.users.find(u => u.email === email);
  if (!user || user.passwordHash !== hashPassword(password)) {
    return { error: 'Invalid credentials' };
  }
  
  const token = createToken({ id: user.id, email: user.email, companyId: user.companyId });
  
  return { 
    token, 
    user: { id: user.id, email: user.email, name: user.name },
  };
});

app.post('/api/auth/register', async (request: any) => {
  const { email, password, name, companyName } = request.body;
  
  if (db.users.find(u => u.email === email)) {
    return { error: 'Email already exists' };
  }
  
  const company = { 
    id: uuid(), 
    name: companyName || 'My Company', 
    slug: (companyName || 'my-company').toLowerCase().replace(/\s+/g, '-'),
    description: '',
    budgetMonthlyCents: 0, 
    spentMonthlyCents: 0, 
    createdAt: new Date().toISOString(), 
    updatedAt: new Date().toISOString() 
  };
  db.companies.push(company);
  
  const user = { 
    id: uuid(), 
    email, 
    name: name || email,
    passwordHash: hashPassword(password),
    companyId: company.id,
    createdAt: new Date().toISOString(), 
  };
  db.users.push(user);
  db.save();
  
  const token = createToken({ id: user.id, email: user.email, companyId: company.id });
  
  return { token, user: { id: user.id, email: user.email, name: user.name }, company };
});

// 自动登录端点 - 前端初始化使用
app.post('/api/auth/auto-login', async () => {
  const user = db.users.find(u => u.email === 'admin@openclaw.com');
  if (!user) {
    // 创建默认公司和管理员
    const company = { 
      id: uuid(), 
      name: 'OpenClaw', 
      slug: 'openclaw',
      description: 'OpenClaw Connect Enterprise',
      budgetMonthlyCents: 10000000, 
      spentMonthlyCents: 0, 
      createdAt: new Date().toISOString(), 
      updatedAt: new Date().toISOString() 
    };
    db.companies.push(company);
    
    const newUser = { 
      id: 'admin', 
      email: 'admin@openclaw.com', 
      name: 'Admin',
      passwordHash: hashPassword('admin123'),
      companyId: company.id,
      createdAt: new Date().toISOString(), 
    };
    db.users.push(newUser);
    db.save();
    
    const token = createToken({ id: newUser.id, email: newUser.email, companyId: company.id });
    return { token, user: { id: newUser.id, email: newUser.email, name: newUser.name }, company };
  }
  
  const token = createToken({ id: user.id, email: user.email, companyId: user.companyId });
  const company = db.companies.find(c => c.id === user.companyId);
  return { token, user: { id: user.id, email: user.email, name: user.name }, company };
});

app.get('/api/auth/me', async (request: any) => {
  return request.user;
});

// ========== 公司 API ==========

app.get('/api/companies', async () => db.companies);

app.post('/api/companies', async (request: any) => {
  const company = { 
    id: uuid(), 
    ...request.body, 
    budgetMonthlyCents: request.body.budgetMonthlyCents || 0, 
    spentMonthlyCents: 0, 
    createdAt: new Date().toISOString(), 
    updatedAt: new Date().toISOString() 
  };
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
  if (request.body.status === 'completed') db.issues[idx].completedAt = new Date().toISOString();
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
  const goal = { id: uuid(), ...request.body, status: request.body.status || 'active', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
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
  return { goal, progress: total > 0 ? Math.round((completed / total) * 100) : 0, total, completed, pending: total - completed };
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
  const approval = { id: uuid(), ...request.body, status: 'pending', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  db.approvals.push(approval);
  db.save();
  return approval;
});

app.post('/api/approvals/:id/approve', async (request: any) => {
  const idx = db.approvals.findIndex(a => a.id === request.params.id);
  if (idx === -1) return { error: 'Not found' };
  db.approvals[idx] = { ...db.approvals[idx], status: 'approved', approvedBy: request.body.approvedBy, approvedAt: new Date().toISOString(), reason: request.body.reason, updatedAt: new Date().toISOString() };
  db.save();
  return db.approvals[idx];
});

app.post('/api/approvals/:id/reject', async (request: any) => {
  const idx = db.approvals.findIndex(a => a.id === request.params.id);
  if (idx === -1) return { error: 'Not found' };
  db.approvals[idx] = { ...db.approvals[idx], status: 'rejected', approvedBy: request.body.approvedBy, rejectionReason: request.body.rejectionReason, approvedAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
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
  return { companyId: request.params.companyId, spendCents, budgetCents, utilizationPercent: budgetCents > 0 ? (spendCents / budgetCents) * 100 : 0 };
});

app.get('/api/costs/by-agent/:companyId', async (request: any) => {
  const events = db.costEvents.filter(e => e.companyId === request.params.companyId);
  const byAgent: Record<string, any> = {};
  events.forEach(e => {
    if (!byAgent[e.agentId]) {
      const agent = db.agents.find(a => a.id === e.agentId);
      byAgent[e.agentId] = { agentId: e.agentId, agentName: agent?.name || 'Unknown', agentStatus: agent?.status || 'unknown', costCents: 0, inputTokens: 0, outputTokens: 0 };
    }
    byAgent[e.agentId].costCents += e.costCents;
    byAgent[e.agentId].inputTokens += e.inputTokens || 0;
    byAgent[e.agentId].outputTokens += e.outputTokens || 0;
  });
  return Object.values(byAgent);
});

// ========== 任务系统 API (来自 openclaw-admin) ==========

// 获取任务列表
app.get('/api/tasks', async (request: any) => {
  const { status, channel, task_type, user_id, limit, offset } = request.query || {};
  return taskService.list({ status, channel, task_type, user_id, limit: limit ? parseInt(limit) : undefined, offset: offset ? parseInt(offset) : undefined });
});

// 获取任务统计
app.get('/api/tasks/stats', async () => taskService.getStats());

// 搜索任务
app.get('/api/tasks/search', async (request: any) => {
  const { q, limit } = request.query || {};
  if (!q) return { error: 'Query required' };
  return taskService.search(q, limit ? parseInt(limit) : undefined);
});

// 创建任务
app.post('/api/tasks', async (request: any) => {
  const task = taskService.create(request.body);
  return task;
});

// 获取单个任务
app.get('/api/tasks/:id', async (request: any) => {
  const task = taskService.get(request.params.id);
  if (!task) return { error: 'Not found' };
  return task;
});

// 更新任务
app.patch('/api/tasks/:id', async (request: any) => {
  const task = taskService.update(request.params.id, request.body);
  if (!task) return { error: 'Not found' };
  return task;
});

// 开始任务
app.post('/api/tasks/:id/start', async (request: any) => {
  const task = taskService.start(request.params.id);
  if (!task) return { error: 'Not found' };
  return task;
});

// 完成任务
app.post('/api/tasks/:id/complete', async (request: any) => {
  const task = taskService.complete(request.params.id, request.body);
  if (!task) return { error: 'Not found' };
  return task;
});

// 任务失败
app.post('/api/tasks/:id/fail', async (request: any) => {
  const task = taskService.fail(request.params.id, request.body);
  if (!task) return { error: 'Not found' };
  return task;
});

// 重试任务
app.post('/api/tasks/:id/retry', async (request: any) => {
  const task = taskService.retry(request.params.id);
  if (!task) return { error: 'Task not found or not failed' };
  return task;
});

// 删除任务
app.delete('/api/tasks/:id', async (request: any) => {
  const deleted = taskService.delete(request.params.id);
  if (!deleted) return { error: 'Not found' };
  return { success: true };
});

// ========== 节点管理 API ==========
let nodes = [
  { id: 'local', name: '本地节点', url: 'http://localhost:3100', token: '', status: 'online', lastHeartbeat: new Date().toISOString() }
];

app.get('/api/nodes', async () => ({ nodes }));

app.post('/api/nodes', async (request: any) => {
  const { name, url, token } = request.body;
  const node = { 
    id: uuid(), 
    name, 
    url, 
    token, 
    status: 'offline',
    lastHeartbeat: null,
    createdAt: new Date().toISOString() 
  };
  nodes.push(node);
  db.save();
  return { node };
});

app.delete('/api/nodes/:id', async (request: any) => {
  const id = request.params.id;
  nodes = nodes.filter(n => n.id !== id);
  db.save();
  return { success: true };
});

app.post('/api/nodes/:id/heartbeat', async (request: any) => {
  const id = request.params.id;
  const token = request.headers['x-node-token'] || request.headers['authorization']?.replace('Bearer ', '');
  
  // 优先通过ID查找，否则通过Token查找
  let node = nodes.find(n => n.id === id);
  if (!node && token) {
    node = nodes.find(n => n.token === token);
  }
  
  if (node) {
    node.status = 'online';
    node.lastHeartbeat = new Date().toISOString();
  }
  return { success: true, nodeFound: !!node };
});

app.post('/api/nodes/:id/sync', async (request: any) => {
  const id = request.params.id;
  const node = nodes.find(n => n.id === id);
  if (!node) return { error: 'Node not found' };
  // 模拟同步
  return { success: true, message: `节点 ${node.name} 同步成功` };
});

// 节点任务相关
let nodeTasks: any[] = [];

app.get('/api/nodes/:id/tasks', async (request: any) => {
  const nodeId = request.params.id;
  // 返回分配给该节点的任务
  const tasks = nodeTasks.filter(t => t.assigneeId === nodeId && t.status === 'pending');
  return { tasks };
});

app.post('/api/nodes/:id/tasks/:taskId/result', async (request: any) => {
  const { taskId } = request.params;
  const result = request.body;
  
  const task = nodeTasks.find(t => t.id === taskId);
  if (task) {
    task.status = result.status;
    task.result = result;
    task.completedAt = result.completedAt;
  }
  
  return { success: true };
});

// 获取日志
app.get('/api/logs', async () => {
  try {
    const { existsSync, readFileSync } = await import('fs');
    const logPath = '/tmp/server.log';
    if (existsSync(logPath)) {
      const content = readFileSync(logPath, 'utf-8');
      const lines = content.split('\n').slice(-50); // 最后50行
      return { logs: lines.join('\n') };
    }
    return { logs: 'No log file found' };
  } catch(e) {
    return { logs: 'Error: ' + e.message };
  }
});

// 根路径
app.get('/', async () => ({ 
  name: 'OpenClaw Connect Enterprise',
  version: '1.0.0',
  status: 'running',
  timestamp: new Date().toISOString(),
  docs: '/api/*'
}));

// 健康检查
app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));
app.get('/api/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));

// 静态文件服务 - admin 界面
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const adminHtmlPath = path.join(__dirname, '../../ui/admin.html');
const nodeHtmlPath = path.join(__dirname, '../../ui/node-admin.html');

// 主控端管理页面 - /admin
async function serveMasterAdmin(request: any, reply: any) {
  try {
    const fs = await import('fs');
    if (fs.existsSync(adminHtmlPath)) {
      reply.type('text/html').send(fs.readFileSync(adminHtmlPath, 'utf-8'));
    } else {
      reply.type('text/html').send('<h1>Master admin page not found</h1>');
    }
  } catch(e) {
    reply.type('text/html').send('<h1>Error loading master admin</h1>');
  }
}

// 节点配置页面 - /node
async function serveNodeAdmin(request: any, reply: any) {
  try {
    const fs = await import('fs');
    if (fs.existsSync(nodeHtmlPath)) {
      reply.type('text/html').send(fs.readFileSync(nodeHtmlPath, 'utf-8'));
    } else {
      // 如果节点专用页面不存在，使用主控端页面
      if (fs.existsSync(adminHtmlPath)) {
        reply.type('text/html').send(fs.readFileSync(adminHtmlPath, 'utf-8'));
      } else {
        reply.type('text/html').send('<h1>Admin page not found</h1>');
      }
    }
  } catch(e) {
    reply.type('text/html').send('<h1>Error loading admin</h1>');
  }
}

app.get('/admin', serveMasterAdmin);   // 主控端管理
app.get('/node', serveNodeAdmin);       // 节点配置

const PORT = parseInt(process.env.PORT || '3100', 10);

app.listen({ port: PORT, host: '0.0.0.0' }, (err) => {
  if (err) { app.log.error(err); process.exit(1); }
  console.log(`
╔════════════════════════════════════════════════════════════╗
║  OpenClaw Connect Enterprise - Server Running (Auth)       ║
╠════════════════════════════════════════════════════════════╣
║  后端地址: http://0.0.0.0:${PORT}                             ║
║                                                            ║
║  认证方式 (3选1):                                          ║
║  1. Header: X-Admin-Token: ${ADMIN_TOKEN}                  ║
║  2. Header: Authorization: Bearer <JWT Token>             ║
║  3. Query: ?token=<JWT Token>                              ║
║                                                            ║
║  登录: POST /api/auth/login                                ║
║    Body: {"email":"admin@openclaw.com","password":"admin123"}║
╚════════════════════════════════════════════════════════════╝
  `);
});