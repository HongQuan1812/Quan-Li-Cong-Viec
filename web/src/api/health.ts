/* Hook gọi nhóm API health. */
import { useQuery } from '@tanstack/react-query';
import { ENDPOINTS, type HealthResponse } from '@ulaw/shared';
import { apiFetch } from './client';

/**
 * Hỏi máy chủ còn sống không.
 * @returns  kết quả TanStack Query của GET /api/health
 */
export function useHealth() {
  return useQuery({ queryKey: ['health'], queryFn: () => apiFetch<HealthResponse>(ENDPOINTS.health.check) });
}
