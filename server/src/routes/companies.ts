// Company API 路由

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { companyService } from '../services/companies.js';
import { z } from 'zod';

const createCompanySchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
  description: z.string().optional(),
});

export async function companyRoutes(app: FastifyInstance) {
  // 创建公司
  app.post('/', async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createCompanySchema.parse(request.body);
    const company = await companyService.create(data);
    return reply.code(201).send(company);
  });

  // 获取公司列表
  app.get('/', async (request: FastifyRequest<{
    Querystring: { limit?: string; offset?: string }
  }>, reply: FastifyReply) => {
    const { limit, offset } = request.query;
    const companies = await companyService.list(
      limit ? parseInt(limit) : undefined,
      offset ? parseInt(offset) : undefined
    );
    return companies;
  });

  // 获取单个公司
  app.get('/:companyId', async (request: FastifyRequest<{
    Params: { companyId: string }
  }>, reply: FastifyReply) => {
    const { companyId } = request.params;
    const company = await companyService.getById(companyId);
    if (!company) {
      return reply.code(404).send({ error: 'Company not found' });
    }
    return company;
  });

  // 按 slug 获取公司
  app.get('/slug/:slug', async (request: FastifyRequest<{
    Params: { slug: string }
  }>, reply: FastifyReply) => {
    const { slug } = request.params;
    const company = await companyService.getBySlug(slug);
    if (!company) {
      return reply.code(404).send({ error: 'Company not found' });
    }
    return company;
  });

  // 更新公司
  app.patch('/:companyId', async (request: FastifyRequest<{
    Params: { companyId: string }
  }>, reply: FastifyReply) => {
    const { companyId } = request.params;
    const data = request.body as Partial<z.infer<typeof createCompanySchema>>;
    const company = await companyService.update(companyId, data);
    return company;
  });

  // 设置预算
  app.post('/:companyId/budget', async (request: FastifyRequest<{
    Params: { companyId: string }
    Body: { budgetCents: number }
  }>, reply: FastifyReply) => {
    const { companyId } = request.params;
    const { budgetCents } = request.body as { budgetCents: number };
    const company = await companyService.setBudget(companyId, budgetCents);
    return company;
  });

  // 获取成员列表
  app.get('/:companyId/members', async (request: FastifyRequest<{
    Params: { companyId: string }
  }>, reply: FastifyReply) => {
    const { companyId } = request.params;
    const members = await companyService.getMembers(companyId);
    return members;
  });

  // 添加成员
  app.post('/:companyId/members', async (request: FastifyRequest<{
    Params: { companyId: string }
    Body: { userId: string; role?: string }
  }>, reply: FastifyReply) => {
    const { companyId } = request.params;
    const { userId, role } = request.body as { userId: string; role?: string };
    await companyService.addMember(companyId, userId, role);
    return reply.code(201).send({ success: true });
  });

  // 移除成员
  app.delete('/:companyId/members/:userId', async (request: FastifyRequest<{
    Params: { companyId: string; userId: string }
  }>, reply: FastifyReply) => {
    const { companyId, userId } = request.params;
    await companyService.removeMember(companyId, userId);
    return { success: true };
  });
}