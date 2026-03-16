// Costs 成本预算页面

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { companiesApi, costsApi } from '../api/client';
import { DollarSign, PieChart, BarChart3, Calendar, TrendingDown } from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart as RePieChart, Pie 
} from 'recharts';

type DatePreset = 'mtd' | '7d' | '30d' | 'ytd' | 'all';

const PRESET_LABELS: Record<DatePreset, string> = {
  mtd: '本月',
  '7d': '最近7天',
  '30d': '最近30天',
  ytd: '今年',
  all: '全部',
};

function computeRange(preset: DatePreset): { from: string; to: string } {
  const now = new Date();
  const to = now.toISOString();
  switch (preset) {
    case 'mtd': {
      const d = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from: d.toISOString(), to };
    }
    case '7d': {
      const d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return { from: d.toISOString(), to };
    }
    case '30d': {
      const d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return { from: d.toISOString(), to };
    }
    case 'ytd': {
      const d = new Date(now.getFullYear(), 0, 1);
      return { from: d.toISOString(), to };
    }
    case 'all':
      return { from: '', to: '' };
  }
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#FF6B6B', '#4ECDC4'];

export function Costs() {
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [preset, setPreset] = useState<DatePreset>('mtd');
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [newBudget, setNewBudget] = useState('');

  // 获取公司列表
  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companiesApi.list().then(res => res.data),
  });

  // 选择第一个公司
  useState(() => {
    if (companies && companies.length > 0) {
      setCompanyId(companies[0].id);
    }
  });

  // 计算日期范围
  const { from, to } = computeRange(preset);

  // 获取成本汇总
  const { data: costSummary, refetch: refetchSummary } = useQuery({
    queryKey: ['costSummary', companyId, from, to],
    queryFn: () => costsApi.getSummary(companyId!, from || undefined, to || undefined),
    enabled: !!companyId,
  });

  // 按 Agent 统计
  const { data: costByAgent } = useQuery({
    queryKey: ['costByAgent', companyId, from, to],
    queryFn: () => costsApi.getByAgent(companyId!, from || undefined, to || undefined),
    enabled: !!companyId,
  });

  // 按项目统计
  const { data: costByProject } = useQuery({
    queryKey: ['costByProject', companyId, from, to],
    queryFn: () => costsApi.getByProject(companyId!, from || undefined, to || undefined),
    enabled: !!companyId,
  });

  // 设置预算
  const handleSetBudget = async () => {
    if (!companyId || !newBudget) return;
    const budgetCents = Math.floor(parseFloat(newBudget) * 100);
    await companiesApi.setBudget(companyId, budgetCents);
    setShowBudgetModal(false);
    setNewBudget('');
    refetchSummary();
  };

  if (!companyId && companies?.length === 0) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <DollarSign className="w-12 h-12 mx-auto mb-4 text-gray-400" />
          <p className="text-gray-500">请先创建公司</p>
        </div>
      </div>
    );
  }

  const spendCents = costSummary?.spendCents || 0;
  const budgetCents = costSummary?.budgetCents || 0;
  const utilization = costSummary?.utilizationPercent || 0;
  const remainingCents = Math.max(0, budgetCents - spendCents);

  // 准备图表数据
  const agentChartData = costByAgent?.map((item: any, index: number) => ({
    name: item.agentName || 'Unknown',
    cost: item.costCents / 100,
    inputTokens: item.inputTokens || 0,
    outputTokens: item.outputTokens || 0,
    fill: COLORS[index % COLORS.length],
  })) || [];

  const projectChartData = costByProject?.map((item: any, index: number) => ({
    name: item.projectName || 'Unknown',
    cost: item.costCents / 100,
    fill: COLORS[index % COLORS.length],
  })) || [];

  return (
    <div className="space-y-6">
      {/* 头部 */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <DollarSign className="w-6 h-6" />
          成本管理
        </h1>
        <div className="flex items-center gap-4">
          <select 
            className="px-3 py-2 border rounded-lg"
            value={companyId || ''}
            onChange={(e) => setCompanyId(e.target.value)}
          >
            {companies?.map((c: any) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button 
            onClick={() => setShowBudgetModal(true)}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
          >
            设置预算
          </button>
        </div>
      </div>

      {/* 时间范围选择 */}
      <div className="flex gap-2">
        {(['mtd', '7d', '30d', 'ytd', 'all'] as DatePreset[]).map((p) => (
          <button
            key={p}
            onClick={() => setPreset(p)}
            className={`px-4 py-2 rounded-lg ${
              preset === p 
                ? 'bg-blue-500 text-white' 
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {PRESET_LABELS[p]}
          </button>
        ))}
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow p-6">
          <p className="text-sm text-gray-500">已消费</p>
          <p className="text-3xl font-bold text-red-500">
            ${(spendCents / 100).toFixed(2)}
          </p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <p className="text-sm text-gray-500">预算</p>
          <p className="text-3xl font-bold text-blue-500">
            ${(budgetCents / 100).toFixed(2)}
          </p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <p className="text-sm text-gray-500">剩余</p>
          <p className="text-3xl font-bold text-green-500">
            ${(remainingCents / 100).toFixed(2)}
          </p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <p className="text-sm text-gray-500">使用率</p>
          <div className="flex items-center gap-2">
            <p className={`text-3xl font-bold ${utilization > 80 ? 'text-red-500' : 'text-yellow-500'}`}>
              {utilization.toFixed(1)}%
            </p>
            {utilization > 80 && <TrendingDown className="w-5 h-5 text-red-500" />}
          </div>
          <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
            <div 
              className={`h-full transition-all ${utilization > 80 ? 'bg-red-500' : utilization > 50 ? 'bg-yellow-500' : 'bg-green-500'}`}
              style={{ width: `${Math.min(utilization, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* 图表区域 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 按 Agent 成本 */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">按 Agent 成本</h3>
          {agentChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={agentChartData} layout="vertical">
                <XAxis type="number" tickFormatter={(v) => `$${v}`} />
                <YAxis type="category" dataKey="name" width={100} />
                <Tooltip formatter={(value: number) => `$${value.toFixed(2)}`} />
                <Bar dataKey="cost" radius={[0, 4, 4, 0]}>
                  {agentChartData.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-400">
              暂无数据
            </div>
          )}
        </div>

        {/* 按项目成本 */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">按项目成本</h3>
          {projectChartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <RePieChart>
                <Pie
                  data={projectChartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="cost"
                >
                  {projectChartData.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => `$${value.toFixed(2)}`} />
              </RePieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-400">
              暂无数据
            </div>
          )}
        </div>
      </div>

      {/* Agent 详细列表 */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold mb-4">Agent 成本明细</h3>
        <table className="w-full">
          <thead>
            <tr className="border-b">
              <th className="text-left py-3 px-4">Agent</th>
              <th className="text-left py-3 px-4">状态</th>
              <th className="text-right py-3 px-4">成本</th>
              <th className="text-right py-3 px-4">Input Tokens</th>
              <th className="text-right py-3 px-4">Output Tokens</th>
            </tr>
          </thead>
          <tbody>
            {costByAgent?.map((item: any) => (
              <tr key={item.agentId} className="border-b hover:bg-gray-50">
                <td className="py-3 px-4 font-medium">{item.agentName || 'Unknown'}</td>
                <td className="py-3 px-4">
                  <span className={`px-2 py-1 rounded text-xs ${
                    item.agentStatus === 'active' ? 'bg-green-100 text-green-700' :
                    item.agentStatus === 'paused' ? 'bg-yellow-100 text-yellow-700' :
                    'bg-gray-100 text-gray-700'
                  }`}>
                    {item.agentStatus}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">${(item.costCents / 100).toFixed(2)}</td>
                <td className="py-3 px-4 text-right">{item.inputTokens?.toLocaleString() || 0}</td>
                <td className="py-3 px-4 text-right">{item.outputTokens?.toLocaleString() || 0}</td>
              </tr>
            ))}
            {(!costByAgent || costByAgent.length === 0) && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-gray-400">
                  暂无数据
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* 预算设置弹窗 */}
      {showBudgetModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96">
            <h3 className="text-lg font-semibold mb-4">设置月度预算</h3>
            <input
              type="number"
              placeholder="预算金额 (美元)"
              className="w-full px-3 py-2 border rounded-lg mb-4"
              value={newBudget}
              onChange={(e) => setNewBudget(e.target.value)}
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setShowBudgetModal(false)}
                className="px-4 py-2 border rounded-lg"
              >
                取消
              </button>
              <button
                onClick={handleSetBudget}
                className="px-4 py-2 bg-blue-500 text-white rounded-lg"
              >
                确认
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Costs;