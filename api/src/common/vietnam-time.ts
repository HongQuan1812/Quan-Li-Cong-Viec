/* Đổi thời điểm trong database (UTC) sang giờ Việt Nam theo dạng hợp đồng API dùng. Hàm nằm ở shared (giao diện cũng cần giờ Việt Nam hiện tại để tính trạng thái việc). */
export { fromVietnamTime, toVietnamSeconds, toVietnamTime } from '@qlcv/shared';
