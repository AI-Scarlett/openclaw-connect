// API 路由入口
import { FastifyInstance } from 'fastify';
import { companyRoutes } from './companies.js';
import { agentRoutes } from './agents.js';
import { costRoutes } from './costs.js';
import { issueRoutes } from './issues.js';
import { projectRoutes } from './projects.js';
import { goalRoutes } from './goals.js';
import { approvalRoutes } from './approvals.js';
import { authRoutes } from './misc.js';
import { nodeRoutes } from './nodes.js';

export async function registerRoutes(app: FastifyInstance) {
  // 根路由健康检查
  app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));
  
  // 注册各模块路由
  await app.register(companyRoutes, { prefix: '/api/companies' });
  await app.register(agentRoutes, { prefix: '/api/agents' });
  await app.register(costRoutes, { prefix: '/api/costs' });
  await app.register(issueRoutes, { prefix: '/api/issues' });
  await app.register(projectRoutes, { prefix: '/api/projects' });
  await app.register(goalRoutes, { prefix: '/api/goals' });
  await app.register(approvalRoutes, { prefix: '/api/approvals' });
  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(nodeRoutes, { prefix: '/api/nodes' });
}