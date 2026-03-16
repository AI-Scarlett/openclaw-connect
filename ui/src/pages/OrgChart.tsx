// OrgChart 页面 - 组织架构图

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { agentsApi, companiesApi } from '../api/client';
import { Network, Users, ChevronDown, ChevronRight } from 'lucide-react';

// 树形节点类型
interface TreeNode {
  id: string;
  name: string;
  role: string;
  title?: string;
  status: string;
  children: TreeNode[];
  reportsTo: string | null;
}

export function OrgChart() {
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  // 获取公司列表
  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: () => companiesApi.list().then(res => res.data),
  });

  // 获取组织架构
  const { data: agents, isLoading } = useQuery({
    queryKey: ['orgChart', companyId],
    queryFn: () => agentsApi.getOrgChart(companyId!),
    enabled: !!companyId,
  });

  // 构建树形结构
  const buildTree = (agentsList: any[]): TreeNode[] => {
    const agentMap = new Map<string, TreeNode>();
    
    // 创建所有节点
    agentsList.forEach((agent: any) => {
      agentMap.set(agent.id, {
        id: agent.id,
        name: agent.name,
        role: agent.role,
        title: agent.title,
        status: agent.status,
        children: [],
        reportsTo: agent.reportsTo,
      });
    });

    // 构建父子关系
    const roots: TreeNode[] = [];
    agentMap.forEach((node) => {
      if (node.reportsTo && agentMap.has(node.reportsTo)) {
        agentMap.get(node.reportsTo)!.children.push(node);
      } else {
        roots.push(node);
      }
    });

    return roots;
  };

  const tree = agents ? buildTree(agents) : [];

  // 展开/折叠节点
  const toggleNode = (nodeId: string) => {
    const newExpanded = new Set(expandedNodes);
    if (newExpanded.has(nodeId)) {
      newExpanded.delete(nodeId);
    } else {
      newExpanded.add(nodeId);
    }
    setExpandedNodes(newExpanded);
  };

  // 渲染树节点
  const renderNode = (node: TreeNode, level = 0) => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedNodes.has(node.id);
    const isSelected = selectedNode === node.id;

    return (
      <div key={node.id} style={{ marginLeft: level * 24 }}>
        <div 
          className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer hover:bg-gray-100 ${
            isSelected ? 'bg-blue-50 border border-blue-200' : ''
          }`}
          onClick={() => setSelectedNode(node.id)}
        >
          {/* 展开/折叠按钮 */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleNode(node.id);
            }}
            className="w-6 h-6 flex items-center justify-center"
          >
            {hasChildren ? (
              isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />
            ) : null}
          </button>

          {/* 状态指示 */}
          <div className={`w-2 h-2 rounded-full ${
            node.status === 'active' ? 'bg-green-500' : 
            node.status === 'paused' ? 'bg-yellow-500' : 'bg-gray-300'
          }`} />

          {/* 节点信息 */}
          <div className="flex-1">
            <div className="font-medium">{node.name}</div>
            <div className="text-sm text-gray-500">
              {node.role} {node.title && `• ${node.title}`}
            </div>
          </div>

          {/* 状态标签 */}
          <span className={`px-2 py-0.5 rounded text-xs ${
            node.status === 'active' ? 'bg-green-100 text-green-700' :
            node.status === 'paused' ? 'bg-yellow-100 text-yellow-700' :
            'bg-gray-100 text-gray-700'
          }`}>
            {node.status === 'active' ? '活跃' : node.status === 'paused' ? '暂停' : '终止'}
          </span>
        </div>

        {/* 子节点 */}
        {hasChildren && isExpanded && (
          <div className="border-l border-gray-200 ml-3">
            {node.children.map((child) => renderNode(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  // 统计信息
  const stats = {
    total: agents?.length || 0,
    active: agents?.filter((a: any) => a.status === 'active').length || 0,
    paused: agents?.filter((a: any) => a.status === 'paused').length || 0,
  };

  return (
    <div className="space-y-6">
      {/* 头部 */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Network className="w-6 h-6" />
          组织架构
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
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-500">总人数</div>
          <div className="text-2xl font-bold">{stats.total}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-500">活跃</div>
          <div className="text-2xl font-bold text-green-500">{stats.active}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-500">已暂停</div>
          <div className="text-2xl font-bold text-yellow-500">{stats.paused}</div>
        </div>
      </div>

      {/* 组织架构图 */}
      <div className="bg-white rounded-lg shadow p-6">
        {isLoading ? (
          <div className="text-center py-8 text-gray-400">加载中...</div>
        ) : tree.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            <Users className="w-12 h-12 mx-auto mb-4" />
            <p>暂无组织架构</p>
            <p className="text-sm">创建 Agent 后自动生成</p>
          </div>
        ) : (
          <div className="space-y-1">
            {tree.map((node) => renderNode(node))}
          </div>
        )}
      </div>

      {/* 底部说明 */}
      <div className="bg-blue-50 rounded-lg p-4 text-sm text-blue-700">
        <p>💡 提示：点击节点可查看详情。点击展开/折叠按钮可展开或收起子节点。</p>
        <p className="mt-1">没有设置上级 (reportsTo) 的 Agent 将显示为根节点。</p>
      </div>
    </div>
  );
}

export default OrgChart;