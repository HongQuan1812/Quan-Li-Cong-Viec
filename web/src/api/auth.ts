/* Hook gọi API đăng nhập: phiên hiện tại, đăng nhập, đăng xuất. */
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { ENDPOINTS, type DemoUsersResponse, type LoginRequest, type LoginResponse, type Session } from '@qlcv/shared';
import { clearTableStates } from '../components/table/tableStateStore';
import { ApiError, apiFetch } from './client';
import { forgetThisDevicePush } from './notify';

/** Khóa lưu tạm phiên đăng nhập trong TanStack Query. */
export const SESSION_KEY = ['session'] as const;

/**
 * Lấy phiên đăng nhập hiện tại từ máy chủ.
 * @returns  phiên; chưa đăng nhập (401) thì null
 */
async function fetchSession(): Promise<Session | null> {
  try {
    return await apiFetch<Session>(ENDPOINTS.auth.me);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

/**
 * Phiên đăng nhập hiện tại. Chỉ gọi API một lần, sau đó dùng lại kết quả đã lưu.
 * @returns  kết quả useQuery; data = phiên, hoặc null nếu chưa đăng nhập
 */
export function useSession() {
  return useQuery({ queryKey: SESSION_KEY, queryFn: fetchSession, staleTime: Infinity });
}

/** Dữ liệu không thuộc riêng người nào (phiên, danh sách tài khoản đăng nhập thử): giữ lại khi đổi người. */
const SHARED_QUERY_ROOTS: readonly unknown[] = [SESSION_KEY[0], 'demo-users'];

/** Dữ liệu của riêng người đang dùng (hồ sơ, nhóm, bảng…). */
const isUserQuery = (query: { queryKey: readonly unknown[] }) => !SHARED_QUERY_ROOTS.includes(query.queryKey[0]);

/**
 * Bỏ dữ liệu đã tải của người vừa dùng: đăng xuất, phiên hết hạn (trang chuyển về Đăng nhập, không ai đang xem dữ liệu đó).
 * Không dùng clear(): nó gỡ luôn phiên đang được theo dõi, nên trang không nhận được phiên mới và đứng yên.
 * @param queryClient  nơi lưu tạm kết quả gọi API
 */
function removeUserData(queryClient: QueryClient): void {
  queryClient.removeQueries({ predicate: isUserQuery });
  clearTableStates();
}

/**
 * Đổi sang người khác mà vẫn ở trang đang mở: xóa dữ liệu của người trước và tải lại ngay phần trang đang hiện
 * (removeQueries không làm trang đang mở tải lại, nên trang vẫn hiện dữ liệu cũ).
 * @param queryClient  nơi lưu tạm kết quả gọi API
 */
function resetUserData(queryClient: QueryClient): void {
  clearTableStates();
  void queryClient.resetQueries({ predicate: isUserQuery });
}

/**
 * Xử lí lỗi của mọi lần gọi API: máy chủ báo chưa đăng nhập (401, vd phiên hết hạn) thì coi như đã đăng xuất.
 * Khung ứng dụng thấy phiên null sẽ chuyển về trang Đăng nhập, nhớ trang đang mở để quay lại sau khi đăng nhập.
 * @param queryClient  nơi lưu tạm kết quả gọi API
 * @param error        lỗi vừa xảy ra
 */
export function handleUnauthorized(queryClient: QueryClient, error: unknown): void {
  if (!(error instanceof ApiError) || error.status !== 401) return;

  // Đánh dấu chưa đăng nhập, rồi bỏ dữ liệu của phiên cũ (đăng nhập lại có thể là người khác)
  queryClient.setQueryData(SESSION_KEY, null);
  removeUserData(queryClient);
}

/**
 * Đăng nhập: nút "Đăng nhập bằng Google", ô đổi người dùng (thử nghiệm). Máy chủ quyết định đăng nhập cách nào:
 * trả phiên luôn (đăng nhập thử) thì lưu phiên; trả đường dẫn thì chuyển trình duyệt sang Google
 * (rời khỏi ứng dụng, máy chủ chuyển về trang `from` sau khi xong).
 * @returns  kết quả useMutation; gọi mutate({ from, userId }) để đăng nhập
 */
export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: LoginRequest) =>
      apiFetch<LoginResponse>(ENDPOINTS.auth.login, { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: (loginResponse) => {
      // Sang Google
      if (loginResponse.kind === 'redirect') {
        window.location.assign(loginResponse.url);
        return;
      }

      // Đã đăng nhập (có thể là người khác, vd đổi người dùng thử): lưu phiên để cả ứng dụng thấy ngay, tải lại dữ liệu theo người mới
      queryClient.setQueryData(SESSION_KEY, loginResponse.session);
      resetUserData(queryClient);
    },
  });
}

/* JUST FOR DEMO: START · danh sách tài khoản để đăng nhập thử; bản thật không có */
/**
 * Các tài khoản chọn được khi đăng nhập thử (trang Đăng nhập, ô đổi người dùng trong menu).
 * @returns  kết quả useQuery; data.users trống khi máy chủ không đăng nhập thử
 */
export function useDemoUsers() {
  return useQuery({
    queryKey: ['demo-users'],
    queryFn: () => apiFetch<DemoUsersResponse>(ENDPOINTS.auth.demoUsers),
    staleTime: 60_000,
  });
}

/**
 * Khôi phục dữ liệu mẫu (menu tài khoản, chỉ bản dev): máy chủ chạy lại seed, mọi phiên bị xóa, nên đăng nhập thử lại đúng người đang dùng
 * và tải lại mọi dữ liệu; người đó không có trong dữ liệu mẫu (vd tài khoản tạo sau) thì về trang Đăng nhập.
 * @returns  kết quả useMutation; mutateAsync(userId) với userId là người đang dùng
 */
export function useReseedDemo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      await apiFetch<void>(ENDPOINTS.demoSeed.reseed, { method: 'POST' });
      void queryClient.invalidateQueries({ queryKey: ['demo-users'] });
      try {
        const loginResponse = await apiFetch<LoginResponse>(ENDPOINTS.auth.login, { method: 'POST', body: JSON.stringify({ userId } satisfies LoginRequest) });
        if (loginResponse.kind === 'session') queryClient.setQueryData(SESSION_KEY, loginResponse.session);
        resetUserData(queryClient);
      } catch {
        removeUserData(queryClient);
        queryClient.setQueryData(SESSION_KEY, null);
      }
    },
  });
}
/* JUST FOR DEMO: END */

/**
 * Đăng xuất.
 * @returns  kết quả useMutation; gọi mutate() để đăng xuất
 */
export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    // Thiết bị này thôi nhận thông báo của người đăng xuất (cần cookie nên làm trước), rồi đăng xuất
    mutationFn: async () => {
      await forgetThisDevicePush();
      await apiFetch<void>(ENDPOINTS.auth.logout, { method: 'POST' });
    },
    // Đánh dấu chưa đăng nhập (trang đang theo dõi phiên thấy ngay và chuyển về Đăng nhập), rồi xóa dữ liệu của người vừa đăng xuất
    onSuccess: () => {
      queryClient.setQueryData(SESSION_KEY, null);
      removeUserData(queryClient);
    },
  });
}
