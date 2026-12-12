/* Thẻ <form> dùng chung của mọi form: bỏ kiểm tra sẵn của trình duyệt (form tự kiểm, báo dưới từng ô),
   bấm gửi mà còn ô lỗi thì cuộn tới ô lỗi đầu tiên và đưa con trỏ vào đó (docs 09).
   Chỉ nhận lần gửi của chính nó: hộp con mở từ trong form (vd Thêm tổ hợp trong Đăng tin) nằm ở portal nhưng sự kiện gửi vẫn lan lên form cha theo cây React. */
import type { FormHTMLAttributes } from 'react';
import { focusFirstInvalid } from '../lib/focusFirstInvalid';

/**
 * Form có cuộn tới ô lỗi khi gửi.
 * Lỗi được vẽ sau khi hàm gửi chạy (react-hook-form kiểm bất đồng bộ) nên chờ hết lượt hiện tại và một khung hình rồi mới tìm ô lỗi.
 * @param props  như thẻ <form>
 * @returns      thẻ <form noValidate>
 */
export function Form({ onSubmit, onSubmitCapture, ...formProps }: FormHTMLAttributes<HTMLFormElement>) {
  return (
    <form
      noValidate
      {...formProps}
      onSubmit={(event) => {
        if (event.target === event.currentTarget) onSubmit?.(event);
      }}
      onSubmitCapture={(event) => {
        if (event.target !== event.currentTarget) return;
        onSubmitCapture?.(event);
        const form = event.currentTarget;
        setTimeout(() => requestAnimationFrame(() => focusFirstInvalid(form)));
      }}
    />
  );
}
