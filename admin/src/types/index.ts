export interface AdminProfile {
  id: string;
  email: string;
  displayName?: string | null;
  role: string;
  isEnabled?: boolean;
}

export interface Device {
  id: string;
  userId: string;
  deviceName?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  androidVersion?: string | null;
  appVersion?: string | null;
  status: string;
  registeredAt?: string;
  lastOnlineAt?: string | null;
  lastActivityAt?: string | null;
  createdAt?: string;
  user?: { id: string; email: string; displayName?: string | null };
}

export interface User {
  id: string;
  email: string;
  displayName?: string | null;
  status: string;
  createdAt: string;
  updatedAt?: string;
  _count?: { devices: number; vpnSessions?: number };
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  admin?: { id?: string; email: string; displayName?: string | null; role?: string };
  metadata?: unknown;
}

export interface VpnServer {
  id: string;
  name: string;
  country: string;
  city?: string | null;
  endpoint: string;
  publicKey: string;
  isEnabled: boolean;
  createdAt?: string;
}

export interface ApiList<T> {
  items?: T[];
  data?: T[];
  total?: number;
}
