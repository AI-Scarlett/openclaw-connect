// 预算控制服务 (Cost Service)
// 基于 Paperclip 的企业级预算管理实现

import { eq, and, gte, lte, sql, desc } from 'drizzle-orm';
import { db } from '../db/index.js';
import { costEvents, agents, companies, heartbeatRuns, issues, projects, activityLog } from '../db/schema.js';
import type { CostEvent, NewCostEvent } from '../db/schema.js';

export interface CostDateRange {
  from?: Date;
  to?: Date;
}

export interface CostSummary {
  companyId: string;
  spendCents: number;
  budgetCents: number;
  utilizationPercent: number;
}

export interface AgentCostSummary {
  agentId: string;
  agentName: string | null;
  agentStatus: string | null;
  costCents: number;
  inputTokens: number;
  outputTokens: number;
  apiRunCount: number;
  subscriptionRunCount: number;
  subscriptionInputTokens: number;
  subscriptionOutputTokens: number;
}

export interface ProjectCostSummary {
  projectId: string;
  projectName: string | null;
  costCents: number;
  inputTokens: number;
  outputTokens: number;
}

class CostService {
  /**
   * 记录成本事件
   * 每次 Agent 执行后调用，自动累加到 Agent 和公司的月度支出
   * 当 Agent 超出预算时自动暂停
   */
  async createEvent(data: Omit<NewCostEvent, 'companyId'>): Promise<CostEvent> {
    // 1. 获取 Agent 信息验证
    const agent = await db
      .select()
      .from(agents)
      .where(eq(agents.id, data.agentId))
      .then(rows => rows[0] ?? null);

    if (!agent) {
      throw new Error('Agent not found');
    }

    if (agent.companyId !== data.companyId) {
      throw new Error('Agent does not belong to company');
    }

    // 2. 插入成本事件
    const event = await db
      .insert(costEvents)
      .values({ ...data, companyId: agent.companyId })
      .returning()
      .then(rows => rows[0]);

    // 3. 累加到 Agent 的月度支出
    await db
      .update(agents)
      .set({
        spentMonthlyCents: sql`${agents.spentMonthlyCents} + ${event.costCents}`,
        updatedAt: new Date(),
      })
      .where(eq(agents.id, event.agentId));

    // 4. 累加到公司的月度支出
    await db
      .update(companies)
      .set({
        spentMonthlyCents: sql`${companies.spentMonthlyCents} + ${event.costCents}`,
        updatedAt: new Date(),
      })
      .where(eq(companies.id, agent.companyId));

    // 5. 检查 Agent 预算，超限自动暂停
    const updatedAgent = await db
      .select()
      .from(agents)
      .where(eq(agents.id, event.agentId))
      .then(rows => rows[0] ?? null);

    if (
      updatedAgent &&
      updatedAgent.budgetMonthlyCents > 0 &&
      updatedAgent.spentMonthlyCents >= updatedAgent.budgetMonthlyCents &&
      updatedAgent.status === 'active'
    ) {
      await db
        .update(agents)
        .set({ status: 'paused', updatedAt: new Date() })
        .where(eq(agents.id, updatedAgent.id));

      // 记录活动日志
      await this.logActivity(
        updatedAgent.companyId,
        'agent',
        updatedAgent.id,
        'status_changed',
        { oldStatus: 'active', newStatus: 'paused', reason: 'budget_exceeded' }
      );

      console.log(`[CostService] Agent ${updatedAgent.name} exceeded budget (${updatedAgent.spentMonthlyCents}/${updatedAgent.budgetMonthlyCents} cents), paused`);
    }

    return event;
  }

  /**
   * 获取公司成本汇总
   */
  async getSummary(companyId: string, range?: CostDateRange): Promise<CostSummary> {
    const company = await db
      .select()
      .from(companies)
      .where(eq(companies.id, companyId))
      .then(rows => rows[0] ?? null);

    if (!company) {
      throw new Error('Company not found');
    }

    const conditions: ReturnType<typeof eq>[] = [eq(costEvents.companyId, companyId)];
    if (range?.from) conditions.push(gte(costEvents.occurredAt, range.from));
    if (range?.to) conditions.push(lte(costEvents.occurredAt, range.to));

    const [{ total }] = await db
      .select({
        total: sql<number>`coalesce(sum(${costEvents.costCents}), 0)::int`,
      })
      .from(costEvents)
      .where(and(...conditions));

    const spendCents = Number(total);
    const utilization =
      company.budgetMonthlyCents > 0
        ? (spendCents / company.budgetMonthlyCents) * 100
        : 0;

    return {
      companyId,
      spendCents,
      budgetCents: company.budgetMonthlyCents,
      utilizationPercent: Number(utilization.toFixed(2)),
    };
  }

