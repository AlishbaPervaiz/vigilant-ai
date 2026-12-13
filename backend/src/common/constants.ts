// Purpose: Shared backend constants (role names).
// Connects to: RolesGuard, UsersService, AuthService, seed.ts. Single source of truth for role strings.
export const ROLE_ADMIN = 'Administrator';
export const ROLE_ANALYST = 'Security Analyst';
export const ROLE_VIEWER = 'Viewer';
export const ALL_ROLES = [ROLE_ADMIN, ROLE_ANALYST, ROLE_VIEWER] as const;

// Keys that must never be written to audit logs or returned to clients.
export const SECRET_KEY_PATTERN = /(password|token|secret|hash|authorization|jwt)/i;

export function sanitizeAuditMetadata(
  metadata: Record<string, unknown> | undefined | null,
): Record<string, unknown> | null {
  if (!metadata) return null;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (SECRET_KEY_PATTERN.test(key)) continue;
    clean[key] = value;
  }
  return clean;
}
