// Issues 页面 - 任务列表

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { issuesApi, companiesApi, agentsApi } from '../api/client';
import { 
  CheckSquare, Plus, Search, Filter, 
  Clock, User, AlertCircle, CheckCircle, XCircle,
  Play, Pause
} from 'lucide-react';

const PRIORITY_COLORS = {
  low: 'bg-gray-100 text-gray-700',
  medium: 'bg-blue-100 text-blue-700',
  high: 'bg-orange-100 text-orange-700',
  urgent: 'bg-red-100 text-red-700',
};

const STATUS_LABELS = {
  open: { label: '待处理', icon: Clock, color: 'text-gray-500' },
  in_progress: { label: '进行中', icon: Play, color: 'text-blue-500' },
  pending_approval: { label: '待审批', icon: AlertCircle, color: 'text-yellow-500' },
  completed: { label: '已完成', icon: CheckCircle, color: 'text-green-500' },
  cancelled: { label: '已取消', icon: XCircle, color: 'text-gray-400' },
};

export function Issues() {
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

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

  // 获取任务列表
  const { data: issuesData, isLoading } = useQuery({
    queryKey: ['issues', companyId, statusFilter, priorityFilter],
    queryFn: () => issuesApi.list({ 
      companyId: companyId!, 
      status: statusFilter || undefined,
      priority: priorityFilter || undefined,
    }),
    enabled: !!companyId,
  });

  // 获取 Agent 列表（用于分配）
  const { data: agentsData } = useQuery({
    queryKey: ['agents', companyId],
    queryFn: () => agentsApi.list({ companyId: companyId!, status: 'active' }),
    enabled: !!companyId,
  });

  // 更新任务
  const updateMutation = useMutation({
    mutationFn: ({ issueId, data }: { issueId: string; data: any }) => 
      issuesApi.update(issueId, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['issues'] }),
  });

  // 分配任务
  const assignMutation = useMutation({
    mutationFn: ({ issueId, assigneeId }: { issueId: string; assigneeId: string }) =>
      issuesApi.assign(issueId, assigneeId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['issues'] }),
  });

  const issues = issuesData?.issues || [];
  const agents = agentsData?.agents || [];

  // 过滤
  const filteredIssues = issues.filter((issue: any) => 
    issue.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    issue.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getPriorityBadge = (priority: string) => {
    const labels = { low: '低', medium: '中', high: '高', urgent: '紧急' };
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${PRIORITY_COLORS[priority as keyof typeof PRIORITY_COLORS]}`}>
        {labels[priority as keyof typeof labels] || priority}
      </span>
    );
  };

  const getStatusBadge = (status: string) => {
    const config = STATUS_LABELS[status as keyof typeof STATUS_LABELS];
    if (!config) return <span className="text-gray-500">{status}</span>;
    
    const Icon = config.icon;
    return (
      <span className={`flex items-center gap-1 text-sm ${config.color}`}>
        <Icon className="w-4 h-4" />
        {config.label}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* 头部 */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <CheckSquare className="w-6 h-6" />
          任务管理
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
            新建任务
          </button>
        </div>
      </div>

      {/* 搜索和筛选 */}
      <div className="flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="搜索任务..."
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
          {Object.entries(STATUS_LABELS).map(([key, val]) => (
            <option key={key} value={key}>{val.label}</option>
          ))}
        </select>
        <select
          className="px-3 py-2 border rounded-lg"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
        >
          <option value="">全部优先级</option>
          <option value="low">低</option>
          <option value="medium">中</option>
          <option value="high">高</option>
          <option value="urgent">紧急</option>
        </select>
      </div>

      {/* 任务列表 */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="text-center py-8 text-gray-400">加载中...</div>
        ) : filteredIssues.length === 0 ? (
          <div className="text-center py-8 text-gray-400">暂无任务</div>
        ) : (
          filteredIssues.map((issue: any) => (
            <div key={issue.id} className="bg-white rounded-lg shadow p-4 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {getPriorityBadge(issue.priority)}
                    {getStatusBadge(issue.status)}
                  </div>
                  <h3 className="font-medium text-lg">{issue.title}</h3>
                  {issue.description && (
                    <p className="text-sm text-gray-500 mt-1 line-clamp-2">{issue.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 ml-4">
                  {/* 分配下拉框 */}
                  {issue.status !== 'completed' && issue.status !== 'cancelled' && (
                    <select
                      className="text-sm border rounded px-2 py-1"
                      value={issue.assigneeId || ''}
                      onChange={(e) => {
                        if (e.target.value) {
                          assignMutation.mutate({ issueId: issue.id, assigneeId: e.target.value });
                        }
                      }}
                    >
                      <option value="">分配给...</option>
                      {agents.map((agent: any) => (
                        <option key={agent.id} value={agent.id}>{agent.name}</option>
                      ))}
                    </select>
                  )}
                  {/* 完成按钮 */}
                  {issue.status === 'in_progress' && (
                    <button
                      onClick={() => updateMutation.mutate({ 
                        issueId: issue.id, 
                        data: { status: 'completed' } 
                      })}
                      className="p-1 text-green-500 hover:bg-green-50 rounded"
                      title="标记完成"
                    >
                      <CheckCircle className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </div>
              {/* 底部信息 */}
              <div className="flex items-center gap-4 mt-3 text-sm text-gray-400">
                {issue.assigneeId && (
                  <div className="flex items-center gap-1">
                    <User className="w-4 h-4" />
                    {agents.find((a: any) => a.id === issue.assigneeId)?.name || '未知'}
                  </div>
                )}
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {new Date(issue.createdAt).toLocaleDateString('zh-CN')}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* 创建任务弹窗 */}
      {showCreateModal && (
        <CreateIssueModal 
          companyId={companyId!}
          agents={agents}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            queryClient.invalidateQueries({ queryKey: ['issues'] });
          }}
        />
      )}
    </div>
  );
}

// 创建任务弹窗
function CreateIssueModal({ companyId, agents, onClose, onSuccess }: {
  companyId: string;
  agents: any[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: 'medium',
    assigneeId: '',
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => issuesApi.create(data),
    onSuccess,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: any = {
      companyId,
      title: formData.title,
      description: formData.description || undefined,
      priority: formData.priority,
    };
    if (formData.assigneeId) {
      payload.assigneeId = formData.assigneeId;
    }
    createMutation.mutate(payload);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-[500px]">
        <h3 className="text-lg font-semibold mb-4">新建任务</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">标题 *</label>
            <input
              type="text"
              required
              className="w-full px-3 py-2 border rounded-lg"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">描述</label>
            <textarea
              className="w-full px-3 py-2 border rounded-lg"
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">优先级</label>
            <select
              className="w-full px-3 py-2 border rounded-lg"
              value={formData.priority}
              onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
            >
              <option value="low">低</option>
              <option value="medium">中</option>
              <option value="high">高</option>
              <option value="urgent">紧急</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">分配给</label>
            <select
              className="w-full px-3 py-2 border rounded-lg"
              value={formData.assigneeId}
              onChange={(e) => setFormData({ ...formData, assigneeId: e.target.value })}
            >
              <option value="">暂不分配</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>{agent.name}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 justify-end pt-4">
            <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg">
              取消
            </button>
            <button type="submit" className="px-4 py-2 bg-blue-500 text-white rounded-lg">
              创建
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Issues;