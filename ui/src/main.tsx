import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import axios from 'axios';
import Dashboard from './pages/Dashboard';
import Agents from './pages/Agents';
import Costs from './pages/Costs';
import Issues from './pages/Issues';
import OrgChart from './pages/OrgChart';
import Goals from './pages/Goals';
import Approvals from './pages/Approvals';
import './index.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://106.52.101.202:3100';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60,
      retry: 1,
    },
  },
});

// 自动登录
async function autoLogin() {
  const token = localStorage.getItem('token');
  if (token) return token;
  
  try {
    const res = await axios.post(`${API_BASE_URL}/api/auth/auto-login`);
    if (res.data.token) {
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      return res.data.token;
    }
  } catch (e) {
    console.error('Auto login failed:', e);
  }
  return null;
}

// 侧边栏配置
const menuItems = [
  { path: '/', label: '仪表盘', icon: '📊' },
  { path: '/agents', label: 'Agent 管理', icon: '🤖' },
  { path: '/issues', label: '任务列表', icon: '📋' },
  { path: '/goals', label: '目标管理', icon: '🎯' },
  { path: '/org', label: '组织架构', icon: '🏢' },
  { path: '/costs', label: '成本管理', icon: '💰' },
  { path: '/approvals', label: '审批管理', icon: '✅' },
];

function App() {
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    autoLogin().then(() => setLoading(false));
  }, []);
  
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">加载中...</p>
        </div>
      </div>
    );
  }
  
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <div className="flex min-h-screen bg-gray-100">
          {/* 侧边栏 */}
          <aside className="w-56 bg-white shadow-lg">
            <div className="p-4 border-b">
              <h1 className="text-xl font-bold text-blue-600">OpenClaw</h1>
              <p className="text-xs text-gray-500">Connect Enterprise</p>
            </div>
            <nav className="p-2">
              {menuItems.map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-100 text-gray-700 hover:text-gray-900"
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </a>
              ))}
            </nav>
          </aside>

          {/* 主内容区 */}
          <main className="flex-1 p-6 overflow-auto">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/agents" element={<Agents />} />
              <Route path="/issues" element={<Issues />} />
              <Route path="/goals" element={<Goals />} />
              <Route path="/org" element={<OrgChart />} />
              <Route path="/costs" element={<Costs />} />
              <Route path="/approvals" element={<Approvals />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);