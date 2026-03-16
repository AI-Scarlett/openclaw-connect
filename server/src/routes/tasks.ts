// Tasks API 路由

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { taskService } from '../services/tasks.js';
import { z } from 'zod';

const createTaskSchema = z.object({
  user_id: z.string().optional(),
  channel: z.string().optional(),
  user_input: z.string(),
  task_type: z.enum(['realtime', 'scheduled']).optional(),
  schedule_name: z.string().optional(),
  cron_expr: z.string().optional(),
});

export async function taskRoutes(app: FastifyInstance) {
  // 创建任务
  app.post('/tasks', async (request: FastifyRequest, reply: FastifyReply) => {
    const data = createTaskSchema.parse(request.body);
    const task = taskService.create(data);
    return reply.code(201).send(task);
  });

  // 获取任务列表
  app.get('/tasks', async (request: FastifyRequest<{
    Querystring: { 
      status?: string; 
      channel?: string; 
      task_type?: string;
      user_id?: string;
      limit?: string; 
      offset?: string;
    }
  }>, reply: FastifyReply) => {
    const { status, channel, task_type, user_id, limit, offset } = request.query;
    const result = taskService.list({ 
      status, 
      channel, 
      task_type,
      user_id,
      limit: limit ? parseInt(limit) : undefined, 
      offset: offset ? parseInt(offset) : undefined 
    });
    return result;
  });

  // 获取任务统计
  app.get('/tasks/stats', async () => {
    return taskService.getStats();
  });

  // 搜索任务
  app.get('/tasks/search', async (request: FastifyRequest<{
    Querystring: { q: string; limit?: string }
  }>, reply: FastifyReply) => {
    const { q, limit } = request.query;
    if (!q) {
      return reply.code(400).send({ error: 'Query required' });
    }
    return taskService.search(q, limit ? parseInt(limit) : undefined);
  });

  // 获取单个任务
  app.get('/tasks/:id', async (request: FastifyRequest<{
    Params: { id: string }
  }>, reply: FastifyReply) => {
    const { id } = request.params;
    const task = taskService.get(id);
    if (!task) {
      return reply.code(404).send({ error: 'Task not found' });
    }
    return task;
  });

  // 更新任务
  app.patch('/tasks/:id', async (request: FastifyRequest<{
    Params: { id: string }
  }>, reply: FastifyReply) => {
    const { id } = request.params;
    const task = taskService.update(id, request.body as any);
    if (!task) {
      return reply.code(404).send({ error: 'Task not found' });
    }
    return task;
  });

  // 开始任务
  app.post('/tasks/:id/start', async (request: FastifyRequest<{
    Params: { id: string }
  }>, reply: FastifyReply) => {
    const { id } = request.params;
    const task = taskService.start(id);
    if (!task) {
      return reply.code(404).send({ error: 'Task not found' });
    }
    return task;
  });

  // 完成任务
  app.post('/tasks/:id/complete', async (request: FastifyRequest<{
    Params: { id: string }
    Body: { final_output?: string; llm_called?: boolean; llm_model?: string; llm_tokens_in?: number; llm_tokens_out?: number; llm_cost?: number }
  }>, reply: FastifyReply) => {
    const { id } = request.params;
    const task = taskService.complete(id, request.body);
    if (!task) {
      return reply.code(404).send({ error: 'Task not found' });
    }
    return task;
  });

  // 任务失败
  app.post('/tasks/:id/fail', async (request: FastifyRequest<{
    Params: { id: string }
    Body: { error_type?: string; error_message?: string; error_traceback?: string }
  }>, reply: FastifyReply) => {
    const { id } = request.params;
    const task = taskService.fail(id, request.body);
    if (!task) {
      return reply.code(404).send({ error: 'Task not found' });
    }
    return task;
  });

  // 重试任务
  app.post('/tasks/:id/retry', async (request: FastifyRequest<{
    Params: { id: string }
  }>, reply: FastifyReply) => {
    const { id } = request.params;
    const task = taskService.retry(id);
    if (!task) {
      return reply.code(404).send({ error: 'Task not found or not failed' });
    }
    return task;
  });

  // 删除任务
  app.delete('/tasks/:id', async (request: FastifyRequest<{
    Params: { id: string }
  }>, reply: FastifyReply) => {
    const { id } = request.params;
    const deleted = taskService.delete(id);
    if (!deleted) {
      return reply.code(404).send({ error: 'Task not found' });
    }
    return { success: true };
  });
}