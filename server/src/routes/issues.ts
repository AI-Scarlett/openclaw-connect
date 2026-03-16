// Issue API 路由

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { issueService } from '../services/issues.js';
import { z } from 'zod';

const createIssueSchema = z.object({
  companyId: z.string().uuid(),
  projectId: z.string().uuid().optional(),
  title: z.string().min(1),
  description: z.string().optional(),
  reporterId: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  goalId: z.string().uuid().optional(),
});

export async function issueRoutes(app: FastifyInstance) {
  // 创建任务
  app.post('/', async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createIssueSchema.parse(request.body);
    const issue = await issueService.create(data);
    return reply.code(201).send(issue);
  });

  // 获取任务列表
  app.get('/', async (request: FastifyRequest<{
    Querystring: { 
      companyId: string; 
      status?: string; 
      projectId?: string; 
      assigneeId?: string;
      priority?: string;
      limit?: string; 
      offset?: string;
    }
  }>, reply: FastifyReply) => {
    const { companyId, status, projectId, assigneeId, priority, limit, offset } = request.query;
    const result = await issueService.list(companyId, { 
      status, 
      projectId, 
      assigneeId,
      priority,
      limit: limit ? parseInt(limit) : undefined, 
      offset: offset ? parseInt(offset) : undefined 
    });
    return result;
  });

  // 获取待分配任务
  app.get('/unassigned/:companyId', async (request: FastifyRequest<{
    Params: { companyId: string }
    Querystring: { limit?: string }
  }>, reply: FastifyReply) => {
    const { companyId } = request.params;
    const { limit } = request.query;
    const issues = await issueService.getUnassigned(companyId, limit ? parseInt(limit) : undefined);
    return issues;
  });

  // 获取单个任务
  app.get('/:issueId', async (request: FastifyRequest<{
    Params: { issueId: string }
  }>, reply: FastifyReply) => {
    const { issueId } = request.params;
    const issue = await issueService.getById(issueId);
    if (!issue) {
      return reply.code(404).send({ error: 'Issue not found' });
    }
    return issue;
  });

  // 更新任务
  app.patch('/:issueId', async (request: FastifyRequest<{
    Params: { issueId: string }
  }>, reply: FastifyReply) => {
    const { issueId } = request.params;
    const data = request.body as Partial<z.infer<typeof createIssueSchema>>;
    const issue = await issueService.update(issueId, data);
    return issue;
  });

  // 分配任务
  app.post('/:issueId/assign', async (request: FastifyRequest<{
    Params: { issueId: string }
    Body: { assigneeId: string }
  }>, reply: FastifyReply) => {
    const { issueId } = request.params;
    const { assigneeId } = request.body as { assigneeId: string };
    const issue = await issueService.assign(issueId, assigneeId);
    return issue;
  });

  // 取消分配
  app.post('/:issueId/unassign', async (request: FastifyRequest<{
    Params: { issueId: string }
  }>, reply: FastifyReply) => {
    const { issueId } = request.params;
    const issue = await issueService.unassign(issueId);
    return issue;
  });

  // 签出任务
  app.post('/:issueId/checkout', async (request: FastifyRequest<{
    Params: { issueId: string }
    Body: { agentId: string }
  }>, reply: FastifyReply) => {
    const { issueId } = request.params;
    const { agentId } = request.body as { agentId: string };
    const result = await issueService.checkout(issueId, agentId);
    return result;
  });

  // 完成签出
  app.post('/:issueId/complete', async (request: FastifyRequest<{
    Params: { issueId: string }
    Body: { sessionId: string }
  }>, reply: FastifyReply) => {
    const { issueId } = request.params;
    const { sessionId } = request.body as { sessionId: string };
    const issue = await issueService.completeCheckout(issueId, sessionId);
    return issue;
  });

  // 取消签出
  app.post('/:issueId/abort', async (request: FastifyRequest<{
    Params: { issueId: string }
    Body: { sessionId: string }
  }>, reply: FastifyReply) => {
    const { issueId } = request.params;
    const { sessionId } = request.body as { sessionId: string };
    const issue = await issueService.abortCheckout(issueId, sessionId);
    return issue;
  });
}