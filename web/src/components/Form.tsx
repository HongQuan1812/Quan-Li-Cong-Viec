/* Thẻ <form> dùng chung của mọi form: bỏ kiểm tra sẵn của trình duyệt (form tự kiểm, báo dưới từng ô),
   bấm gửi mà còn ô lỗi thì cuộn tới ô lỗi đầu tiên và đưa con trỏ vào đó (docs 09). */
import type { FormHTMLAttributes } from 'react';
import { focusFirstInvalid } from '../lib/focusFirstInvalid';

/**
 * Form có cuộn tới ô lỗi khi gửi.
 * Lỗi được vẽ sau khi hàm gửi chạy (react-hook-form kiểm bất đồng bộ) nên chờ hết lượt hiện tại và một khung hình rồi mới tìm ô lỗi.
 * @param props  như thẻ <form>
 * @returns      thẻ <form noValidate>
 */
export function Form({ onSubmitCapture, ...formProps }: FormHTMLAttributes<HTMLFormElement>) {
  return (
    <form
      noValidate
      {...formProps}
      onSubmitCapture={(event) => {
        onSubmitCapture?.(event);
        const form = event.currentTarget;
        setTimeout(() => requestAnimationFrame(() => focusFirstInvalid(form)));
      }}
    />
  );
}
