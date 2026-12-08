/* Hàng nút cuối form: Hủy (đóng hộp thoại) và nút chính. Mọi form dùng chung */

/**
 * @param submit  chữ nút chính (nút gửi form) · @param o  {cancel: có nút Hủy không (mặc định có) · cls: kiểu nút chính ('pri' | 'ok')}
 * @returns  HTML
 */
const formButtons=(submit,{cancel=true,cls='pri'}={})=>`<div class="formButtons">${cancel?'<button class="btn ghost" type="button" data-mclose>Hủy</button>':''}<button class="btn ${cls}" type="submit">${submit}</button></div>`;
