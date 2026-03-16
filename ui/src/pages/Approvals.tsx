// Approvals 页面 - 审批管理

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { approvalsApi, companiesApi } from '../api/client';
import { 
  CheckSquare, Check, X, Clock, 
  UserPlus, UserMinus, DollarSign, FileCheck
} from 'lucide-react';

const TYPE_LABELS = {
  agent_hire: { label: '招聘 Agent', icon: UserPlus },
  agent_fire: { label: '解雇 Agent', icon: UserMinus },
  budget_change: { label: '预算变更', icon: DollarSign },
  task_approval: { label: '任务审批', icon: FileCheck },
};

const STATUS_LABELS = {
  pending: { label: '待审批', color: 'text-yellow-500', bg: 'bg-yellow-100' },
  approved: { label: '已通过', color: 'text-green-500', bg: 'bg-green-100' },
  rejected: { label: '已拒绝', color: 'text-red-500', bg: 'bg-red-100' },
};

export function Approvals() {
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('');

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

  // 获取审批列表
  const { data: approvalsData, isLoading } = useQuery({
    queryKey: ['approvals', companyId, statusFilter],
    queryFn: () => approvalsApi.list({ 
      companyId: companyId!, 
      status: statusFilter || undefined,
    }),
    enabled: !!companyId,
  });

  // 审批通过
  const approveMutation = useMutation({
    mutationFn: ({ approvalId, approvedBy }: { approvalId: string; approvedBy: string }) =>
      approvalsApi.approve(approvalId, approvedBy),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['approvals'] }),
  });

  // 审批拒绝
  const rejectMutation = useMutation({
    mutationFn: ({ approvalId, approvedBy, rejectionReason }: { approvalId: string; approvedBy: string; rejectionReason: string }) =>
      approvalsApi.reject(approvalId, approvedBy, rejectionReason),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['approvals'] }),
  });

  const approvals = approvalsData?.approvals || [];

  // 统计
  const stats = {
    total: approvals.length,
    pending: approvals.filter((a: any) => a.status === 'pending').length,
    approved: approvals.filter((a: any) => a.status === 'approved').length,
    rejected: approvals.filter((a: any) => a.status === 'rejected').length,
  };

  const getTypeIcon = (type: string) => {
    const config = TYPE_LABELS[type as keyof typeof TYPE_LABELS];
    if (!config) return <CheckSquare className="w-5 h-5" />;
    const Icon = config.icon;
    return <Icon className="w-5 h-5" />;
  };

  const getStatusBadge = (status: string) => {
    const config = STATUS_LABELS[status as keyof typeof STATUS_LABELS];
    if (!config) return <span>{status}</span>;
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${config.bg} ${config.color}`}>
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
          审批管理
        </h1>
        <select 
          className="px-3 py-2 border rounded-lg"
          value={companyId || ''}
          onChange={(e) => setCompanyId(e.target.value)}
        >
          {companies?.map((c: any) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-500">总审批</div>
          <div className="text-2xl font-bold">{stats.total}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-500">待审批</div>
          <div className="text-2xl font-bold text-yellow-500">{stats.pending}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-500">已通过</div>
          <div className="text-2xl font-bold text-green-500">{stats.approved}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-500">已拒绝</div>
          <div className="text-2xl font-bold text-red-500">{stats.rejected}</div>
        </div>
      </div>

      {/* 筛选 */}
      <div className="flex gap-2">
        <button
          onClick={() => setStatusFilter('')}
          className={`px-4 py-2 rounded-lg ${!statusFilter ? 'bg-blue-500 text-white' : 'bg-gray-100'}`}
        >
          全部
        </button>
        <button
          onClick={() => setStatusFilter('pending')}
          className={`px-4 py-2 rounded-lg ${statusFilter === 'pending' ? 'bg-yellow-500 text-white' : 'bg-gray-100'}`}
        >
          待审批
        </button>
        <button
          onClick={() => setStatusFilter('approved')}
          className={`px-4 py-2 rounded-lg ${statusFilter === 'approved' ? 'bg-green-500 text-white' : 'bg-gray-100'}`}
        >
          已通过
        </button>
        <button
          onClick={() => setStatusFilter('rejected')}
          className={`px-4 py-2 rounded-lg ${statusFilter === 'rejected' ? 'bg-red-500 text-white' : 'bg-gray-100'}`}
        >
          已拒绝
        </button>
      </div>

      {/* 审批列表 */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="text-center py-8 text-gray-400">加载中...</div>
        ) : approvals.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            <CheckSquare className="w-12 h-12 mx-auto mb-4" />
            <p>暂无审批记录</p>
          </div>
        ) : (
          approvals.map((approval: any) => (
            <div key={approval.id} className="bg-white rounded-lg shadow p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4">
                  <div className="p-2 bg-gray-100 rounded-lg">
                    {getTypeIcon(approval.type)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium">
                        {TYPE_LABELS[approval.type as keyof typeof TYPE_LABELS]?.label || approval.type}
                      </span>
                      {getStatusBadge(approval.status)}
                    </div>
                    {approval.reason && (
                      <p className="text-sm text-gray-500">{approval.reason}</p>
                    )}
                    <div className="text-xs text-gray-400 mt-2">
                      申请人: {approval.requestedBy || '系统'} • {new Date(approval.createdAt).toLocaleString('zh-CN')}
                    </div>
                    {approval.status === 'rejected' && approval.rejectionReason && (
                      <div className="text-xs text-red-500 mt-1">
                        拒绝原因: {approval.rejectionReason}
                      </div>
                    )}
                  </div>
                </div>
                {/* 审批按钮 */}
                {approval.status === 'pending' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => approveMutation.mutate({ 
                        approvalId: approval.id, 
                        approvedBy: 'admin' 
                      })}
                      className="flex items-center gap-1 px-3 py-1.5 bg-green-500 text-white rounded-lg hover:bg-green-600"
                    >
                      <Check className="w-4 h-4" />
                      通过
                    </button>
                    <button
                      onClick={() => {
                        const reason = prompt('请输入拒绝原因:');
                        if (reason) {
                          rejectMutation.mutate({ 
                            approvalId: approval.id, 
                            approvedBy: 'admin',
                            rejectionReason: reason,
                          });
                        }
                      }}
                      className="flex items-center gap-1 px-3 py-1.5 bg-red-500 text-white rounded-lg hover:bg-red-600"
                    >
                      <X className="w-4 h-4" />
                      拒绝
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default Approvals;