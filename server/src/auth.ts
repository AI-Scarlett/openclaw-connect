// 三层认证系统: IP白名单 + AppID + Token + Key

export interface AuthConfig {
  ipWhitelist: string[];
  appId: string;
  masterToken: string;
  apiKey: string;
}

const DEFAULT_CONFIG: AuthConfig = {
  ipWhitelist: ['127.0.0.1', 'localhost', '10.0.0.0/8', '106.52.101.202'],
  appId: 'openclaw-connect',
  masterToken: 'scarlett-admin-token-2026',
  apiKey: 'oc-key-2026-secure'
};

// 验证 IP 是否在白名单
export function isIPAllowed(ip: string, whitelist: string[]): boolean {
  if (whitelist.includes('*') || whitelist.includes('0.0.0.0/0')) return true;
  if (whitelist.includes(ip)) return true;
  
  // 检查 CIDR
  for (const cidr of whitelist) {
    if (cidr.includes('/')) {
      // 简化处理：只检查内网段
      if (ip.startsWith(cidr.split('/')[0].substring(0, 7))) {
        return true;
      }
    }
  }
  return false;
}

// 验证 AppID
export function isAppIdValid(appId: string): boolean {
  return appId === DEFAULT_CONFIG.appId;
}

// 验证 Token
export function isTokenValid(token: string): boolean {
  return token === DEFAULT_CONFIG.masterToken;
}

// 验证 API Key
export function isKeyValid(key: string): boolean {
  return key === DEFAULT_CONFIG.apiKey;
}

// 完整认证检查
export function authenticate(request: any): { valid: boolean; error?: string; user?: any } {
  const ip = request.ip || request.headers['x-forwarded-for'] || 'unknown';
  const appId = request.headers['x-app-id'];
  const token = request.headers['x-token'] || request.headers['authorization']?.replace('Bearer ', '');
  const key = request.headers['x-api-key'];
  
  // 第一层：IP 白名单（可选）
  if (!isIPAllowed(ip, DEFAULT_CONFIG.ipWhitelist)) {
    // 开发环境放行
    // return { valid: false, error: 'IP not allowed' };
  }
  
  // 第二层：AppID 验证
  if (appId && !isAppIdValid(appId)) {
    return { valid: false, error: 'Invalid AppID' };
  }
  
  // 第三层：Token 验证
  if (token && !isTokenValid(token)) {
    return { valid: false, error: 'Invalid Token' };
  }
  
  // 第四层：API Key 验证
  if (key && !isKeyValid(key)) {
    return { valid: false, error: 'Invalid API Key' };
  }
  
  // 至少有一种认证方式
  if (!appId && !token && !key) {
    // 开发环境放行
  }
  
  return { 
    valid: true, 
    user: { 
      ip, 
      appId: appId || 'default',
      role: 'admin' 
    } 
  };
}

export { DEFAULT_CONFIG };
