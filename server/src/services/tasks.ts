// 任务系统服务 - 集成自 openclaw-admin

import { v4 as uuid } from 'uuid';
import { readFileSync, writeFileSync, existsSync } from 'fs';

export interface Task {
  id: string;
  user_id: string;
  channel: string;
  user_input: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  stage: string;
  task_type: 'realtime' | 'scheduled';
  schedule_name?: string;
  cron_expr?: string;
  
  // LLM 统计
  llm_called: boolean;
  llm_model?: string;
  llm_tokens_in: number;
  llm_tokens_out: number;
  llm_cost: number;
  
  // 时间
  created_at: number;
  updated_at: number;
  started_at?: number;
  completed_at?: number;
  
  // 错误
  error_type?: string;
  error_message?: string;
  error_traceback?: string;
  
  // 输出
  final_output?: string;
  score?: number;
  subtask_count?: number;
  subtasks?: Record<string, any>;
}

class TaskService {
  private tasks: Task[] = [];
  private filePath = './tasks.json';

  constructor() {
    this.load();
  }

  private load() {
    if (existsSync(this.filePath)) {
      try {
        const data = JSON.parse(readFileSync(this.filePath, 'utf-8'));
        this.tasks = data.tasks || [];
      } catch (e) {
        this.tasks = [];
      }
    }
  }

  private save() {
    writeFileSync(this.filePath, JSON.stringify({ tasks: this.tasks }, null, 2));
  }

  // 创建任务
  create(data: Partial<Task>): Task {
    const task: Task = {
      id: data.id || `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      user_id: data.user_id || 'system',
      channel: data.channel || 'feishu',
      user_input: data.user_input || '',
      status: 'pending',
      stage: 'received',
      task_type: data.task_type || 'realtime',
      schedule_name: data.schedule_name,
      cron_expr: data.cron_expr,
      llm_called: false,
      llm_tokens_in: 0,
      llm_tokens_out: 0,
      llm_cost: 0,
      created_at: Date.now() / 1000,
      updated_at: Date.now() / 1000,
      subtask_count: 0,
      subtasks: {},
    };
    this.tasks.unshift(task); // 添加到开头
    this.save();
    return task;
  }

  // 获取任务列表
  list(options?: {
    status?: string;
    channel?: string;
    task_type?: string;
    user_id?: string;
    limit?: number;
    offset?: number;
  }): { tasks: Task[]; total: number } {
    let filtered = [...this.tasks];
    
    if (options?.status) {
      filtered = filtered.filter(t => t.status === options.status);
    }
    if (options?.channel) {
      filtered = filtered.filter(t => t.channel === options.channel);
    }
    if (options?.task_type) {
      filtered = filtered.filter(t => t.task_type === options.task_type);
    }
    if (options?.user_id) {
      filtered = filtered.filter(t => t.user_id === options.user_id);
    }
    
    const total = filtered.length;
    const offset = options?.offset || 0;
    const limit = options?.limit || 50;
    
    return {
      tasks: filtered.slice(offset, offset + limit),
      total,
    };
  }

  // 获取单个任务
  get(id: string): Task | undefined {
    return this.tasks.find(t => t.id === id);
  }

  // 更新任务
  update(id: string, data: Partial<Task>): Task | undefined {
    const idx = this.tasks.findIndex(t => t.id === id);
    if (idx === -1) return undefined;
    
    this.tasks[idx] = { ...this.tasks[idx], ...data, updated_at: Date.now() / 1000 };
    this.save();
    return this.tasks[idx];
  }

  // 开始任务
  start(id: string): Task | undefined {
    const task = this.get(id);
    if (!task) return undefined;
    
    return this.update(id, {
      status: 'processing',
      stage: 'processing',
      started_at: Date.now() / 1000,
    });
  }

  // 完成任务
  complete(id: string, data?: {
    final_output?: string;
    llm_called?: boolean;
    llm_model?: string;
    llm_tokens_in?: number;
    llm_tokens_out?: number;
    llm_cost?: number;
    score?: number;
    subtasks?: Record<string, any>;
  }): Task | undefined {
    return this.update(id, {
      status: 'completed',
      stage: 'completed',
      completed_at: Date.now() / 1000,
      ...data,
    });
  }

  // 失败
  fail(id: string, error: {
    error_type?: string;
    error_message?: string;
    error_traceback?: string;
  }): Task | undefined {
    return this.update(id, {
      status: 'failed',
      stage: 'failed',
      completed_at: Date.now() / 1000,
      ...error,
    });
  }

  // 删除任务
  delete(id: string): boolean {
    const idx = this.tasks.findIndex(t => t.id === id);
    if (idx === -1) return false;
    
    this.tasks.splice(idx, 1);
    this.save();
    return true;
  }

  // 获取统计
  getStats() {
    const total = this.tasks.length;
    const completed = this.tasks.filter(t => t.status === 'completed').length;
    const processing = this.tasks.filter(t => t.status === 'processing').length;
    const failed = this.tasks.filter(t => t.status === 'failed').length;
    const pending = this.tasks.filter(t => t.status === 'pending').length;
    
    const totalTokens = this.tasks.reduce((sum, t) => sum + (t.llm_tokens_in || 0) + (t.llm_tokens_out || 0), 0);
    const totalCost = this.tasks.reduce((sum, t) => sum + (t.llm_cost || 0), 0);
    
    return {
      total,
      completed,
      processing,
      failed,
      pending,
      successRate: total > 0 ? (completed / total * 100).toFixed(1) : 0,
      totalTokens,
      totalCost: totalCost.toFixed(6),
    };
  }

  // 失败重试
  retry(id: string): Task | undefined {
    const task = this.get(id);
    if (!task || task.status !== 'failed') return undefined;
    
    return this.update(id, {
      status: 'pending',
      stage: 'received',
      started_at: undefined,
      completed_at: undefined,
      error_type: undefined,
      error_message: undefined,
      error_traceback: undefined,
    });
  }

  // 搜索任务
  search(query: string, limit = 20): Task[] {
    const q = query.toLowerCase();
    return this.tasks
      .filter(t => t.user_input.toLowerCase().includes(q))
      .slice(0, limit);
  }
}

export const taskService = new TaskService();