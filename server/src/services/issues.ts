// 任务/工单服务 (Issue Service)
// 基于 Paperclip 的任务管理系统

import { eq, and, desc, isNull, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { issues, agents, projects, activityLog } from '../db/schema.js';
import type { Issue, NewIssue } from '../db/schema.js';

const CHECKOUT_EXPIRY_MINUTES = 30;

class IssueService {
  /**
   * 创建任务
   */
  async create(data: Omit<NewIssue, 'id' | 'createdAt' | 'updatedAt'>): Promise<Issue> {
    const issue = await db
      .insert(issues)
      .values({
        ...data,
        status: data.status || 'open',
        priority: data.priority || 'medium',
      })
      .returning()
      .then(rows => rows[0]);

    await this.logActivity(
      data.companyId,
      'issue',
      issue.id,
      'created',
      { title: issue.title }
    );

    return issue;
  }

  /**
   * 更新任务
   */
  async update(issueId: string, data: Partial<NewIssue>): Promise<Issue> {
    const existing = await this.getById(issueId);
    if (!existing) {
      throw new Error('Issue not found');
    }

    const updated = await db
      .update(issues)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(issues.id, issueId))
      .returning()
      .then(rows => rows[0]);

    // 如果完成，记录完成时间
    if (data.status === 'completed' && existing.status !== 'completed') {
      await db
        .update(issues)
        .set({ completedAt: new Date() })
        .where(eq(issues.id, issueId));
    }

    await this.logActivity(
      existing.companyId,
      'issue',
      issueId,
      'updated',
      { changes: Object.keys(data) }
    );

    return updated;
  }

  /**
   * 分配任务
   */
  async assign(issueId: string, assigneeId: string): Promise<Issue> {
    const issue = await this.getById(issueId);
    if (!issue) {
      throw new Error('Issue not found');
    }

    const agent = await db
      .select()
      .from(agents)
      .where(eq(agents.id, assigneeId))
      .then(rows => rows[0]);

    if (!agent) {
      throw new Error('Agent not found');
    }

    return this.update(issueId, { 
      assigneeId,
      status: 'in_progress',
    });
  }

  /**
   * 取消分配
   */
  async unassign(issueId: string): Promise<Issue> {
    const issue = await this.getById(issueId);
    if (!issue) {
      throw new Error('Issue not found');
    }

    await db
      .update(issues)
      .set({
        assigneeId: null,
        checkoutSessionId: null,
        checkoutExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(issues.id, issueId));

    return this.getById(issueId) as Promise<Issue>;
  }

  /**
   * 签出任务（防止重复执行）
   * 返回签出会话 ID，用于后续完成/abort
   */
  async checkout(issueId: string, agentId: string): Promise<{ sessionId: string; expiresAt: Date }> {
    const issue = await this.getById(issueId);
    if (!issue) {
      throw new Error('Issue not found');
    }

    // 检查是否已被签出
    if (issue.checkoutSessionId && issue.checkoutExpiresAt) {
      if (new Date() < issue.checkoutExpiresAt && issue.assigneeId !== agentId) {
        throw new Error('Issue is already checked out by another agent');
      }
    }

    const sessionId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + CHECKOUT_EXPIRY_MINUTES * 60 * 1000);

    await db
      .update(issues)
      .set({
        checkoutSessionId: sessionId,
        checkoutExpiresAt: expiresAt,
        assigneeId: agentId,
        status: 'in_progress',
        updatedAt: new Date(),
      })
      .where(eq(issues.id, issueId));

    await this.logActivity(
      issue.companyId,
      'issue',
      issueId,
      'checked_out',
      { agentId, sessionId }
    );

    return { sessionId, expiresAt };
  }

  /**
   * 完成签出
   */
  async completeCheckout(issueId: string, sessionId: string): Promise<Issue> {
    const issue = await this.getById(issueId);
    if (!issue) {
      throw new Error('Issue not found');
    }

    if (issue.checkoutSessionId !== sessionId) {
      throw new Error('Invalid session ID');
    }

    return this.update(issueId, {
      status: 'completed',
      checkoutSessionId: null,
      checkoutExpiresAt: null,
      completedAt: new Date(),
    });
  }

  /**
   * 取消签出
   */
  async abortCheckout(issueId: string, sessionId: string): Promise<Issue> {
    const issue = await this.getById(issueId);
    if (!issue) {
      throw new Error('Issue not found');
    }

    if (issue.checkoutSessionId !== sessionId) {
      throw new Error('Invalid session ID');
    }

    await db
      .update(issues)
      .set({
        checkoutSessionId: null,
        checkoutExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(issues.id, issueId));

    return this.getById(issueId) as Promise<Issue>;
  }

  /**
   * 获取任务列表
   */
  async list(companyId: string, options?: {
    status?: string;
    projectId?: string;
    assigneeId?: string;
    priority?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ issues: Issue[]; total: number }> {
    const conditions: ReturnType<typeof eq>[] = [eq(issues.companyId, companyId)];
    
    if (options?.status) {
      conditions.push(eq(issues.status, options.status as any));
    }
    if (options?.projectId) {
      conditions.push(eq(issues.projectId, options.projectId));
    }
    if (options?.assigneeId) {
      conditions.push(eq(issues.assigneeId, options.assigneeId));
    }
    if (options?.priority) {
      conditions.push(eq(issues.priority, options.priority));
    }

    const [listResult, countResult] = await Promise.all([
      db
        .select()
        .from(issues)
        .where(and(...conditions))
        .orderBy(desc(issues.updatedAt))
        .limit(options?.limit ?? 50)
        .offset(options?.offset ?? 0),
      db
        .select({ count: sql<number>`count(*)` })
        .from(issues)
        .where(and(...conditions)),
    ]);

    return {
      issues: listResult,
      total: Number(countResult[0]?.count ?? 0),
    };
  }

  /**
   * 获取单个任务
   */
  async getById(issueId: string): Promise<Issue | null> {
    return db
      .select()
      .from(issues)
      .where(eq(issues.id, issueId))
      .then(rows => rows[0] ?? null);
  }

  /**
   * 获取待分配任务
   */
  async getUnassigned(companyId: string, limit = 20): Promise<Issue[]> {
    return db
      .select()
      .from(issues)
      .where(and(
        eq(issues.companyId, companyId),
        eq(issues.status, 'open'),
        isNull(issues.assigneeId)
      ))
      .orderBy(desc(issues.priority))
      .limit(limit);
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

export const issueService = new IssueService();