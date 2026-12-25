import type { AuditLog, InvitationCode, Permission, Role, User } from '../types';
import { createId } from './units';

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Admin',
  manager: 'Manager',
  chef: 'Head Chef',
  purchaser: 'Purchaser',
  staff: 'Staff',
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
  admin: [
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

export function generateSecureInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  return `KL-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

export function canModifyMember(actorRole: Role | undefined, targetRole: Role): boolean {
  if (!actorRole) return false;
  if (targetRole === 'owner') return actorRole === 'owner';
  return actorRole === 'owner' || actorRole === 'admin' || actorRole === 'manager';
}

export function canAssignRole(actorRole: Role | undefined, targetRole: Role): boolean {
  if (!actorRole || !hasPermission(actorRole, 'team:manage')) return false;
  return canModifyMember(actorRole, targetRole);
}

export function getAssignableRoles(actorRole: Role | undefined): Role[] {
  return (Object.keys(ROLE_LABELS) as Role[]).filter((role) => canAssignRole(actorRole, role));
}

export function isInvitationUsable(
  invite: Pick<InvitationCode, 'revoked' | 'usedBy' | 'expiresAt'>,
  now = Date.now()
): boolean {
  if (invite.revoked || invite.usedBy) return false;
  const expiresAt = new Date(invite.expiresAt).getTime();
  return Number.isFinite(expiresAt) && expiresAt > now;
}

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

const PBKDF2_ITERATIONS = 100_000;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function hashPinLegacy(pin: string, salt: string): Promise<string> {
  const input = `${salt}:${pin}:kitchen-ledger-v4`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return toHex(new Uint8Array(digest));
  }
  // Deterministic fallback when subtle crypto is unavailable (e.g. non-HTTPS LAN)
  let h1 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h1 ^= input.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0');
}

async function derivePbkdf2(pin: string, salt: string, iterations: number): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: encoder.encode(salt), iterations, hash: 'SHA-256' },
    key,
    256
  );
  return toHex(new Uint8Array(bits));
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hash = await derivePbkdf2(pin, salt, PBKDF2_ITERATIONS);
    return `pbkdf2$${PBKDF2_ITERATIONS}$${hash}`;
  }
  return hashPinLegacy(pin, salt);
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
  const candidatePin = pin.trim();
  if (user.pinHash.startsWith('pbkdf2$')) {
    const [, iterRaw, expected] = user.pinHash.split('$');
    const iterations = Number(iterRaw);
    if (!Number.isInteger(iterations) || iterations < 1 || iterations > 1_000_000 || !expected) {
      return false;
    }
    if (typeof crypto === 'undefined' || !crypto.subtle) return false;
    const candidate = await derivePbkdf2(candidatePin, user.salt, iterations);
    return timingSafeEqual(candidate, expected);
  }
  // Legacy single-pass SHA-256/FNV hashes remain verifiable for existing users.
  const legacy = await hashPinLegacy(candidatePin, user.salt);
  return timingSafeEqual(legacy, user.pinHash);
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
