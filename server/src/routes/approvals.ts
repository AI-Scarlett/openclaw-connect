// Approvals API 路由

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { approvalService } from '../services/approvals.js';
import { z } from 'zod';

const createApprovalSchema = z.object({
  companyId: z.string().uuid(),
  type: z.string().min(1), // agent_hire, agent_fire, budget_change, task_approval
  targetId: z.string().uuid().optional(),
  requestedBy: z.string().optional(),
  payload: z.record(z.unknown()).optional(),
  reason: z.string().optional(),
});

export async function approvalRoutes(app: FastifyInstance) {
  // 创建审批请求
  app.post('/', async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createApprovalSchema.parse(request.body);
    const approval = await approvalService.create(data);
    return reply.code(201).send(approval);
  });

  // 获取审批列表
  app.get('/', async (request: FastifyRequest<{
    Querystring: { companyId: string; status?: string; type?: string; limit?: string; offset?: string }
  }>, reply: FastifyReply) => {
    const { companyId, status, type, limit, offset } = request.query;
    const result = await approvalService.list(companyId, { status, type, limit: limit ? parseInt(limit) : undefined, offset: offset ? parseInt(offset) : undefined });
    return result;
  });

  // 获取待审批列表
  app.get('/pending/:companyId', async (request: FastifyRequest<{
    Params: { companyId: string }
  }>, reply: FastifyReply) => {
    const { companyId } = request.params;
    const approvals = await approvalService.getPending(companyId);
    return approvals;
  });

  // 获取单个审批
  app.get('/:approvalId', async (request: FastifyRequest<{
    Params: { approvalId: string }
  }>, reply: FastifyReply) => {
    const { approvalId } = request.params;
    const approval = await approvalService.getById(approvalId);
    if (!approval) {
      return reply.code(404).send({ error: 'Approval not found' });
    }
    return approval;
  });

  // 审批通过
  app.post('/:approvalId/approve', async (request: FastifyRequest<{
    Params: { approvalId: string }
    Body: { approvedBy: string; reason?: string }
  }>, reply: FastifyReply) => {
    const { approvalId } = request.params;
    const { approvedBy, reason } = request.body as { approvedBy: string; reason?: string };
    const approval = await approvalService.approve(approvalId, approvedBy, reason);
    return approval;
  });

  // 审批拒绝
  app.post('/:approvalId/reject', async (request: FastifyRequest<{
    Params: { approvalId: string }
    Body: { approvedBy: string; rejectionReason: string }
  }>, reply: FastifyReply) => {
    const { approvalId } = request.params;
    const { approvedBy, rejectionReason } = request.body as { approvedBy: string; rejectionReason: string };
    const approval = await approvalService.reject(approvalId, approvedBy, rejectionReason);
    return approval;
  });
}