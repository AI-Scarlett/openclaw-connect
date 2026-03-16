// 项目服务 (Project Service)

import { eq, and, desc, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { projects, issues, activityLog } from '../db/schema.js';
import type { Project, NewProject } from '../db/schema.js';

class ProjectService {
  /**
   * 创建项目
   */
  async create(data: Omit<NewProject, 'id' | 'createdAt' | 'updatedAt'>): Promise<Project> {
    const project = await db
      .insert(projects)
      .values({
        ...data,
        settings: data.settings || {},
      })
      .returning()
      .then(rows => rows[0]);

    await this.logActivity(
      data.companyId,
      'project',
      project.id,
      'created',
      { name: project.name }
    );

    return project;
  }

  /**
   * 更新项目
   */
  async update(projectId: string, data: Partial<NewProject>): Promise<Project> {
    const existing = await this.getById(projectId);
    if (!existing) {
      throw new Error('Project not found');
    }

    const updated = await db
      .update(projects)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, projectId))
      .returning()
      .then(rows => rows[0]);

    await this.logActivity(
      existing.companyId,
      'project',
      projectId,
      'updated',
      { changes: Object.keys(data) }
    );

    return updated;
  }

  /**
   * 获取项目列表
   */
  async list(companyId: string, limit = 50, offset = 0): Promise<{ projects: Project[]; total: number }> {
    const [listResult, countResult] = await Promise.all([
      db
        .select()
        .from(projects)
        .where(eq(projects.companyId, companyId))
        .orderBy(desc(projects.updatedAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)` })
        .from(projects)
        .where(eq(projects.companyId, companyId)),
    ]);

    return {
      projects: listResult,
      total: Number(countResult[0]?.count ?? 0),
    };
  }

  /**
   * 获取单个项目
   */
  async getById(projectId: string): Promise<Project | null> {
    return db
      .select()
      .from(projects)
      .where(eq(projects.id, projectId))
      .then(rows => rows[0] ?? null);
  }

  /**
   * 删除项目
   */
  async delete(projectId: string): Promise<void> {
    const project = await this.getById(projectId);
    if (!project) {
      throw new Error('Project not found');
    }

    await db
      .delete(projects)
      .where(eq(projects.id, projectId));

    await this.logActivity(
      project.companyId,
      'project',
      projectId,
      'deleted',
      { name: project.name }
    );
  }

  /**
   * 获取项目统计
   */
  async getStats(projectId: string) {
    const project = await this.getById(projectId);
    if (!project) {
      throw new Error('Project not found');
    }

    const stats = await db
      .select({
        status: issues.status,
        count: sql<number>`count(*)`,
      })
      .from(issues)
      .where(eq(issues.projectId, projectId))
      .groupBy(issues.status);

    return {
      project,
      stats: stats.reduce((acc, row) => {
        acc[row.status] = Number(row.count);
        return acc;
      }, {} as Record<string, number>),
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

export const projectService = new ProjectService();