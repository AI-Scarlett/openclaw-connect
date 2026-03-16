// 公司服务 (Company Service)
// 组织/公司管理

import { eq, desc, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { companies, companyMembers, users } from '../db/schema.js';
import type { Company, NewCompany } from '../db/schema.js';

class CompanyService {
  /**
   * 创建公司
   */
  async create(data: { name: string; slug: string; description?: string }): Promise<Company> {
    // 检查 slug 唯一性
    const existing = await db
      .select()
      .from(companies)
      .where(eq(companies.slug, data.slug))
      .then(rows => rows[0]);

    if (existing) {
      throw new Error('Company slug already exists');
    }

    const company = await db
      .insert(companies)
      .values({
        name: data.name,
        slug: data.slug,
        description: data.description,
        budgetMonthlyCents: 0,
        spentMonthlyCents: 0,
      })
      .returning()
      .then(rows => rows[0]);

    return company;
  }

  /**
   * 获取公司列表
   */
  async list(limit = 50, offset = 0): Promise<Company[]> {
    return db
      .select()
      .from(companies)
      .orderBy(desc(companies.createdAt))
      .limit(limit)
      .offset(offset);
  }

  /**
   * 获取单个公司
   */
  async getById(companyId: string): Promise<Company | null> {
    return db
      .select()
      .from(companies)
      .where(eq(companies.id, companyId))
      .then(rows => rows[0] ?? null);
  }

  /**
   * 获取公司（按 slug）
   */
  async getBySlug(slug: string): Promise<Company | null> {
    return db
      .select()
      .from(companies)
      .where(eq(companies.slug, slug))
      .then(rows => rows[0] ?? null);
  }

  /**
   * 更新公司
   */
  async update(companyId: string, data: Partial<NewCompany>): Promise<Company> {
    const updated = await db
      .update(companies)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(companies.id, companyId))
      .returning()
      .then(rows => rows[0]);

    return updated;
  }

  /**
   * 设置预算
   */
  async setBudget(companyId: string, budgetCents: number): Promise<Company> {
    if (budgetCents < 0) {
      throw new Error('Budget cannot be negative');
    }

    return this.update(companyId, { budgetMonthlyCents: budgetCents });
  }

  /**
   * 添加成员
   */
  async addMember(companyId: string, userId: string, role = 'member'): Promise<void> {
    // 检查用户是否存在
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .then(rows => rows[0]);

    if (!user) {
      // 如果用户不存在，先创建
      await db.insert(users).values({
        id: userId,
        name: userId,
      });
    }

    await db.insert(companyMembers).values({
      companyId,
      userId,
      role,
    }).onConflictDoNothing();
  }

  /**
   * 获取成员列表
   */
  async getMembers(companyId: string) {
    return db
      .select({
        id: companyMembers.id,
        userId: companyMembers.userId,
        role: companyMembers.role,
        userName: users.name,
        userEmail: users.email,
        userAvatarUrl: users.avatarUrl,
      })
      .from(companyMembers)
      .leftJoin(users, eq(companyMembers.userId, users.id))
      .where(eq(companyMembers.companyId, companyId));
  }

  /**
   * 移除成员
   */
  async removeMember(companyId: string, userId: string): Promise<void> {
    await db
      .delete(companyMembers)
      .where(sql`${companyMembers.companyId} = ${companyId} AND ${companyMembers.userId} = ${userId}`);
  }

  /**
   * 更新成员角色
   */
  async updateMemberRole(companyId: string, userId: string, role: string): Promise<void> {
    await db
      .update(companyMembers)
      .set({ role })
      .where(sql`${companyMembers.companyId} = ${companyId} AND ${companyMembers.userId} = ${userId}`);
  }
}

export const companyService = new CompanyService();