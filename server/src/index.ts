// OpenClaw Connect Enterprise - Server Entry Point

import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import dotenv from 'dotenv';
import { registerRoutes } from './routes/index.js';
import { logger } from './logger.js';
import { initDb } from './db/init.js';

dotenv.config();

const PORT = parseInt(process.env.PORT || '3100', 10);
const HOST = process.env.HOST || '0.0.0.0';

async function buildApp() {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL || 'info',
    },
  });

  // CORS
  await app.register(cors, {
    origin: process.env.CORS_ORIGIN || true,
    credentials: true,
  });

  // JWT
  await app.register(jwt, {
    secret: process.env.JWT_SECRET || 'openclaw-connect-secret-change-in-production',
  });

  // 注册路由
  await registerRoutes(app);

  // 全局错误处理
  app.setErrorHandler((error, request, reply) => {
    logger.error(error);
    
    if (error.validation) {
      return reply.code(400).send({
        error: 'Validation Error',
        details: error.validation,
      });
    }

    if (error.statusCode) {
      return reply.code(error.statusCode).send({
        error: error.message,
      });
    }

    return reply.code(500).send({
      error: 'Internal Server Error',
    });
  });

  return app;
}

async function start() {
  // 初始化数据库
  await initDb();
  
  const app = await buildApp();

  try {
    await app.listen({ port: PORT, host: HOST });
    logger.info(`OpenClaw Connect Enterprise server running on http://${HOST}:${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();