/* Hook gọi API Google Calendar (docs 12, mục Kênh Google Calendar): tình trạng, kết nối (bản thật: popup sang Google; bản giả dev-google-calendar: gõ email),
   ngắt kết nối; link iCal (mục Kênh Link iCal): xem, tạo / đổi, tắt. Lưu ngay, không chờ hoàn tác (docs 09). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CALENDAR_CONNECT_MESSAGE_TYPE,
  CALENDAR_MESSAGES,
  CalendarConnectMessageSchema,
  ENDPOINTS,
  type CalendarAccount,
  type CalendarFeedResponse,
  type CalendarStatusResponse,
  type ConnectCalendarRequest,
  type ConnectCalendarResponse,
} from '@qlcv/shared';
import { apiFetch } from './client';
import { connectInPopup } from './googlePopup';

/** Khóa lưu tạm tình trạng Google Calendar trong TanStack Query. */
export const CALENDAR_STATUS_KEY = ['calendar', 'status'] as const;

/** Máy chủ ghi lịch mỗi 2 phút: tải lại tình trạng theo nhịp đó khi trang đang mở. */
const STATUS_REFRESH_MS = 60_000;

/**
 * Tình trạng Google Calendar của mình, kèm cách kết nối của máy chủ.
 * @returns  kết quả useQuery
 */
export function useCalendarStatus() {
  return useQuery({ queryKey: CALENDAR_STATUS_KEY, queryFn: () => apiFetch<CalendarStatusResponse>(ENDPOINTS.calendar.status), refetchInterval: STATUS_REFRESH_MS });
}

/**
 * Kết nối Google Calendar. Bản giả của máy chủ trả ngay tài khoản; bản thật trả đường dẫn sang Google, mở trong popup rồi chờ báo về.
 * @returns  kết quả useMutation; gọi mutateAsync({ email? }) → tài khoản vừa kết nối
 */
export function useConnectCalendar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (connectInput: ConnectCalendarRequest): Promise<CalendarAccount> => {
      const response = await apiFetch<ConnectCalendarResponse>(ENDPOINTS.calendar.connect, { method: 'POST', body: JSON.stringify(connectInput) });
      return response.kind === 'connected'
        ? response.account
        : connectInPopup(response.url, {
            windowName: 'qlcv-google-calendar',
            messageType: CALENDAR_CONNECT_MESSAGE_TYPE,
            messageSchema: CalendarConnectMessageSchema,
            connectError: CALENDAR_MESSAGES.connectError,
          });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: CALENDAR_STATUS_KEY }),
  });
}

/**
 * Ngắt kết nối Google Calendar (bản thật: xóa lịch Công việc trên Google).
 * @returns  kết quả useMutation; gọi mutateAsync()
 */
export function useDisconnectCalendar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<void>(ENDPOINTS.calendar.status, { method: 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CALENDAR_STATUS_KEY }),
  });
}

/** Khóa lưu tạm link iCal trong TanStack Query. */
export const CALENDAR_FEED_KEY = ['calendar', 'feed'] as const;

/**
 * Link iCal của mình (docs 12, mục Kênh Link iCal); tải lại theo nhịp như tình trạng để thấy lần ứng dụng lịch tải gần nhất.
 * @returns  kết quả useQuery
 */
export function useCalendarFeed() {
  return useQuery({ queryKey: CALENDAR_FEED_KEY, queryFn: () => apiFetch<CalendarFeedResponse>(ENDPOINTS.calendar.feed), refetchInterval: STATUS_REFRESH_MS });
}

/**
 * Tạo link iCal; đã có thì đổi mã (link cũ ngừng dùng được). Lưu ngay.
 * @returns  kết quả useMutation; gọi mutateAsync() → link mới
 */
export function useCreateCalendarFeed() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<CalendarFeedResponse>(ENDPOINTS.calendar.feed, { method: 'POST' }),
    onSuccess: (feed) => queryClient.setQueryData(CALENDAR_FEED_KEY, feed),
  });
}

/**
 * Tắt link iCal. Lưu ngay.
 * @returns  kết quả useMutation; gọi mutateAsync()
 */
export function useRemoveCalendarFeed() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<void>(ENDPOINTS.calendar.feed, { method: 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CALENDAR_FEED_KEY }),
  });
}
