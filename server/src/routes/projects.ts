// Projects API 路由

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { projectService } from '../services/projects.js';
import { z } from 'zod';

const createProjectSchema = z.object({
  companyId: z.string().uuid(),
  name: z.string().min(1),
  description: z.string().optional(),
  settings: z.record(z.unknown()).optional(),
});

export async function projectRoutes(app: FastifyInstance) {
  // 创建项目
  app.post('/', async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createProjectSchema.parse(request.body);
    const project = await projectService.create(data);
    return reply.code(201).send(project);
  });

  // 获取项目列表
  app.get('/', async (request: FastifyRequest<{
    Querystring: { companyId: string; limit?: string; offset?: string }
  }>, reply: FastifyReply) => {
    const { companyId, limit, offset } = request.query;
    const result = await projectService.list(companyId, limit ? parseInt(limit) : undefined, offset ? parseInt(offset) : undefined);
    return result;
  });

  // 获取单个项目
  app.get('/:projectId', async (request: FastifyRequest<{
    Params: { projectId: string }
  }>, reply: FastifyReply) => {
    const { projectId } = request.params;
    const project = await projectService.getById(projectId);
    if (!project) {
      return reply.code(404).send({ error: 'Project not found' });
    }
    return project;
  });

  // 更新项目
  app.patch('/:projectId', async (request: FastifyRequest<{
    Params: { projectId: string }
  }>, reply: FastifyReply) => {
    const { projectId } = request.params;
    const data = request.body as Partial<z.infer<typeof createProjectSchema>>;
    const project = await projectService.update(projectId, data);
    return project;
  });

  // 删除项目
  app.delete('/:projectId', async (request: FastifyRequest<{
    Params: { projectId: string }
  }>, reply: FastifyReply) => {
    const { projectId } = request.params;
    await projectService.delete(projectId);
    return { success: true };
  });

  // 获取项目统计
  app.get('/:projectId/stats', async (request: FastifyRequest<{
    Params: { projectId: string }
  }>, reply: FastifyReply) => {
    const { projectId } = request.params;
    const stats = await projectService.getStats(projectId);
    return stats;
  });
}