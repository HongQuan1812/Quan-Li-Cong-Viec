/* HỢP ĐỒNG API: mỗi nhóm API một file, gom lại ở đây. */
import { ACCOUNT_ENDPOINTS } from './accounts';
import { AUTH_ENDPOINTS } from './auth';
import { HEALTH_ENDPOINTS } from './health';

export * from './accounts';
export * from './auth';
export * from './common';
export * from './health';

/** Mọi đường dẫn API, theo nhóm. Vd ENDPOINTS.health.check */
export const ENDPOINTS = {
  accounts: ACCOUNT_ENDPOINTS,
  auth: AUTH_ENDPOINTS,
  health: HEALTH_ENDPOINTS,
} as const;
