// 心跳运行服务 (Heartbeat Run Service)
// 任务执行引擎

import { eq, and, desc, sql, isNull } from 'drizzle-orm';
import { db } from '../db/index.js';
import { 
  heartbeatRuns, 
  agents, 
  costEvents,
  agentTaskSessions,
  issues 
} from '../db/schema.js';
import type { HeartbeatRun, NewHeartbeatRun } from '../db/schema.js';
import { costService } from './costs.js';

const MAX_CONCURRENT_RUNS = 5;

class HeartbeatService {
  // 正在运行的任务
  private runningTasks = new Map<string, Promise<HeartbeatRun>>();

  /**
   * 创建运行记录
   */
  async createRun(data: {
    companyId: string;
    agentId: string;
    invocationSource: string;
    triggerDetail?: string;
  }): Promise<HeartbeatRun> {
    // 检查 Agent 是否活跃
    const agent = await db
      .select()
      .from(agents)
      .where(eq(agents.id, data.agentId))
      .then(rows => rows[0]);

    if (!agent) {
      throw new Error('Agent not found');
    }

    if (agent.status !== 'active') {
      throw new Error('Agent is not active');
    }

    // 检查预算
    if (agent.budgetMonthlyCents > 0 && agent.spentMonthlyCents >= agent.budgetMonthlyCents) {
      throw new Error('Agent exceeded budget');
    }

    // 检查并发限制
    const runningCount = await this.getRunningCount(data.agentId);
    if (runningCount >= MAX_CONCURRENT_RUNS) {
      throw new Error('Too many concurrent runs');
    }

    const run = await db
      .insert(heartbeatRuns)
      .values({
        companyId: data.companyId,
        agentId: data.agentId,
        invocationSource: data.invocationSource,
        triggerDetail: data.triggerDetail,
        status: 'pending',
      })
      .returning()
      .then(rows => rows[0]);

    return run;
  }

  /**
   * 开始运行
   */
  async startRun(runId: string): Promise<HeartbeatRun> {
    const run = await this.getById(runId);
    if (!run) {
      throw new Error('Run not found');
    }

    if (run.status !== 'pending' && run.status !== 'running') {
      throw new Error('Run cannot be started');
    }

    const updated = await db
      .update(heartbeatRuns)
      .set({
        status: 'running',
        startedAt: new Date(),
      })
      .where(eq(heartbeatRuns.id, runId))
      .returning()
      .then(rows => rows[0]);

    return updated;
  }

  /**
   * 完成运行
   */
  async completeRun(runId: string, result: {
    usage?: {
      inputTokens: number;
      outputTokens: number;
      costUsd: number;
      billingType?: string;
    };
    error?: string;
    exitCode?: number;
    sessionIdAfter?: string;
  }): Promise<HeartbeatRun> {
    const run = await this.getById(runId);
    if (!run) {
      throw new Error('Run not found');
    }

    // 计算成本（如果提供了 usage）
    if (result.usage) {
      const costCents = Math.round(result.usage.costUsd * 100);
      
      if (costCents > 0) {
        await costService.createEvent({
          companyId: run.companyId,
          agentId: run.agentId,
          costCents,
          inputTokens: result.usage.inputTokens,
          outputTokens: result.usage.outputTokens,
          runId: run.id,
        });
      }
    }

    const updated = await db
      .update(heartbeatRuns)
      .set({
        status: result.error ? 'failed' : 'completed',
        finishedAt: new Date(),
        error: result.error,
        exitCode: result.exitCode,
        usageJson: result.usage || null,
        sessionIdAfter: result.sessionIdAfter,
        updatedAt: new Date(),
      })
      .where(eq(heartbeatRuns.id, runId))
      .returning()
      .then(rows => rows[0]);

    return updated;
  }

  /**
   * 取消运行
   */
  async cancelRun(runId: string): Promise<HeartbeatRun> {
    const run = await this.getById(runId);
    if (!run) {
      throw new Error('Run not found');
    }

    if (run.status === 'completed' || run.status === 'failed') {
      throw new Error('Run already finished');
    }

    const updated = await db
      .update(heartbeatRuns)
      .set({
        status: 'cancelled',
        finishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(heartbeatRuns.id, runId))
      .returning()
      .then(rows => rows[0]);

    return updated;
  }

  /**
   * 获取运行列表
   */
  async list(companyId: string, options?: {
    agentId?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ runs: HeartbeatRun[]; total: number }> {
    const conditions: ReturnType<typeof eq>[] = [eq(heartbeatRuns.companyId, companyId)];

    if (options?.agentId) {
      conditions.push(eq(heartbeatRuns.agentId, options.agentId));
    }
    if (options?.status) {
      conditions.push(eq(heartbeatRuns.status, options.status as any));
    }

    const [listResult, countResult] = await Promise.all([
      db
        .select()
        .from(heartbeatRuns)
        .where(and(...conditions))
        .orderBy(desc(heartbeatRuns.startedAt))
        .limit(options?.limit ?? 50)
        .offset(options?.offset ?? 0),
      db
        .select({ count: sql<number>`count(*)` })
        .from(heartbeatRuns)
        .where(and(...conditions)),
    ]);

    return {
      runs: listResult,
      total: Number(countResult[0]?.count ?? 0),
    };
  }

  /**
   * 获取单个运行
   */
  async getById(runId: string): Promise<HeartbeatRun | null> {
    return db
      .select()
      .from(heartbeatRuns)
      .where(eq(heartbeatRuns.id, runId))
      .then(rows => rows[0] ?? null);
  }

  /**
   * 获取 Agent 的运行统计
   */
  async getStats(agentId: string, days = 30) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const stats = await db
      .select({
        status: heartbeatRuns.status,
        count: sql<number>`count(*)`,
        totalCost: sql<number>`coalesce(sum(${heartbeatRuns.usageJson}->>'costUsd'), 0)::numeric`,
      })
      .from(heartbeatRuns)
      .where(and(
        eq(heartbeatRuns.agentId, agentId),
        sql`${heartbeatRuns.startedAt} >= ${since}`
      ))
      .groupBy(heartbeatRuns.status);

    return stats.reduce((acc, row) => {
      acc[row.status] = {
        count: Number(row.count),
        cost: Number(row.totalCost),
      };
      return acc;
    }, {} as Record<string, { count: number; cost: number }>);
  }

  /**
   * 获取运行中的任务数
   */
  private async getRunningCount(agentId: string): Promise<number> {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(heartbeatRuns)
      .where(and(
        eq(heartbeatRuns.agentId, agentId),
        eq(heartbeatRuns.status, 'running')
      ));
    return Number(result[0]?.count ?? 0);
  }
}

export const heartbeatService = new HeartbeatService();