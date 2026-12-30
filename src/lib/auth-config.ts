/**
 * src/lib/auth-config.ts
 * Provides the server-only typed Docs authentication entry point owned by the shared Auth package.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { ensureDocsServiceAccess, openDocsAuthService, resolveDocsServiceConfig, resolveDocsServicePathAccess } from '@terra-symposium/auth/docs/service';

// TYPES
import type { DatabaseSync } from 'node:sqlite';
import type { Pool } from 'pg';
import type { DocsService, DocsServiceConfig, DocsServiceRole, DocsServiceRolePolicy } from '@terra-symposium/auth/docs/service';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * A role defined by the shared Docs authentication service.
 */
export type DocsAuthRole = DocsServiceRole;
/**
 * Supported external provider identifiers.
 */
export type DocsAuthProvider = 'google' | 'microsoft';
/**
 * Permission policy applied to a Docs role.
 */
export type DocsAuthRolePolicy = DocsServiceRolePolicy;
/**
 * Project and environment settings for Docs authentication; credential fields refer to environment-variable names.
 */
export type DocsAuthConfig = {
  enabled?: boolean;
  workflow?: 'form' | 'api';
  database?: { provider?: 'sqlite' | 'postgres'; pathEnv?: string; urlEnv?: string };
  registration?: { enabled?: boolean };
  emailVerification?: { required?: boolean; smtpUrlEnv?: string; fromEnv?: string };
  methods?: { emailPassword?: boolean };
  providers?: Partial<Record<DocsAuthProvider, { enabled?: boolean; clientIdEnv?: string; clientSecretEnv?: string }>>;
  warrants?: { enabled?: boolean };
  roles?: Partial<Record<DocsAuthRole, Partial<DocsAuthRolePolicy>>>;
};
/**
 * Shared authentication service configuration after applying defaults and environment settings.
 */
export type ResolvedDocsAuthConfig = DocsServiceConfig;
/**
 * The user's project role and path-specific read/write warrants.
 */
export type DocsAuthAccess = { role: DocsAuthRole; warrants: Array<{ path: string; permission: 'read' | 'write' }> };
/**
 * Authentication instance exposed by the opened Docs service.
 */
export type DocsAuthInstance = DocsService['auth'];
/**
 * Open Docs authentication service and its account access operations.
 */
export type DocsAuthService = DocsService;

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/**
 * Resolves project and CI authentication settings through the shared Auth package.
 *
 * @param cfg Project authentication settings with optional overrides.
 * @param env Server process environment used to resolve configured variable names.
 *
 * @returns The normalized Docs authentication service configuration.
 */
export function resolveDocsAuthConfig(cfg: DocsAuthConfig = {}, env: NodeJS.ProcessEnv = process.env): ResolvedDocsAuthConfig {
  return resolveDocsServiceConfig(cfg as Record<string, unknown>, env);
}

/**
 * Resolves a user's read and write permission for one Docs path.
 *
 * @param opts User role, warrants, path, and optional role policy configuration.
 *
 * @returns Effective read and write authorization for the requested path.
 */
export function resolveDocsPathAccess(opts: {
  role: DocsAuthRole;
  warrants?: Array<{ path: string; permission: 'read' | 'write' }>;
  path: string;
  warrantsEnabled?: boolean;
  roles?: Record<DocsAuthRole, DocsAuthRolePolicy>;
}): { read: boolean; write: boolean } {
  return resolveDocsServicePathAccess(opts);
}

/**
 * Creates or reads an account's project-local role and warrants.
 *
 * @param database Open SQLite database or PostgreSQL connection pool.
 * @param provider Database provider for persistence.
 * @param userId Account identifier used to resolve access.
 *
 * @returns The account's role and warrants.
 */
export function ensureDocsAuthAccess(database: DatabaseSync | Pool, provider: 'sqlite' | 'postgres', userId: string): Promise<DocsAuthAccess> {
  return ensureDocsServiceAccess(database, provider, userId);
}

/**
 * Opens the configured project database and its shared authentication service.
 *
 * @param opts Resolved configuration, trusted origins, server secret, and optional verification delivery handler.
 *
 * @returns The opened Docs authentication service.
 */
export function createDocsAuth(opts: {
  config: ResolvedDocsAuthConfig;
  baseURL: string;
  trustedOrigins: string[];
  secret: string;
  sendVerificationOTP?: (payload: { email: string; otp: string; type?: string }) => Promise<void>;
  env?: NodeJS.ProcessEnv;
}): Promise<DocsAuthService> {
  return openDocsAuthService(opts);
}
