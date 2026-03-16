// Agents 页面 - Agent 列表与管理

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { agentsApi, companiesApi } from '../api/client';
import { 
  Users, Plus, Pause, Play, Trash2, Key, 
  Search, Filter, MoreVertical, Edit, Building2
} from 'lucide-react';

const ADAPTER_TYPES = [
  { value: 'openclaw_gateway', label: 'OpenClaw Gateway' },
  { value: 'claude_local', label: 'Claude (Local)' },
  { value: 'codex_local', label: 'Codex (Local)' },
  { value: 'cursor', label: 'Cursor' },
  { value: 'gemini_local', label: 'Gemini (Local)' },
];

export function Agents() {
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  const queryClient = useQueryClient();

  // 获取公司列表
  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companiesApi.list().then(res => res.data),
  });

  // 选择第一个公司
  useState(() => {
    if (companies && companies.length > 0 && !companyId) {
      setCompanyId(companies[0].id);
    }
  });

  // 获取 Agent 列表
  const { data: agentsData, isLoading } = useQuery({
    queryKey: ['agents', companyId, statusFilter],
    queryFn: () => agentsApi.list({ 
      companyId: companyId!, 
      status: statusFilter || undefined 
    }),
    enabled: !!companyId,
  });

  // 暂停 Agent
  const pauseMutation = useMutation({
    mutationFn: (agentId: string) => agentsApi.pause(agentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['agents'] }),
  });

  // 恢复 Agent
  const resumeMutation = useMutation({
    mutationFn: (agentId: string) => agentsApi.resume(agentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['agents'] }),
  });

  // 终止 Agent
  const terminateMutation = useMutation({
    mutationFn: (agentId: string) => agentsApi.terminate(agentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['agents'] }),
  });

  const agents = agentsData?.agents || [];

  // 过滤
  const filteredAgents = agents.filter((agent: any) => 
    agent.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    agent.role?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusBadge = (status: string) => {
    const styles = {
      active: 'bg-green-100 text-green-700',
      paused: 'bg-yellow-100 text-yellow-700',
      terminated: 'bg-gray-100 text-gray-700',
    };
    const labels = { active: '活跃', paused: '已暂停', terminated: '已终止' };
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${styles[status as keyof typeof styles] || styles.terminated}`}>
        {labels[status as keyof typeof labels] || status}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* 头部 */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Users className="w-6 h-6" />
          Agent 管理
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
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
          >
            <Plus className="w-4 h-4" />
            新建 Agent
          </button>
        </div>
      </div>

      {/* 搜索和筛选 */}
      <div className="flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="搜索 Agent..."
            className="w-full pl-10 pr-4 py-2 border rounded-lg"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <select
          className="px-3 py-2 border rounded-lg"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">全部状态</option>
          <option value="active">活跃</option>
          <option value="paused">已暂停</option>
          <option value="terminated">已终止</option>
        </select>
      </div>

      {/* Agent 列表 */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left py-3 px-4 font-medium text-gray-500">名称</th>
              <th className="text-left py-3 px-4 font-medium text-gray-500">角色</th>
              <th className="text-left py-3 px-4 font-medium text-gray-500">适配器</th>
              <th className="text-left py-3 px-4 font-medium text-gray-500">状态</th>
              <th className="text-right py-3 px-4 font-medium text-gray-500">预算</th>
              <th className="text-right py-3 px-4 font-medium text-gray-500">已用</th>
              <th className="text-right py-3 px-4 font-medium text-gray-500">操作</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={7} className="text-center py-8 text-gray-400">加载中...</td>
              </tr>
            ) : filteredAgents.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-8 text-gray-400">暂无 Agent</td>
              </tr>
            ) : (
              filteredAgents.map((agent: any) => (
                <tr key={agent.id} className="border-t hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <div className="font-medium">{agent.name}</div>
                    {agent.shortname && (
                      <div className="text-sm text-gray-400">@{agent.shortname}</div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-gray-400" />
                      {agent.role}
                    </div>
                    {agent.title && (
                      <div className="text-sm text-gray-500">{agent.title}</div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-500">
                    {ADAPTER_TYPES.find(t => t.value === agent.adapterType)?.label || agent.adapterType}
                  </td>
                  <td className="py-3 px-4">
                    {getStatusBadge(agent.status)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    ${(agent.budgetMonthlyCents / 100).toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <span className={agent.spentMonthlyCents >= agent.budgetMonthlyCents && agent.budgetMonthlyCents > 0 ? 'text-red-500' : ''}>
                      ${(agent.spentMonthlyCents / 100).toFixed(2)}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      {agent.status === 'active' && (
                        <button
                          onClick={() => pauseMutation.mutate(agent.id)}
                          className="p-1 text-yellow-500 hover:bg-yellow-50 rounded"
                          title="暂停"
                        >
                          <Pause className="w-4 h-4" />
                        </button>
                      )}
                      {agent.status === 'paused' && (
                        <button
                          onClick={() => resumeMutation.mutate(agent.id)}
                          className="p-1 text-green-500 hover:bg-green-50 rounded"
                          title="恢复"
                        >
                          <Play className="w-4 h-4" />
                        </button>
                      )}
                      {agent.status !== 'terminated' && (
                        <button
                          onClick={() => {
                            if (confirm('确定要终止这个 Agent 吗？')) {
                              terminateMutation.mutate(agent.id);
                            }
                          }}
                          className="p-1 text-red-500 hover:bg-red-50 rounded"
                          title="终止"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 创建 Agent 弹窗 */}
      {showCreateModal && (
        <CreateAgentModal 
          companyId={companyId!}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            queryClient.invalidateQueries({ queryKey: ['agents'] });
          }}
        />
      )}
    </div>
  );
}

// 创建 Agent 弹窗组件
function CreateAgentModal({ companyId, onClose, onSuccess }: {
  companyId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    name: '',
    shortname: '',
    role: '',
    title: '',
    adapterType: 'openclaw_gateway',
    budgetMonthlyCents: '',
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => agentsApi.create(data),
    onSuccess,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      companyId,
      name: formData.name,
      shortname: formData.shortname || undefined,
      role: formData.role,
      title: formData.title || undefined,
      adapterType: formData.adapterType,
      budgetMonthlyCents: formData.budgetMonthlyCents ? Math.floor(parseFloat(formData.budgetMonthlyCents) * 100) : 0,
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-[500px] max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-semibold mb-4">新建 Agent</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">名称 *</label>
            <input
              type="text"
              required
              className="w-full px-3 py-2 border rounded-lg"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">短名称 (@)</label>
            <input
              type="text"
              className="w-full px-3 py-2 border rounded-lg"
              value={formData.shortname}
              onChange={(e) => setFormData({ ...formData, shortname: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">角色 *</label>
            <input
              type="text"
              required
              placeholder="e.g. Engineer, Designer, CEO"
              className="w-full px-3 py-2 border rounded-lg"
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">职位</label>
            <input
              type="text"
              className="w-full px-3 py-2 border rounded-lg"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">适配器 *</label>
            <select
              required
              className="w-full px-3 py-2 border rounded-lg"
              value={formData.adapterType}
              onChange={(e) => setFormData({ ...formData, adapterType: e.target.value })}
            >
              {ADAPTER_TYPES.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">月度预算 (美元)</label>
            <input
              type="number"
              step="0.01"
              className="w-full px-3 py-2 border rounded-lg"
              value={formData.budgetMonthlyCents}
              onChange={(e) => setFormData({ ...formData, budgetMonthlyCents: e.target.value })}
            />
          </div>
          <div className="flex gap-2 justify-end pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border rounded-lg"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
            >
              {createMutation.isPending ? '创建中...' : '创建'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Agents;