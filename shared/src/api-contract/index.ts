/* HỢP ĐỒNG API: mỗi nhóm API một file, gom lại ở đây. */
import { HEALTH_ENDPOINTS } from './health';

export * from './common';
export * from './health';

/** Mọi đường dẫn API, theo nhóm. Vd ENDPOINTS.health.check */
export const ENDPOINTS = {
  health: HEALTH_ENDPOINTS,
} as const;
