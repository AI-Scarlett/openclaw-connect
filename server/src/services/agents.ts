// Agent 服务 (Agent Service)
// 基于 Paperclip 的企业级 Agent 管理

import { eq, and, desc, ne, inArray } from 'drizzle-orm';
import { createHash, randomBytes } from 'node:crypto';
import { db } from '../db/index.js';
import { 
  agents, 
  agentConfigRevisions, 
  agentApiKeys,
  companies,
  activityLog 
} from '../db/schema.js';
import type { Agent, NewAgent, Agent as AgentType } from '../db/schema.js';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function createToken(): string {
  return `oc_${randomBytes(24).toString('hex')}`;
}

const CONFIG_REVISION_FIELDS = [
  'name',
  'role',
  'title',
  'reportsTo',
  'capabilities',
  'adapterType',
  'adapterConfig',
  'runtimeConfig',
  'budgetMonthlyCents',
  'metadata',
] as const;

interface AgentConfigSnapshot {
  name: string;
  role: string;
  title: string | null;
  reportsTo: string | null;
  capabilities: string | null;
  adapterType: string;
  adapterConfig: Record<string, unknown>;
  runtimeConfig: Record<string, unknown>;
  budgetMonthlyCents: number;
  metadata: Record<string, unknown> | null;
}

interface RevisionMetadata {
  createdByAgentId?: string | null;
  createdByUserId?: string | null;
  source?: string;
  rolledBackFromRevisionId?: string | null;
}

class AgentService {
  /**
   * 创建 Agent（招聘）
   */
  async create(data: Omit<NewAgent, 'id' | 'createdAt' | 'updatedAt'>, metadata?: RevisionMetadata): Promise<Agent> {
    // 验证公司存在
    const company = await db
      .select()
      .from(companies)
      .where(eq(companies.id, data.companyId))
      .then(rows => rows[0]);

    if (!company) {
      throw new Error('Company not found');
    }

    // 检查 shortname 唯一性
    if (data.shortname) {
      const existing = await db
        .select()
        .from(agents)
        .where(and(
          eq(agents.companyId, data.companyId),
          eq(agents.shortname, data.shortname)
        ))
        .then(rows => rows[0]);

      if (existing) {
        throw new Error('Shortname already exists');
      }
    }

    // 创建 Agent
    const agent = await db
      .insert(agents)
      .values({
        ...data,
        status: data.status || 'active',
        budgetMonthlyCents: data.budgetMonthlyCents ?? 0,
        spentMonthlyCents: 0,
      })
      .returning()
      .then(rows => rows[0]);

    // 创建配置快照
    await this.createRevision(agent.id, agent as unknown as AgentConfigSnapshot, metadata);

    // 记录活动
    await this.logActivity(
      data.companyId,
      'agent',
      agent.id,
      'created',
      { name: agent.name, role: agent.role }
    );

    return agent;
  }

  /**
   * 更新 Agent
   */
  async update(agentId: string, data: Partial<NewAgent>, metadata?: RevisionMetadata): Promise<Agent> {
    const existing = await this.getById(agentId);
    if (!existing) {
      throw new Error('Agent not found');
    }

    // 检查 shortname 唯一性
    if (data.shortname && data.shortname !== existing.shortname) {
      const conflict = await db
        .select()
        .from(agents)
        .where(and(
          eq(agents.companyId, existing.companyId),
          eq(agents.shortname, data.shortname)
        ))
        .then(rows => rows[0]);

      if (conflict && conflict.id !== agentId) {
        throw new Error('Shortname already exists');
      }
    }

    // 预算字段特殊处理
    if (data.budgetMonthlyCents !== undefined) {
      data.budgetMonthlyCents = Math.max(0, Math.floor(data.budgetMonthlyCents));
    }

    const updated = await db
      .update(agents)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(agents.id, agentId))
      .returning()
      .then(rows => rows[0]);

    // 如果有配置变更，创建版本快照
    const hasConfigChange = CONFIG_REVISION_FIELDS.some(field => 
      data[field as keyof typeof data] !== undefined
    );
    
    if (hasConfigChange) {
      await this.createRevision(agentId, updated as unknown as AgentConfigSnapshot, metadata);
    }

    // 记录活动
    await this.logActivity(
      existing.companyId,
      'agent',
      agentId,
      'updated',
      { changes: Object.keys(data) }
    );

