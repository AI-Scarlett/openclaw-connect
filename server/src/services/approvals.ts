// 审批服务 (Approval Service)

import { eq, and, desc, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { approvals, agents, companies, activityLog } from '../db/schema.js';
import type { Approval, NewApproval } from '../db/schema.js';

class ApprovalService {
  /**
   * 创建审批请求
   */
  async create(data: Omit<NewApproval, 'id' | 'createdAt' | 'updatedAt'>): Promise<Approval> {
    // 验证公司存在
    const company = await db
      .select()
      .from(companies)
      .where(eq(companies.id, data.companyId))
      .then(rows => rows[0]);

    if (!company) {
      throw new Error('Company not found');
    }

    const approval = await db
      .insert(approvals)
      .values({
        ...data,
        status: 'pending',
      })
      .returning()
      .then(rows => rows[0]);

    await this.logActivity(
      data.companyId,
      'approval',
      approval.id,
      'created',
      { type: approval.type, targetId: approval.targetId }
    );

    return approval;
  }

  /**
   * 审批通过
   */
  async approve(approvalId: string, approvedBy: string, reason?: string): Promise<Approval> {
    const approval = await this.getById(approvalId);
    if (!approval) {
      throw new Error('Approval not found');
    }

    if (approval.status !== 'pending') {
      throw new Error('Approval is not pending');
    }

    const updated = await db
      .update(approvals)
      .set({
        status: 'approved',
        approvedBy,
        approvedAt: new Date(),
        reason,
        updatedAt: new Date(),
      })
      .where(eq(approvals.id, approvalId))
      .returning()
      .then(rows => rows[0]);

    // 根据审批类型执行相应操作
    await this.executeApprovalAction(approval, true);

    await this.logActivity(
      approval.companyId,
      'approval',
      approvalId,
      'approved',
      { type: approval.type, approvedBy }
    );

    return updated;
  }

  /**
   * 审批拒绝
   */
  async reject(approvalId: string, approvedBy: string, rejectionReason: string): Promise<Approval> {
    const approval = await this.getById(approvalId);
    if (!approval) {
      throw new Error('Approval not found');
    }

    if (approval.status !== 'pending') {
      throw new Error('Approval is not pending');
    }

    const updated = await db
      .update(approvals)
      .set({
        status: 'rejected',
        approvedBy,
        approvedAt: new Date(),
        rejectionReason,
        updatedAt: new Date(),
      })
      .where(eq(approvals.id, approvalId))
      .returning()
      .then(rows => rows[0]);

    await this.logActivity(
      approval.companyId,
      'approval',
      approvalId,
      'rejected',
      { type: approval.type, approvedBy, rejectionReason }
    );

    return updated;
  }

  /**
   * 获取审批列表
   */
  async list(companyId: string, options?: {
    status?: string;
    type?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ approvals: Approval[]; total: number }> {
    const conditions: ReturnType<typeof eq>[] = [eq(approvals.companyId, companyId)];

    if (options?.status) {
      conditions.push(eq(approvals.status, options.status as 'pending' | 'approved' | 'rejected'));
    }
    if (options?.type) {
      conditions.push(eq(approvals.type, options.type));
    }

    const [listResult, countResult] = await Promise.all([
      db
        .select()
        .from(approvals)
        .where(and(...conditions))
        .orderBy(desc(approvals.createdAt))
        .limit(options?.limit ?? 50)
        .offset(options?.offset ?? 0),
      db
        .select({ count: sql<number>`count(*)` })
        .from(approvals)
        .where(and(...conditions)),
    ]);

    return {
      approvals: listResult,
      total: Number(countResult[0]?.count ?? 0),
    };
  }

  /**
   * 获取待审批列表
   */
  async getPending(companyId: string): Promise<Approval[]> {
    return db
      .select()
      .from(approvals)
      .where(and(
        eq(approvals.companyId, companyId),
        eq(approvals.status, 'pending')
      ))
      .orderBy(desc(approvals.createdAt));
  }

  /**
   * 获取单个审批
   */
  async getById(approvalId: string): Promise<Approval | null> {
    return db
      .select()
      .from(approvals)
      .where(eq(approvals.id, approvalId))
      .then(rows => rows[0] ?? null);
  }

  /**
   * 执行审批通过后的操作
   */
  private async executeApprovalAction(approval: Approval, approved: boolean) {
    if (!approved) return;

    switch (approval.type) {
      case 'agent_hire': {
        // Agent 招聘 - 激活 Agent
        if (approval.targetId) {
          await db
            .update(agents)
            .set({ status: 'active', updatedAt: new Date() })
            .where(eq(agents.id, approval.targetId));
        }
        break;
      }
      case 'agent_fire': {
        // Agent 解雇 - 终止 Agent
        if (approval.targetId) {
          await db
            .update(agents)
            .set({ status: 'terminated', updatedAt: new Date() })
            .where(eq(agents.id, approval.targetId));
        }
        break;
      }
      case 'budget_change': {
        // 预算变更 - 已通过 setBudget 处理
        break;
      }
      case 'task_approval': {
        // 任务审批 - 可以在 issue service 中处理
        break;
      }
      default:
        console.log(`[ApprovalService] Unknown approval type: ${approval.type}`);
    }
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

export const approvalService = new ApprovalService();