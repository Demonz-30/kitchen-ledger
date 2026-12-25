import type { AuditLog, Permission, Role, User } from '../types';
import { createId } from './units';

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  manager: 'Manager',
  chef: 'Head Chef',
  purchaser: 'Purchaser',
  staff: 'Kitchen Staff',
};

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: [
    'dashboard:view',
    'inventory:view',
    'inventory:write',
    'recipes:view',
    'recipes:write',
    'procurement:view',
    'procurement:write',
    'production:view',
    'production:write',
    'finance:view',
    'finance:write',
    'safety:view',
    'safety:write',
    'team:view',
    'team:manage',
    'reports:view',
    'settings:manage',
  ],
  manager: [
    'dashboard:view',
    'inventory:view',
    'inventory:write',
    'recipes:view',
    'recipes:write',
    'procurement:view',
    'procurement:write',
    'production:view',
    'production:write',
    'finance:view',
    'finance:write',
    'safety:view',
    'safety:write',
    'team:view',
    'team:manage',
    'reports:view',
    'settings:manage',
  ],
  chef: [
    'dashboard:view',
    'inventory:view',
    'inventory:write',
    'recipes:view',
    'recipes:write',
    'procurement:view',
    'production:view',
    'production:write',
    'safety:view',
    'safety:write',
    'team:view',
    'reports:view',
  ],
  purchaser: [
    'dashboard:view',
    'inventory:view',
    'inventory:write',
    'recipes:view',
    'procurement:view',
    'procurement:write',
    'finance:view',
    'finance:write',
    'safety:view',
    'team:view',
  ],
  staff: [
    'dashboard:view',
    'inventory:view',
    'recipes:view',
    'production:view',
    'production:write',
    'safety:view',
    'safety:write',
    'team:view',
  ],
};

export function hasPermission(role: Role | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function generateSalt(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const input = `${salt}:${pin}:kitchen-ledger-v4`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic fallback when subtle crypto is unavailable (e.g. non-HTTPS LAN)
  let h1 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h1 ^= input.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0');
}

export async function createLocalUser(name: string, role: Role, pin: string): Promise<User> {
  if (!name.trim()) throw new Error('Nama pengguna wajib diisi');
  if (pin.trim().length < 4) throw new Error('PIN minimal 4 digit');
  const salt = generateSalt();
  const pinHash = await hashPin(pin.trim(), salt);
  return {
    id: createId(),
    name: name.trim(),
    role,
    pinHash,
    salt,
    active: true,
    createdAt: new Date().toISOString(),
  };
}

export async function verifyUserPin(user: User, pin: string): Promise<boolean> {
  if (!user.active) return false;
  const candidate = await hashPin(pin.trim(), user.salt);
  return candidate === user.pinHash;
}

export function createAuditEntry(
  user: Pick<User, 'id' | 'name' | 'role'> | null,
  action: string,
  entity: string,
  details: string,
  entityId?: string
): AuditLog {
  return {
    id: createId(),
    timestamp: new Date().toISOString(),
    userId: user?.id || 'system',
    userName: user?.name || 'System',
    role: user?.role || 'owner',
    action,
    entity,
    entityId,
    details,
  };
}
