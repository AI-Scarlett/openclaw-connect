// Dashboard 页面

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { companiesApi, agentsApi, costsApi, issuesApi } from '../api/client';
import { 
  LayoutDashboard, 
  Users, 
  DollarSign, 
  CheckCircle, 
  Clock,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

// 颜色配置
const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

export function Dashboard() {
  const [companyId, setCompanyId] = useState<string | null>(null);

  // 获取公司列表
  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companiesApi.list().then(res => res.data),
  });

  // 选择第一个公司
  useEffect(() => {
    if (companies && companies.length > 0 && !companyId) {
      setCompanyId(companies[0].id);
    }
  }, [companies, companyId]);

  // 获取 Agent 列表
  const { data: agentsData } = useQuery({
    queryKey: ['agents', companyId],
    queryFn: () => agentsApi.list({ companyId: companyId! }),
    enabled: !!companyId,
  });

  // 获取成本汇总
  const { data: costSummary } = useQuery({
    queryKey: ['costSummary', companyId],
    queryFn: () => costsApi.getSummary(companyId!),
    enabled: !!companyId,
  });

  // 按 Agent 统计成本
  const { data: costByAgent } = useQuery({
    queryKey: ['costByAgent', companyId],
    queryFn: () => costsApi.getByAgent(companyId!),
    enabled: !!companyId,
  });

  // 获取任务列表
  const { data: issuesData } = useQuery({
    queryKey: ['issues', companyId],
    queryFn: () => issuesApi.list({ companyId: companyId! }),
    enabled: !!companyId,
  });

  if (!companyId) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" />
          <p className="text-gray-500">请先创建公司</p>
        </div>
      </div>
    );
  }

  const agents = agentsData?.agents || [];
  const activeAgents = agents.filter((a: any) => a.status === 'active').length;
  const pausedAgents = agents.filter((a: any) => a.status === 'paused').length;
  
  const issues = issuesData?.issues || [];
  const openIssues = issues.filter((i: any) => i.status === 'open').length;
  const inProgressIssues = issues.filter((i: any) => i.status === 'in_progress').length;

  // 成本图表数据
  const costData = costByAgent?.data || costByAgent || [];
  const costChartData = Array.isArray(costData) ? costData.slice(0, 5).map((item: any) => ({
    name: item.agentName || item.name || 'Unknown',
    value: item.costCents ? item.costCents / 100 : (item.value || 0),
  })) : [];

  return (
    <div className="space-y-6">
      {/* 头部 */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <LayoutDashboard className="w-6 h-6" />
          Dashboard
        </h1>
        <select 
          className="px-3 py-2 border rounded-lg"
          value={companyId}
          onChange={(e) => setCompanyId(e.target.value)}
        >
          {companies?.map((c: any) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* 公司预算 */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">本月支出</p>
              <p className="text-2xl font-bold">${((costSummary?.spendCents || 0) / 100).toFixed(2)}</p>
            </div>
            <DollarSign className="w-8 h-8 text-green-500" />
          </div>
          <p className="text-sm text-gray-500 mt-2">
            预算: ${((costSummary?.budgetCents || 0) / 100).toFixed(2)}
          </p>
          <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
            <div 
              className="h-full bg-green-500 transition-all"
              style={{ width: `${Math.min(costSummary?.utilizationPercent || 0, 100)}%` }}
            />
          </div>
        </div>

        {/* Active Agents */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">活跃 Agent</p>
              <p className="text-2xl font-bold">{activeAgents}</p>
            </div>
            <Users className="w-8 h-8 text-blue-500" />
          </div>
          <p className="text-sm text-gray-500 mt-2">
            暂停: {pausedAgents} 个
          </p>
        </div>

        {/* 任务统计 */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">待处理任务</p>
              <p className="text-2xl font-bold">{openIssues}</p>
            </div>
            <Clock className="w-8 h-8 text-yellow-500" />
          </div>
          <p className="text-sm text-gray-500 mt-2">
            进行中: {inProgressIssues} 个
          </p>
        </div>

        {/* 完成率 */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">完成率</p>
              <p className="text-2xl font-bold">
                {issues.length > 0 
                  ? Math.round((issues.filter((i: any) => i.status === 'completed').length / issues.length) * 100)
                  : 0}%
              </p>
            </div>
            <TrendingUp className="w-8 h-8 text-purple-500" />
          </div>
          <p className="text-sm text-gray-500 mt-2">
            总任务: {issues.length}
          </p>
        </div>
      </div>

      {/* 图表区域 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 成本分布 */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">成本分布 (Top 5)</h3>
          {costChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={costChartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {costChartData.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => `$${value.toFixed(2)}`} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-400">
              暂无成本数据
            </div>
          )}
        </div>

        {/* Agent 列表 */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Agent 列表</h3>
          <div className="space-y-3">
            {agents.slice(0, 5).map((agent: any) => (
              <div key={agent.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium">{agent.name}</p>
                  <p className="text-sm text-gray-500">{agent.role}</p>
                </div>
                <span className={`px-2 py-1 rounded text-xs ${
                  agent.status === 'active' ? 'bg-green-100 text-green-700' :
                  agent.status === 'paused' ? 'bg-yellow-100 text-yellow-700' :
                  'bg-gray-100 text-gray-700'
                }`}>
                  {agent.status}
                </span>
              </div>
            ))}
            {agents.length === 0 && (
              <p className="text-center text-gray-400 py-4">暂无 Agent</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;