// Agent API 路由

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { agentService } from '../services/agents.js';
import { z } from 'zod';

const createAgentSchema = z.object({
  companyId: z.string().uuid(),
  name: z.string().min(1),
  shortname: z.string().optional(),
  role: z.string().min(1),
  title: z.string().optional(),
  reportsTo: z.string().uuid().optional(),
  adapterType: z.string().min(1),
  adapterConfig: z.record(z.unknown()).optional(),
  runtimeConfig: z.record(z.unknown()).optional(),
  capabilities: z.string().optional(),
  budgetMonthlyCents: z.number().min(0).optional(),
  status: z.enum(['active', 'paused', 'terminated']).optional(),
});

const updateAgentSchema = createAgentSchema.partial();

const agentIdParams = z.object({
  agentId: z.string().uuid(),
});

export async function agentRoutes(app: FastifyInstance) {
  // 创建 Agent
  app.post('/', async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createAgentSchema.parse(request.body);
    const agent = await agentService.create(data);
    return reply.code(201).send(agent);
  });

  // 获取 Agent 列表
  app.get('/', async (request: FastifyRequest<{
    Querystring: { companyId: string; status?: string; role?: string; limit?: string; offset?: string }
  }>, reply: FastifyReply) => {
    const { companyId, status, role, limit, offset } = request.query;
    const result = await agentService.list(companyId, { status, role, limit: limit ? parseInt(limit) : undefined, offset: offset ? parseInt(offset) : undefined });
    return result;
  });

  // 获取组织架构
  app.get('/org-chart/:companyId', async (request: FastifyRequest<{
    Params: { companyId: string }
  }>, reply: FastifyReply) => {
    const { companyId } = request.params;
    const agents = await agentService.getOrgChart(companyId);
    return agents;
  });

  // 获取单个 Agent
  app.get('/:agentId', async (request: FastifyRequest<{
    Params: { agentId: string }
  }>, reply: FastifyReply) => {
    const { agentId } = request.params;
    const agent = await agentService.getById(agentId);
    if (!agent) {
      return reply.code(404).send({ error: 'Agent not found' });
    }
    return agent;
  });

  // 更新 Agent
  app.patch('/:agentId', async (request: FastifyRequest<{
    Params: { agentId: string }
  }>, reply: FastifyReply) => {
    const { agentId } = request.params;
    const data = updateAgentSchema.parse(request.body);
    const agent = await agentService.update(agentId, data);
    return agent;
  });

  // 暂停 Agent
  app.post('/:agentId/pause', async (request: FastifyRequest<{
    Params: { agentId: string }
  }>, reply: FastifyReply) => {
    const { agentId } = request.params;
    const agent = await agentService.pause(agentId);
    return agent;
  });

  // 恢复 Agent
  app.post('/:agentId/resume', async (request: FastifyRequest<{
    Params: { agentId: string }
  }>, reply: FastifyReply) => {
    const { agentId } = request.params;
    const agent = await agentService.resume(agentId);
    return agent;
  });

  // 终止 Agent
  app.post('/:agentId/terminate', async (request: FastifyRequest<{
    Params: { agentId: string }
  }>, reply: FastifyReply) => {
    const { agentId } = request.params;
    const agent = await agentService.terminate(agentId);
    return agent;
  });

  // 生成 API Key
  app.post('/:agentId/api-keys', async (request: FastifyRequest<{
    Params: { agentId: string }
    Body: { name: string }
  }>, reply: FastifyReply) => {
    const { agentId } = request.params;
    const { name } = request.body as { name: string };
    const result = await agentService.createApiKey(agentId, name);
    return reply.code(201).send(result);
  });

  // 验证 API Key
  app.post('/:agentId/verify-key', async (request: FastifyRequest<{
    Params: { agentId: string }
    Body: { key: string }
  }>, reply: FastifyReply) => {
    const { agentId } = request.params;
    const { key } = request.body as { key: string };
    const valid = await agentService.verifyApiKey(agentId, key);
    return { valid };
  });
}