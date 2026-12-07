/* HỢP ĐỒNG API: mỗi nhóm API một file, gom lại ở đây. */
import { AUTH_ENDPOINTS } from './auth';
import { HEALTH_ENDPOINTS } from './health';

export * from './auth';
export * from './common';
export * from './health';

/** Mọi đường dẫn API, theo nhóm. Vd ENDPOINTS.health.check */
export const ENDPOINTS = {
  auth: AUTH_ENDPOINTS,
  health: HEALTH_ENDPOINTS,
} as const;
