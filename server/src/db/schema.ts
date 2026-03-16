// OpenClaw Connect Enterprise - Database Schema (SQLite 版本)
// 基于 Paperclip 的企业级设计

import { sqliteTable, text, integer, real, uniqueIndex, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

// ============== 公司/组织表 ==============

export const companies = sqliteTable('companies', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  
  // 预算设置
  budgetMonthlyCents: integer('budget_monthly_cents').default(0).notNull(),
  spentMonthlyCents: integer('spent_monthly_cents').default(0).notNull(),
  
  // 设置
  settings: text('settings'), // JSON string
  
  // 时间戳
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: text('updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// 公司成员
export const companyMembers = sqliteTable('company_members', {
  id: text('id').primaryKey(),
  companyId: text('company_id').notNull(),
  userId: text('user_id').notNull(),
  role: text('role').notNull().default('member'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  companyUserIdx: uniqueIndex('company_members_company_user_idx').on(table.companyId, table.userId),
}));

// ============== Agent 表 ==============

export const agents = sqliteTable('agents', {
  id: text('id').primaryKey(),
  companyId: text('company_id').notNull(),
  
  // 基本信息
  name: text('name').notNull(),
  shortname: text('shortname'),
  role: text('role').notNull(),
  title: text('title'),
  
  // 组织架构
  reportsTo: text('reports_to'),
  
  // 适配器配置
  adapterType: text('adapter_type').notNull(),
  adapterConfig: text('adapter_config'), // JSON string
  runtimeConfig: text('runtime_config'), // JSON string
  
  // 能力配置
  capabilities: text('capabilities'),
  
  // 状态
  status: text('status').default('active').notNull(), // active, paused, terminated
  
  // 预算
  budgetMonthlyCents: integer('budget_monthly_cents').default(0).notNull(),
  spentMonthlyCents: integer('spent_monthly_cents').default(0).notNull(),
  
  // 元数据
  metadata: text('metadata'), // JSON string
  
  // 时间戳
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: text('updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  companyIdx: index('agents_company_idx').on(table.companyId),
  statusIdx: index('agents_status_idx').on(table.status),
}));

// Agent API Keys
export const agentApiKeys = sqliteTable('agent_api_keys', {
  id: text('id').primaryKey(),
  agentId: text('agent_id').notNull(),
  name: text('name').notNull(),
  keyHash: text('key_hash').notNull(),
  lastUsedAt: text('last_used_at'),
  expiresAt: text('expires_at'),
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  agentIdx: index('agent_api_keys_agent_idx').on(table.agentId),
}));

// Agent 配置版本历史
export const agentConfigRevisions = sqliteTable('agent_config_revisions', {
  id: text('id').primaryKey(),
  agentId: text('agent_id').notNull(),
  
  // 快照数据
  name: text('name').notNull(),
  role: text('role').notNull(),
  title: text('title'),
  reportsTo: text('reports_to'),
  capabilities: text('capabilities'),
  adapterType: text('adapter_type').notNull(),
  adapterConfig: text('adapter_config'),
  runtimeConfig: text('runtime_config'),
  budgetMonthlyCents: integer('budget_monthly_cents').notNull(),
  metadata: text('metadata'),
  
  // 元数据
  createdByUserId: text('created_by_user_id'),
  createdByAgentId: text('created_by_agent_id'),
  source: text('source'),
  rolledBackFromRevisionId: text('rolled_back_from_revision_id'),
  
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  agentIdx: index('agent_config_revisions_agent_idx').on(table.agentId),
}));

// ============== 项目表 ==============

export const projects = sqliteTable('projects', {
  id: text('id').primaryKey(),
  companyId: text('company_id').notNull(),
  
  name: text('name').notNull(),
  description: text('description'),
  
  // 设置
  settings: text('settings'),
  
  // 时间戳
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: text('updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  companyIdx: index('projects_company_idx').on(table.companyId),
}));

// ============== 任务/工单表 ==============

export const issues = sqliteTable('issues', {
  id: text('id').primaryKey(),
  companyId: text('company_id').notNull(),
  projectId: text('project_id'),
  
  // 内容
  title: text('title').notNull(),
  description: text('description'),
  
  // 分配
  assigneeId: text('assignee_id'),
  reporterId: text('reporter_id'),
  
  // 状态与优先级
  status: text('status').default('open').notNull(),
  priority: text('priority').default('medium'),
  
  // 目标关联
  goalId: text('goal_id'),
  
  // 任务 Checkout
  checkoutSessionId: text('checkout_session_id'),
  checkoutExpiresAt: text('checkout_expires_at'),
  
  // 时间戳
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  completedAt: text('completed_at'),
}, (table) => ({
  companyIdx: index('issues_company_idx').on(table.companyId),
  projectIdx: index('issues_project_idx').on(table.projectId),
  assigneeIdx: index('issues_assignee_idx').on(table.assigneeId),
  statusIdx: index('issues_status_idx').on(table.status),
}));

// ============== 目标表 ==============

export const goals = sqliteTable('goals', {
  id: text('id').primaryKey(),
  companyId: text('company_id').notNull(),
  
  title: text('title').notNull(),
  description: text('description'),
  
  // 状态
  status: text('status').default('active'),
  
  // 时间戳
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  companyIdx: index('goals_company_idx').on(table.companyId),
}));

