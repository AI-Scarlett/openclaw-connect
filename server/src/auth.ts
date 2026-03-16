// 认证中间件

import { FastifyRequest, FastifyReply } from 'fastify';

declare module 'fastify' {
  interface FastifyRequest {
    userId?: string;
    companyId?: string;
  }
}

export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();
    request.userId = request.user.id as string;
    request.companyId = (request.user as any).companyId;
  } catch (err) {
    reply.code(401).send({ error: 'Unauthorized', message: 'Invalid or missing token' });
  }
}

// 可选认证（不强制）
export async function optionalAuth(request: FastifyRequest) {
  try {
    await request.jwtVerify();
    request.userId = request.user.id as string;
    request.companyId = (request.user as any).companyId;
  } catch (err) {
    // ignore
  }
}

// 生成 Token
export function generateToken(payload: { id: string; email: string; companyId?: string }, secret: string): string {
  // 简化版 JWT 生成
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = 'SIGNATURE_PLACEHOLDER'; // 生产环境需要用 crypto
  
  return `${header}.${body}.${signature}`;
}