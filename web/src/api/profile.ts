/* Hook gọi API hồ sơ Tôi (của chính mình). Mọi lệnh sửa trả về hồ sơ mới: lưu thẳng vào bộ nhớ tạm, không phải tải lại. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ENDPOINTS,
  PROFILE_FORM_PARTS,
  profileFieldPath,
  profileFieldValuesPath,
  profileMainValuePath,
  profileValuePath,
  type CreateProfileFieldRequest,
  type MyProfile,
  type OnboardingRequest,
  type ProfileCccdsResponse,
  type ProfileValueRequest,
  type Session,
  type UpdateNameRequest,
  type UpdateProfileFieldRequest,
} from '@qlcv/shared';
import { ACCOUNTS_KEY } from './accounts';
import { SESSION_KEY } from './auth';
import { TEAMS_KEY } from './teams';
import { apiFetch, multipartBody } from './client';

/** Khóa lưu tạm hồ sơ của mình trong TanStack Query. */
export const PROFILE_KEY = ['profile'] as const;

/**
 * Hồ sơ của mình: các trường, giá trị (CCCD che).
 * @returns  kết quả useQuery
 */
export function useMyProfile() {
  return useQuery({ queryKey: PROFILE_KEY, queryFn: () => apiFetch<MyProfile>(ENDPOINTS.profile.me) });
}

/**
 * CCCD đầy đủ của mình; chỉ tải khi cần (bấm Hiện, mở hộp Sửa giá trị CCCD), không giữ lại sau khi thôi dùng.
 * @param enabled  true = tải
 * @returns        kết quả useQuery; data = số CCCD theo id giá trị
 */
export function useMyCccds(enabled: boolean) {
  return useQuery({
    queryKey: [...PROFILE_KEY, 'cccds'],
    queryFn: () => apiFetch<ProfileCccdsResponse>(ENDPOINTS.profile.cccds),
    select: (response) => response.values,
    enabled,
    gcTime: 0,
  });
}

/**
 * Lệnh sửa hồ sơ: gửi lên, lưu hồ sơ mới vào bộ nhớ tạm; bảng Quản lí tài khoản (SĐT, CCCD) tải lại khi mở;
 * dữ liệu nhóm (thông tin đã cung cấp cho nhóm lấy từ hồ sơ) tải lại.
 * @param request  hàm gửi lên, nhận biến của lệnh, trả hồ sơ mới
 * @returns        kết quả useMutation
 */
function useProfileMutation<Variables>(request: (variables: Variables) => Promise<MyProfile>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: (profile) => {
      queryClient.setQueryData(PROFILE_KEY, profile);
      queryClient.removeQueries({ queryKey: [...PROFILE_KEY, 'cccds'] });
      void queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY });
      void queryClient.invalidateQueries({ queryKey: TEAMS_KEY });
    },
  });
}

/**
 * Gửi một lệnh JSON lên API hồ sơ.
 * @param path    đường dẫn sau /api
 * @param method  POST | PUT | DELETE
 * @param body    body (không có với DELETE, đặt giá trị chính)
 * @returns       hồ sơ mới
 */
const sendProfile = (path: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown) =>
  apiFetch<MyProfile>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });

/**
 * Gửi thêm trường, thêm / sửa giá trị (multipart): phần chữ, tệp mới của trường Tệp (chỉ ở trình duyệt tới lúc bấm lưu).
 * @param path     đường dẫn sau /api
 * @param method   POST | PUT
 * @param request  phần chữ
 * @param file     tệp mới; không có: null
 * @returns        hồ sơ mới
 */
const sendProfileForm = (path: string, method: 'POST' | 'PUT', request: unknown, file: File | null) =>
  apiFetch<MyProfile>(path, { method, body: multipartBody(PROFILE_FORM_PARTS.request, request, file ? [[PROFILE_FORM_PARTS.file, file]] : []) });

/** Thêm trường: mutate({ fieldInput, file }); file: tệp của giá trị đầu tiên (trường Tệp). */
export const useCreateProfileField = () =>
  useProfileMutation(({ fieldInput, file = null }: { fieldInput: CreateProfileFieldRequest; file?: File | null }) =>
    sendProfileForm(ENDPOINTS.profile.fields, 'POST', fieldInput, file),
  );

/** Đổi tên, kiểu trường: mutate({ fieldId, fieldInput }). */
export const useUpdateProfileField = () =>
  useProfileMutation(({ fieldId, fieldInput }: { fieldId: string; fieldInput: UpdateProfileFieldRequest }) =>
    sendProfile(profileFieldPath(fieldId), 'PUT', fieldInput),
  );

/** Xóa trường: mutate(fieldId). */
export const useDeleteProfileField = () => useProfileMutation((fieldId: string) => sendProfile(profileFieldPath(fieldId), 'DELETE'));

/** Thêm giá trị: mutate({ fieldId, valueInput, file }); file: tệp (trường Tệp). */
export const useAddProfileValue = () =>
  useProfileMutation(({ fieldId, valueInput, file = null }: { fieldId: string; valueInput: ProfileValueRequest; file?: File | null }) =>
    sendProfileForm(profileFieldValuesPath(fieldId), 'POST', valueInput, file),
  );

/** Sửa giá trị, nhãn: mutate({ valueId, valueInput, file }); file: tệp mới thay tệp cũ (trường Tệp), không có thì giữ tệp cũ. */
export const useUpdateProfileValue = () =>
  useProfileMutation(({ valueId, valueInput, file = null }: { valueId: string; valueInput: ProfileValueRequest; file?: File | null }) =>
    sendProfileForm(profileValuePath(valueId), 'PUT', valueInput, file),
  );

/** Xóa giá trị: mutate(valueId). */
export const useDeleteProfileValue = () => useProfileMutation((valueId: string) => sendProfile(profileValuePath(valueId), 'DELETE'));

/** Đặt giá trị chính ★: mutate(valueId). */
export const useSetMainProfileValue = () => useProfileMutation((valueId: string) => sendProfile(profileMainValuePath(valueId), 'POST'));

/**
 * Đổi họ tên của mình: lưu phiên mới (tên trên menu đổi ngay), bảng tài khoản tải lại khi mở.
 * @returns  kết quả useMutation; gọi mutateAsync({ name })
 */
export function useUpdateMyName() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (nameInput: UpdateNameRequest) => apiFetch<Session>(ENDPOINTS.profile.name, { method: 'PUT', body: JSON.stringify(nameInput) }),
    onSuccess: (session) => {
      queryClient.setQueryData(SESSION_KEY, session);
      void queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY });
    },
  });
}

/**
 * Lưu màn Bổ sung thông tin (lần đầu đăng nhập): lưu phiên mới (đã bổ sung, AppLayout cho vào app), hồ sơ và bảng tài khoản tải lại khi mở.
 * @returns  kết quả useMutation; gọi mutateAsync({ name, cccd, phone })
 */
export function useCompleteOnboarding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (onboardingInput: OnboardingRequest) =>
      apiFetch<Session>(ENDPOINTS.profile.onboarding, { method: 'PUT', body: JSON.stringify(onboardingInput) }),
    onSuccess: (session) => {
      queryClient.setQueryData(SESSION_KEY, session);
      void queryClient.invalidateQueries({ queryKey: PROFILE_KEY });
      void queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY });
    },
  });
}
