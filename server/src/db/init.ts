// 简化版数据库 - 使用 libsql 直接创建表

import { createClient } from '@libsql/client';
import * as schema from './schema.js';

const client = createClient({
  url: process.env.DATABASE_URL || 'file:./openclaw_connect.db',
});

// 初始化数据库表
export async function initDb() {
  console.log('Initializing SQLite database...');
  
  // 创建表
  await client.execute(`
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

  await client.execute(`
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

  await client.execute(`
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

  await client.execute(`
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

  await client.execute(`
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

  await client.execute(`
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

  await client.execute(`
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

  await client.execute(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      status TEXT DEFAULT 'active',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
    )
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      company_id TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
    )
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS company_members (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT DEFAULT 'member',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
    )
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS agent_api_keys (
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      name TEXT NOT NULL,
      key_hash TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
      last_used_at TEXT,
      expires_at TEXT
    )
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS agent_config_revisions (
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      title TEXT,
      reports_to TEXT,
      capabilities TEXT,
      adapter_type TEXT NOT NULL,
      adapter_config TEXT,
      runtime_config TEXT,
      budget_monthly_cents INTEGER DEFAULT 0 NOT NULL,
      metadata TEXT,
      created_by_user_id TEXT,
      created_by_agent_id TEXT,
      source TEXT DEFAULT 'manual',
      rolled_back_from_revision_id TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
    )
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS heartbeat_runs (
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      status TEXT NOT NULL,
      started_at TEXT NOT NULL,
      completed_at TEXT,
      error TEXT,
      result TEXT
    )
  `);

  console.log('Database initialized!');
  
  return client;
}

// 导出 client 供其他地方使用
export { client };