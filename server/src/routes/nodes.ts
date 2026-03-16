// Nodes API 路由 - 节点管理

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';

interface Node {
  id: string;
  name: string;
  status: string;
  lastHeartbeat: string;
  ip: string;
  agentId?: string;
}

// 内存存储（测试用）
const nodes: Map<string, Node> = new Map();

// 注册节点
const registerSchema = z.object({
  nodeId: z.string(),
  name: z.string(),
  agentId: z.string().optional(),
});

// 更新心跳
const heartbeatSchema = z.object({
  status: z.enum(['online', 'offline', 'busy', 'idle']).optional(),
});

export async function nodeRoutes(app: FastifyInstance) {
  // 获取所有节点
  app.get('/', async (request: FastifyRequest, reply: FastifyReply) => {
    return Array.from(nodes.values());
  });

  // 获取单个节点
  app.get('/:nodeId', async (request: FastifyRequest<{
    Params: { nodeId: string }
  }>, reply: FastifyReply) => {
    const { nodeId } = request.params;
    const node = nodes.get(nodeId);
    if (!node) {
      return reply.code(404).send({ error: 'Node not found' });
    }
    return node;
  });

  // 注册节点
  app.post('/register', async (request: FastifyRequest<{
    Body: { nodeId: string; name: string; agentId?: string }
  }>, reply: FastifyReply) => {
    const data = registerSchema.parse(request.body);
    
    const node: Node = {
      id: data.nodeId,
      name: data.name,
      status: 'online',
      lastHeartbeat: new Date().toISOString(),
      ip: request.ip,
      agentId: data.agentId,
    };
    
    nodes.set(data.nodeId, node);
    
    return reply.code(201).send({ 
      success: true, 
      nodeId: data.nodeId,
      message: 'Node registered successfully'
    });
  });

  // 更新心跳
  app.post('/:nodeId/heartbeat', async (request: FastifyRequest<{
    Params: { nodeId: string }
    Body: { status?: string }
  }>, reply: FastifyReply) => {
    const { nodeId } = request.params;
    const data = heartbeatSchema.parse(request.body);
    
    const node = nodes.get(nodeId);
    if (!node) {
      return reply.code(404).send({ error: 'Node not found' });
    }
    
    node.lastHeartbeat = new Date().toISOString();
    if (data.status) {
      node.status = data.status;
    }
    
    return { success: true, node };
  });

  // 删除节点
  app.delete('/:nodeId', async (request: FastifyRequest<{
    Params: { nodeId: string }
  }>, reply: FastifyReply) => {
    const { nodeId } = request.params;
    
    if (!nodes.has(nodeId)) {
      return reply.code(404).send({ error: 'Node not found' });
    }
    
    nodes.delete(nodeId);
    return { success: true };
  });

  // 获取节点任务（模拟）
  app.get('/:nodeId/tasks', async (request: FastifyRequest<{
    Params: { nodeId: string }
  }>, reply: FastifyReply) => {
    const { nodeId } = request.params;
    
    if (!nodes.has(nodeId)) {
      return reply.code(404).send({ error: 'Node not found' });
    }
    
    // 返回空任务列表
    return { tasks: [], nodeId };
  });
}