    return updated;
  }

  /**
   * 暂停 Agent
   */
  async pause(agentId: string): Promise<Agent> {
    const agent = await this.getById(agentId);
    if (!agent) {
      throw new Error('Agent not found');
    }

    if (agent.status !== 'active') {
      throw new Error('Agent is not active');
    }

    const updated = await db
      .update(agents)
      .set({ status: 'paused', updatedAt: new Date() })
      .where(eq(agents.id, agentId))
      .returning()
      .then(rows => rows[0]);

    await this.logActivity(
      agent.companyId,
      'agent',
      agentId,
      'status_changed',
      { oldStatus: 'active', newStatus: 'paused' }
    );

    return updated;
  }

  /**
   * 恢复 Agent
   */
  async resume(agentId: string): Promise<Agent> {
    const agent = await this.getById(agentId);
    if (!agent) {
      throw new Error('Agent not found');
    }

    if (agent.status !== 'paused') {
      throw new Error('Agent is not paused');
    }

    // 检查预算是否已恢复
    if (agent.budgetMonthlyCents > 0 && agent.spentMonthlyCents >= agent.budgetMonthlyCents) {
      throw new Error('Cannot resume: budget exceeded. Please increase budget first.');
    }

    const updated = await db
      .update(agents)
      .set({ status: 'active', updatedAt: new Date() })
      .where(eq(agents.id, agentId))
      .returning()
      .then(rows => rows[0]);

    await this.logActivity(
      agent.companyId,
      'agent',
      agentId,
      'status_changed',
      { oldStatus: 'paused', newStatus: 'active' }
    );

    return updated;
  }

  /**
   * 解雇 Agent（终止）
   */
  async terminate(agentId: string): Promise<Agent> {
    const agent = await this.getById(agentId);
    if (!agent) {
      throw new Error('Agent not found');
    }

    const updated = await db
      .update(agents)
      .set({ status: 'terminated', updatedAt: new Date() })
      .where(eq(agents.id, agentId))
      .returning()
      .then(rows => rows[0]);

    await this.logActivity(
      agent.companyId,
      'agent',
      agentId,
      'status_changed',
      { oldStatus: agent.status, newStatus: 'terminated' }
    );

    return updated;
  }

  /**
   * 获取 Agent 列表
   */
  async list(companyId: string, options?: {
    status?: string;
    role?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ agents: Agent[]; total: number }> {
    const conditions: ReturnType<typeof eq>[] = [eq(agents.companyId, companyId)];
    
    if (options?.status) {
      conditions.push(eq(agents.status, options.status as 'active' | 'paused' | 'terminated'));
    }
    
    if (options?.role) {
      conditions.push(eq(agents.role, options.role));
    }

    const [listResult, countResult] = await Promise.all([
      db
        .select()
        .from(agents)
        .where(and(...conditions))
        .orderBy(desc(agents.updatedAt))
        .limit(options?.limit ?? 50)
        .offset(options?.offset ?? 0),
      db
        .select({ count: sql<number>`count(*)` })
        .from(agents)
        .where(and(...conditions)),
    ]);

    return {
      agents: listResult,
      total: Number(countResult[0]?.count ?? 0),
    };
  }

  /**
   * 获取单个 Agent
   */
  async getById(agentId: string): Promise<Agent | null> {
    return db
      .select()
      .from(agents)
      .where(eq(agents.id, agentId))
      .then(rows => rows[0] ?? null);
  }

  /**
   * 获取组织架构（树形）
   */
  async getOrgChart(companyId: string): Promise<Agent[]> {
    return db
      .select()
      .from(agents)
      .where(and(
        eq(agents.companyId, companyId),
        ne(agents.status, 'terminated')
      ))
      .orderBy(agents.role, agents.name);
  }

  /**
   * 生成 API Key
   */
  async createApiKey(agentId: string, name: string): Promise<{ key: string; id: string }> {
    const agent = await this.getById(agentId);
    if (!agent) {
      throw new Error('Agent not found');
    }

    const key = createToken();
    const keyHash = hashToken(key);

    const apiKey = await db
      .insert(agentApiKeys)
      .values({
        agentId,
        name,
        keyHash,
        createdAt: new Date(),
      })
      .returning()
      .then(rows => rows[0]);

    return { key: key, id: apiKey.id };
  }

  /**
   * 验证 API Key
   */
  async verifyApiKey(agentId: string, key: string): Promise<boolean> {
    const keyHash = hashToken(key);
    
    const apiKey = await db
      .select()
      .from(agentApiKeys)
      .where(and(
        eq(agentApiKeys.agentId, agentId),
        eq(agentApiKeys.keyHash, keyHash)
      ))
      .then(rows => rows[0]);

    if (!apiKey) return false;

    // 检查是否过期
    if (apiKey.expiresAt && new Date() > apiKey.expiresAt) {
      return false;
    }

    // 更新最后使用时间
    await db
      .update(agentApiKeys)
      .set({ lastUsedAt: new Date() })
      .where(eq(agentApiKeys.id, apiKey.id));

    return true;
  }

  /**
   * 创建配置版本快照
   */
  private async createRevision(
    agentId: string, 
    snapshot: AgentConfigSnapshot,
    metadata?: RevisionMetadata
  ) {
    await db
      .insert(agentConfigRevisions)
      .values({
        agentId,
        ...snapshot,
        createdByUserId: metadata?.createdByUserId,
        createdByAgentId: metadata?.createdByAgentId,
        source: metadata?.source ?? 'manual',
        rolledBackFromRevisionId: metadata?.rolledBackFromRevisionId,
      });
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

export const agentService = new AgentService();