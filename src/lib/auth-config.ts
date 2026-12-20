/**
 * Docs' typed entry point for authentication owned by @terra-symposium/auth.
 */
import type { DatabaseSync } from 'node:sqlite';
import type { Pool } from 'pg';
import { ensureDocsServiceAccess, openDocsAuthService, resolveDocsServiceConfig, resolveDocsServicePathAccess } from '@terra-symposium/auth/docs/service';
import type { DocsService, DocsServiceConfig, DocsServiceRole, DocsServiceRolePolicy } from '@terra-symposium/auth/docs/service';

export type DocsAuthRole = DocsServiceRole;
export type DocsAuthProvider = 'google' | 'microsoft';
export type DocsAuthRolePolicy = DocsServiceRolePolicy;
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
export type ResolvedDocsAuthConfig = DocsServiceConfig;
export type DocsAuthAccess = { role: DocsAuthRole; warrants: Array<{ path: string; permission: 'read' | 'write' }> };
export type DocsAuthInstance = DocsService['auth'];
export type DocsAuthService = DocsService;

/** Resolves package and CI auth settings through the shared auth package. */
export function resolveDocsAuthConfig(config: DocsAuthConfig = {}, env: NodeJS.ProcessEnv = process.env): ResolvedDocsAuthConfig {
  return resolveDocsServiceConfig(config as Record<string, unknown>, env);
}

/** Resolves a user's read and write permission for one Docs path. */
export function resolveDocsPathAccess(options: {
  role: DocsAuthRole;
  warrants?: Array<{ path: string; permission: 'read' | 'write' }>;
  path: string;
  warrantsEnabled?: boolean;
  roles?: Record<DocsAuthRole, DocsAuthRolePolicy>;
}): { read: boolean; write: boolean } {
  return resolveDocsServicePathAccess(options);
}

/** Creates or reads an account's project-local role and warrants. */
export function ensureDocsAuthAccess(database: DatabaseSync | Pool, provider: 'sqlite' | 'postgres', userId: string): Promise<DocsAuthAccess> {
  return ensureDocsServiceAccess(database, provider, userId);
}

/** Opens the configured project database and its shared auth service. */
export function createDocsAuth(options: {
  config: ResolvedDocsAuthConfig;
  baseURL: string;
  trustedOrigins: string[];
  secret: string;
  sendVerificationOTP?: (payload: { email: string; otp: string; type?: string }) => Promise<void>;
  env?: NodeJS.ProcessEnv;
}): Promise<DocsAuthService> {
  return openDocsAuthService(options);
}