  /**
   * 按 Agent 统计成本
   */
  async getCostsByAgent(companyId: string, range?: CostDateRange): Promise<AgentCostSummary[]> {
    const conditions: ReturnType<typeof eq>[] = [eq(costEvents.companyId, companyId)];
    if (range?.from) conditions.push(gte(costEvents.occurredAt, range.from));
    if (range?.to) conditions.push(lte(costEvents.occurredAt, range.to));

    // 成本汇总
    const costRows = await db
      .select({
        agentId: costEvents.agentId,
        agentName: agents.name,
        agentStatus: agents.status,
        costCents: sql<number>`coalesce(sum(${costEvents.costCents}), 0)::int`,
        inputTokens: sql<number>`coalesce(sum(${costEvents.inputTokens}), 0)::int`,
        outputTokens: sql<number>`coalesce(sum(${costEvents.outputTokens}), 0)::int`,
      })
      .from(costEvents)
      .leftJoin(agents, eq(costEvents.agentId, agents.id))
      .where(and(...conditions))
      .groupBy(costEvents.agentId, agents.name, agents.status)
      .orderBy(desc(sql`coalesce(sum(${costEvents.costCents}), 0)::int`));

    // 运行次数统计
    const runConditions: ReturnType<typeof eq>[] = [eq(heartbeatRuns.companyId, companyId)];
    if (range?.from) runConditions.push(gte(heartbeatRuns.finishedAt, range.from));
    if (range?.to) runConditions.push(lte(heartbeatRuns.finishedAt, range.to));

    const runRows = await db
      .select({
        agentId: heartbeatRuns.agentId,
        apiRunCount: sql<number>`coalesce(sum(case when coalesce((${heartbeatRuns.usageJson} ->> 'billingType'), 'unknown') = 'api' then 1 else 0 end), 0)::int`,
        subscriptionRunCount: sql<number>`coalesce(sum(case when coalesce((${heartbeatRuns.usageJson} ->> 'billingType'), 'unknown') = 'subscription' then 1 else 0 end), 0)::int`,
        subscriptionInputTokens: sql<number>`coalesce(sum(case when coalesce((${heartbeatRuns.usageJson} ->> 'billingType'), 'unknown') = 'subscription' then coalesce((${heartbeatRuns.usageJson} ->> 'inputTokens')::int, 0) else 0 end), 0)::int`,
        subscriptionOutputTokens: sql<number>`coalesce(sum(case when coalesce((${heartbeatRuns.usageJson} ->> 'billingType'), 'unknown') = 'subscription' then coalesce((${heartbeatRuns.usageJson} ->> 'outputTokens')::int, 0) else 0 end), 0)::int`,
      })
      .from(heartbeatRuns)
      .where(and(...runConditions))
      .groupBy(heartbeatRuns.agentId);

    const runRowsByAgent = new Map(runRows.map(row => [row.agentId, row]));

    return costRows.map(row => {
      const runRow = runRowsByAgent.get(row.agentId);
      return {
        ...row,
        apiRunCount: runRow?.apiRunCount ?? 0,
        subscriptionRunCount: runRow?.subscriptionRunCount ?? 0,
        subscriptionInputTokens: runRow?.subscriptionInputTokens ?? 0,
        subscriptionOutputTokens: runRow?.subscriptionOutputTokens ?? 0,
      };
    });
  }

  /**
   * 按项目统计成本
   */
  async getCostsByProject(companyId: string, range?: CostDateRange): Promise<ProjectCostSummary[]> {
    // 关联 issue 和 project
    const issueIdAsText = sql<string>`${issues.id}::text`;
    const runProjectLinks = db
      .selectDistinctOn([activityLog.runId, issues.projectId], {
        runId: activityLog.runId,
        projectId: issues.projectId,
      })
      .from(activityLog)
      .innerJoin(
        issues,
        and(
          eq(activityLog.entityType, 'issue'),
          eq(activityLog.entityId, issueIdAsText),
        ),
      )
      .where(
        and(
          eq(activityLog.companyId, companyId),
          eq(issues.companyId, companyId),
          activityLog.runId,
          issues.projectId,
        ),
      )
      .orderBy(activityLog.runId, issues.projectId, desc(activityLog.createdAt))
      .as('run_project_links');

    const conditions: ReturnType<typeof eq>[] = [eq(heartbeatRuns.companyId, companyId)];
    if (range?.from) conditions.push(gte(heartbeatRuns.finishedAt, range.from));
    if (range?.to) conditions.push(lte(heartbeatRuns.finishedAt, range.to));

    const costCentsExpr = sql<number>`coalesce(sum(round(coalesce((${heartbeatRuns.usageJson} ->> 'costUsd')::numeric, 0) * 100)), 0)::int`;

    return db
      .select({
        projectId: runProjectLinks.projectId,
        projectName: projects.name,
        costCents: costCentsExpr,
        inputTokens: sql<number>`coalesce(sum(coalesce((${heartbeatRuns.usageJson} ->> 'inputTokens')::int, 0)), 0)::int`,
        outputTokens: sql<number>`coalesce(sum(coalesce((${heartbeatRuns.usageJson} ->> 'outputTokens')::int, 0)), 0)::int`,
      })
      .from(runProjectLinks)
      .innerJoin(heartbeatRuns, eq(runProjectLinks.runId, heartbeatRuns.id))
      .innerJoin(projects, eq(runProjectLinks.projectId, projects.id))
      .where(and(...conditions))
      .groupBy(runProjectLinks.projectId, projects.name)
      .orderBy(desc(costCentsExpr));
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

  /**
   * 重置月度预算（月初自动调用）
   */
  async resetMonthlyBudgets(companyId: string) {
    // 重置公司
    await db
      .update(companies)
      .set({
        spentMonthlyCents: 0,
        updatedAt: new Date(),
      })
      .where(eq(companies.id, companyId));

    // 重置所有 Agent
    await db
      .update(agents)
      .set({
        spentMonthlyCents: 0,
        status: 'active', // 重新激活之前因预算暂停的 Agent
        updatedAt: new Date(),
      })
      .where(eq(agents.companyId, companyId));

    console.log(`[CostService] Monthly budgets reset for company ${companyId}`);
  }
}

export const costService = new CostService();