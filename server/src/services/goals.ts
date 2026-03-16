// 目标服务 (Goal Service)

import { eq, and, desc, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { goals, issues, activityLog } from '../db/schema.js';
import type { Goal, NewGoal } from '../db/schema.js';

class GoalService {
  /**
   * 创建目标
   */
  async create(data: Omit<NewGoal, 'id' | 'createdAt' | 'updatedAt'>): Promise<Goal> {
    const goal = await db
      .insert(goals)
      .values({
        ...data,
        status: data.status || 'active',
      })
      .returning()
      .then(rows => rows[0]);

    await this.logActivity(
      data.companyId,
      'goal',
      goal.id,
      'created',
      { title: goal.title }
    );

    return goal;
  }

  /**
   * 更新目标
   */
  async update(goalId: string, data: Partial<NewGoal>): Promise<Goal> {
    const existing = await this.getById(goalId);
    if (!existing) {
      throw new Error('Goal not found');
    }

    const updated = await db
      .update(goals)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(goals.id, goalId))
      .returning()
      .then(rows => rows[0]);

    await this.logActivity(
      existing.companyId,
      'goal',
      goalId,
      'updated',
      { changes: Object.keys(data) }
    );

    return updated;
  }

  /**
   * 获取目标列表
   */
  async list(companyId: string, status?: string): Promise<Goal[]> {
    const conditions: ReturnType<typeof eq>[] = [eq(goals.companyId, companyId)];
    if (status) {
      conditions.push(eq(goals.status, status));
    }

    return db
      .select()
      .from(goals)
      .where(and(...conditions))
      .orderBy(desc(goals.updatedAt));
  }

  /**
   * 获取单个目标
   */
  async getById(goalId: string): Promise<Goal | null> {
    return db
      .select()
      .from(goals)
      .where(eq(goals.id, goalId))
      .then(rows => rows[0] ?? null);
  }

  /**
   * 删除目标
   */
  async delete(goalId: string): Promise<void> {
    const goal = await this.getById(goalId);
    if (!goal) {
      throw new Error('Goal not found');
    }

    await db
      .delete(goals)
      .where(eq(goals.id, goalId));

    await this.logActivity(
      goal.companyId,
      'goal',
      goalId,
      'deleted',
      { title: goal.title }
    );
  }

  /**
   * 获取目标关联的任务
   */
  async getRelatedIssues(goalId: string) {
    return db
      .select()
      .from(issues)
      .where(eq(issues.goalId, goalId))
      .orderBy(issues.updatedAt);
  }

  /**
   * 目标进度统计
   */
  async getProgress(goalId: string) {
    const goal = await this.getById(goalId);
    if (!goal) {
      throw new Error('Goal not found');
    }

    const stats = await db
      .select({
        status: issues.status,
        count: sql<number>`count(*)`,
      })
      .from(issues)
      .where(eq(issues.goalId, goalId))
      .groupBy(issues.status);

    const total = stats.reduce((sum, row) => sum + Number(row.count), 0);
    const completed = stats
      .filter(row => row.status === 'completed')
      .reduce((sum, row) => sum + Number(row.count), 0);

    return {
      goal,
      progress: total > 0 ? Math.round((completed / total) * 100) : 0,
      total,
      completed,
      pending: total - completed,
    };
  }

  /**
   * 记录活动日志
   */
  private async logActivity(
    companyId: string,
    entityType: string,
    entityId: string,
    action: string,
    details: Record<string, unknown>
  ) {
    await db.insert(activityLog).values({
      companyId,
      entityType,
      entityId,
      action,
      details,
      actorType: 'system',
      createdAt: new Date(),
    });
  }
}

export const goalService = new GoalService();