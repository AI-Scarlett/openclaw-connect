// 简化版数据库 - 内存存储 (用于测试)

import { companies, agents, issues, goals, approvals, costEvents, activityLog, projects, heartbeatRuns, users, companyMembers, agentApiKeys, agentConfigRevisions } from './schema.js';
import { db } from './index.js';

// 初始化数据库表
export async function initDb() {
  console.log('Initializing SQLite database...');
  
  // 创建表
  await db.run(`
    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT,
      budget_monthly_cents INTEGER DEFAULT 0 NOT NULL,
      spent_monthly_cents INTEGER DEFAULT 0 NOT NULL,
      settings TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL,
      name TEXT NOT NULL,
      shortname TEXT,
      role TEXT NOT NULL,
      title TEXT,
      reports_to TEXT,
      adapter_type TEXT NOT NULL,
      adapter_config TEXT,
      runtime_config TEXT,
      capabilities TEXT,
      status TEXT DEFAULT 'active' NOT NULL,
      budget_monthly_cents INTEGER DEFAULT 0 NOT NULL,
      spent_monthly_cents INTEGER DEFAULT 0 NOT NULL,
      metadata TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS issues (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL,
      project_id TEXT,
      title TEXT NOT NULL,
      description TEXT,
      assignee_id TEXT,
      reporter_id TEXT,
      status TEXT DEFAULT 'open' NOT NULL,
      priority TEXT DEFAULT 'medium',
      goal_id TEXT,
      checkout_session_id TEXT,
      checkout_expires_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
      completed_at TEXT
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT DEFAULT 'active',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS approvals (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL,
      type TEXT NOT NULL,
      target_id TEXT,
      status TEXT DEFAULT 'pending' NOT NULL,
      requested_by TEXT,
      payload TEXT,
      reason TEXT,
      approved_by TEXT,
      approved_at TEXT,
      rejection_reason TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS cost_events (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL,
      agent_id TEXT NOT NULL,
      cost_cents INTEGER NOT NULL,
      input_tokens INTEGER,
      output_tokens INTEGER,
      run_id TEXT,
      issue_id TEXT,
      metadata TEXT,
      occurred_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS activity_log (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT,
      actor_type TEXT,
      actor_id TEXT,
      run_id TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
    )
  `);

  console.log('Database initialized!');
}

export { db };