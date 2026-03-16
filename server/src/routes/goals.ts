// Goals API 路由

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { goalService } from '../services/goals.js';
import { z } from 'zod';

const createGoalSchema = z.object({
  companyId: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().optional(),
  status: z.enum(['active', 'completed', 'cancelled']).optional(),
});

export async function goalRoutes(app: FastifyInstance) {
  // 创建目标
  app.post('/', async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createGoalSchema.parse(request.body);
    const goal = await goalService.create(data);
    return reply.code(201).send(goal);
  });

  // 获取目标列表
  app.get('/', async (request: FastifyRequest<{
    Querystring: { companyId: string; status?: string }
  }>, reply: FastifyReply) => {
    const { companyId, status } = request.query;
    const goals = await goalService.list(companyId, status);
    return goals;
  });

  // 获取单个目标
  app.get('/:goalId', async (request: FastifyRequest<{
    Params: { goalId: string }
  }>, reply: FastifyReply) => {
    const { goalId } = request.params;
    const goal = await goalService.getById(goalId);
    if (!goal) {
      return reply.code(404).send({ error: 'Goal not found' });
    }
    return goal;
  });

  // 更新目标
  app.patch('/:goalId', async (request: FastifyRequest<{
    Params: { goalId: string }
  }>, reply: FastifyReply) => {
    const { goalId } = request.params;
    const data = request.body as Partial<z.infer<typeof createGoalSchema>>;
    const goal = await goalService.update(goalId, data);
    return goal;
  });

  // 删除目标
  app.delete('/:goalId', async (request: FastifyRequest<{
    Params: { goalId: string }
  }>, reply: FastifyReply) => {
    const { goalId } = request.params;
    await goalService.delete(goalId);
    return { success: true };
  });

  // 获取目标进度
  app.get('/:goalId/progress', async (request: FastifyRequest<{
    Params: { goalId: string }
  }>, reply: FastifyReply) => {
    const { goalId } = request.params;
    const progress = await goalService.getProgress(goalId);
    return progress;
  });

  // 获取目标关联的任务
  app.get('/:goalId/issues', async (request: FastifyRequest<{
    Params: { goalId: string }
  }>, reply: FastifyReply) => {
    const { goalId } = request.params;
    const issues = await goalService.getRelatedIssues(goalId);
    return issues;
  });
}