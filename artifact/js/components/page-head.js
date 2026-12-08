/* Đầu trang danh sách: tiêu đề lớn, dòng giới thiệu, nút bên phải */

/**
 * @param title  tiêu đề trang · @param sub  dòng giới thiệu (HTML, bỏ trống được) · @param actions  HTML nút bên phải
 * @returns  HTML
 */
const pageHead=(title,sub='',actions='')=>`<div class="head"><div><h1>${title}</h1>${sub?`<p class="sub">${sub}</p>`:''}</div>${actions}</div>`;
