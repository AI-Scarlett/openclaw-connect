// Goals 页面 - 目标管理

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { goalsApi, companiesApi, issuesApi } from '../api/client';
import { Target, Plus, CheckCircle, Clock, TrendingUp, AlertCircle } from 'lucide-react';

export function Goals() {
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<string | null>(null);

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

  // 获取目标列表
  const { data: goals, isLoading } = useQuery({
    queryKey: ['goals', companyId],
    queryFn: () => goalsApi.list({ companyId: companyId! }),
    enabled: !!companyId,
  });

  // 获取目标进度
  const { data: goalProgress } = useQuery({
    queryKey: ['goalProgress', selectedGoal],
    queryFn: () => goalsApi.getProgress(selectedGoal!),
    enabled: !!selectedGoal,
  });

  // 更新目标
  const updateMutation = useMutation({
    mutationFn: ({ goalId, data }: { goalId: string; data: any }) =>
      goalsApi.update(goalId, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['goals'] }),
  });

  const getStatusBadge = (status: string) => {
    const styles = {
      active: 'bg-green-100 text-green-700',
      completed: 'bg-blue-100 text-blue-700',
      cancelled: 'bg-gray-100 text-gray-700',
    };
    const labels = { active: '进行中', completed: '已完成', cancelled: '已取消' };
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${styles[status as keyof typeof styles] || styles.active}`}>
        {labels[status as keyof typeof labels] || status}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* 头部 */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Target className="w-6 h-6" />
          目标管理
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
            新建目标
          </button>
        </div>
      </div>

      {/* 目标列表 */}
      <div className="grid gap-4">
        {isLoading ? (
          <div className="text-center py-8 text-gray-400">加载中...</div>
        ) : !goals || goals.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            <Target className="w-12 h-12 mx-auto mb-4" />
            <p>暂无目标</p>
            <p className="text-sm">创建目标来追踪团队进展</p>
          </div>
        ) : (
          goals.map((goal: any) => (
            <div 
              key={goal.id} 
              className={`bg-white rounded-lg shadow p-6 cursor-pointer hover:shadow-md transition-shadow ${
                selectedGoal === goal.id ? 'ring-2 ring-blue-500' : ''
              }`}
              onClick={() => setSelectedGoal(goal.id)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    {getStatusBadge(goal.status)}
                  </div>
                  <h3 className="font-semibold text-lg">{goal.title}</h3>
                  {goal.description && (
                    <p className="text-sm text-gray-500 mt-1">{goal.description}</p>
                  )}
                </div>
                <div className="ml-4 flex gap-2">
                  {goal.status === 'active' && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        updateMutation.mutate({ goalId: goal.id, data: { status: 'completed' } });
                      }}
                      className="p-2 text-green-500 hover:bg-green-50 rounded"
                      title="标记完成"
                    >
                      <CheckCircle className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-4 flex items-center gap-4 text-sm text-gray-500">
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {new Date(goal.createdAt).toLocaleDateString('zh-CN')}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* 目标详情 */}
      {selectedGoal && goalProgress && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="font-semibold text-lg mb-4">目标详情</h3>
          <div className="grid grid-cols-4 gap-4 mb-4">
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-500">{goalProgress.progress}%</div>
              <div className="text-sm text-gray-500">完成进度</div>
            </div>
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold">{goalProgress.total}</div>
              <div className="text-sm text-gray-500">总任务数</div>
            </div>
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-green-500">{goalProgress.completed}</div>
              <div className="text-sm text-gray-500">已完成</div>
            </div>
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <div className="text-2xl font-bold text-yellow-500">{goalProgress.pending}</div>
              <div className="text-sm text-gray-500">待处理</div>
            </div>
          </div>
          {/* 进度条 */}
          <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
            <div 
              className="h-full bg-blue-500 transition-all"
              style={{ width: `${goalProgress.progress}%` }}
            />
          </div>
        </div>
      )}

      {/* 创建目标弹窗 */}
      {showCreateModal && (
        <CreateGoalModal 
          companyId={companyId!}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            setShowCreateModal(false);
            queryClient.invalidateQueries({ queryKey: ['goals'] });
          }}
        />
      )}
    </div>
  );
}

// 创建目标弹窗
function CreateGoalModal({ companyId, onClose, onSuccess }: {
  companyId: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
  });

  const createMutation = useMutation({
    mutationFn: (data: any) => goalsApi.create(data),
    onSuccess,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      companyId,
      title: formData.title,
      description: formData.description || undefined,
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-[500px]">
        <h3 className="text-lg font-semibold mb-4">新建目标</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">目标名称 *</label>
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

export default Goals;