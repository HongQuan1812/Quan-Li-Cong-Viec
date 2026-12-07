/* HỢP ĐỒNG API: mỗi nhóm API một file, gom lại ở đây. */
import { ACCOUNT_ENDPOINTS } from './accounts';
import { AUTH_ENDPOINTS } from './auth';
import { HEALTH_ENDPOINTS } from './health';
import { PROFILE_ENDPOINTS } from './profile';

export * from './accounts';
export * from './auth';
export * from './common';
export * from './health';
export * from './profile';

/** Mọi đường dẫn API, theo nhóm. Vd ENDPOINTS.health.check */
export const ENDPOINTS = {
  accounts: ACCOUNT_ENDPOINTS,
  auth: AUTH_ENDPOINTS,
  health: HEALTH_ENDPOINTS,
  profile: PROFILE_ENDPOINTS,
} as const;
