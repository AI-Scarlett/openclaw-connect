// Cost API 路由

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { costService } from '../services/costs.js';
import { z } from 'zod';

const createCostEventSchema = z.object({
  companyId: z.string().uuid(),
  agentId: z.string().uuid(),
  costCents: z.number().min(0),
  inputTokens: z.number().optional(),
  outputTokens: z.number().optional(),
  runId: z.string().uuid().optional(),
  issueId: z.string().uuid().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export async function costRoutes(app: FastifyInstance) {
  // 记录成本事件
  app.post('/events', async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createCostEventSchema.parse(request.body);
    const event = await costService.createEvent(data);
    return reply.code(201).send(event);
  });

  // 获取成本汇总
  app.get('/summary/:companyId', async (request: FastifyRequest<{
    Params: { companyId: string }
    Querystring: { from?: string; to?: string }
  }>, reply: FastifyReply) => {
    const { companyId } = request.params;
    const { from, to } = request.query;
    const summary = await costService.getSummary(companyId, {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    });
    return summary;
  });

  // 按 Agent 统计成本
  app.get('/by-agent/:companyId', async (request: FastifyRequest<{
    Params: { companyId: string }
    Querystring: { from?: string; to?: string }
  }>, reply: FastifyReply) => {
    const { companyId } = request.params;
    const { from, to } = request.query;
    const costs = await costService.getCostsByAgent(companyId, {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    });
    return costs;
  });

  // 按项目统计成本
  app.get('/by-project/:companyId', async (request: FastifyRequest<{
    Params: { companyId: string }
    Querystring: { from?: string; to?: string }
  }>, reply: FastifyReply) => {
    const { companyId } = request.params;
    const { from, to } = request.query;
    const costs = await costService.getCostsByProject(companyId, {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    });
    return costs;
  });

  // 重置月度预算（通常由定时任务触发）
  app.post('/reset/:companyId', async (request: FastifyRequest<{
    Params: { companyId: string }
  }>, reply: FastifyReply) => {
    const { companyId } = request.params;
    await costService.resetMonthlyBudgets(companyId);
    return { success: true };
  });
}