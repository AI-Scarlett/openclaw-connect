# OpenClaw Connect Enterprise

## 快速启动 (Docker Compose)

```bash
# 克隆项目
git clone https://github.com/AI-Scarlett/openclaw-connect-enterprise.git
cd openclaw-connect-enterprise

# 启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f server
```

访问 http://localhost:3100

## 环境变量

在 `.env` 文件中配置:

```env
# 数据库
DATABASE_URL=postgres://postgres:postgres@db:5432/openclaw_connect

# 服务器
PORT=3100
HOST=0.0.0.0
NODE_ENV=development

# JWT
JWT_SECRET=your-secret-key-change-in-production

# CORS
CORS_ORIGIN=http://localhost:5173

# 日志
LOG_LEVEL=info
```

## 开发模式

```bash
# 安装依赖
cd server && pnpm install
cd ../ui && pnpm install

# 启动后端
cd server && pnpm dev

# 启动前端 (新终端)
cd ui && pnpm dev
```

## 功能特性

### Agent 管理
- 创建、配置、暂停、恢复、终止 Agent
- 支持多种适配器 (OpenClaw Gateway, Claude, Codex, Cursor 等)
- 组织架构可视化
- API Key 管理

### 预算控制
- 按 Agent/项目统计成本
- 月度预算设置
- 超预算自动暂停
- Token 用量追踪

### 任务管理
- 工单系统 (Issues)
- 任务分配与签出
- 状态流转
- 优先级管理

### 审批流程
- Agent 招聘/解雇审批
- 预算变更审批
- 任务审批

### 可视化面板
- Dashboard 仪表盘
- 成本分析图表
- 组织架构图
- 活动日志

## 技术栈

- **后端**: Node.js + Fastify + TypeScript
- **数据库**: PostgreSQL + Drizzle ORM
- **前端**: React + TypeScript + Tailwind CSS
- **部署**: Docker + Docker Compose