// ============== 心跳运行记录 ==============

export const heartbeatRuns = sqliteTable('heartbeat_runs', {
  id: text('id').primaryKey(),
  companyId: text('company_id').notNull(),
  agentId: text('agent_id').notNull(),
  
  // 触发信息
  invocationSource: text('invocation_source'),
  triggerDetail: text('trigger_detail'),
  
  // 状态
  status: text('status').default('pending').notNull(),
  
  // 时间
  startedAt: text('started_at'),
  finishedAt: text('finished_at'),
  
  // 结果
  error: text('error'),
  exitCode: integer('exit_code'),
  signal: text('signal'),
  
  // 用量统计
  usageJson: text('usage_json'),
  
  // 日志
  logStore: text('log_store'),
  logRef: text('log_ref'),
  logBytes: integer('log_bytes'),
  
  // 会话
  sessionIdBefore: text('session_id_before'),
  sessionIdAfter: text('session_id_after'),
  
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: text('updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  companyIdx: index('heartbeat_runs_company_idx').on(table.companyId),
  agentIdx: index('heartbeat_runs_agent_idx').on(table.agentId),
  statusIdx: index('heartbeat_runs_status_idx').on(table.status),
}));

// ============== 成本事件表 ==============

export const costEvents = sqliteTable('cost_events', {
  id: text('id').primaryKey(),
  companyId: text('company_id').notNull(),
  agentId: text('agent_id').notNull(),
  
  // 成本详情
  costCents: integer('cost_cents').notNull(),
  
  // Token 用量
  inputTokens: integer('input_tokens'),
  outputTokens: integer('output_tokens'),
  
  // 上下文
  runId: text('run_id'),
  issueId: text('issue_id'),
  
  // 元数据
  metadata: text('metadata'),
  
  occurredAt: text('occurred_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  companyIdx: index('cost_events_company_idx').on(table.companyId),
  agentIdx: index('cost_events_agent_idx').on(table.agentId),
}));

// ============== 审批表 ==============

export const approvals = sqliteTable('approvals', {
  id: text('id').primaryKey(),
  companyId: text('company_id').notNull(),
  
  // 类型
  type: text('type').notNull(),
  targetId: text('target_id'),
  
  // 状态
  status: text('status').default('pending').notNull(),
  
  // 内容
  requestedBy: text('requested_by'),
  payload: text('payload'),
  reason: text('reason'),
  
  // 审批
  approvedBy: text('approved_by'),
  approvedAt: text('approved_at'),
  rejectionReason: text('rejection_reason'),
  
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: text('updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  companyIdx: index('approvals_company_idx').on(table.companyId),
  statusIdx: index('approvals_status_idx').on(table.status),
}));

// ============== 用户表 ==============

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  
  email: text('email').unique(),
  name: text('name').notNull(),
  avatarUrl: text('avatar_url'),
  
  // 认证
  passwordHash: text('password_hash'),
  
  // 设置
  settings: text('settings'),
  
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: text('updated_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
});

// ============== 活动日志 ==============

export const activityLog = sqliteTable('activity_log', {
  id: text('id').primaryKey(),
  companyId: text('company_id').notNull(),
  
  // 实体
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  
  // 操作
  action: text('action').notNull(),
  details: text('details'),
  
  // 执行者
  actorType: text('actor_type'),
  actorId: text('actor_id'),
  
  // 上下文
  runId: text('run_id'),
  
  createdAt: text('created_at').default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => ({
  companyEntityIdx: index('activity_log_company_entity_idx').on(table.companyId, table.entityType, table.entityId),
}));