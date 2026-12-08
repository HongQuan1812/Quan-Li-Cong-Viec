/* Tiện ích chung: thoát HTML, sao chép, lấy phần tử, phần trăm, chữ cái đầu */

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* chữ để so khi tìm, lọc: bỏ dấu, chữ thường (như normalizeText của cổng) */
const normalizeText=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase();
const clone=o=>JSON.parse(JSON.stringify(o));
const $=id=>document.getElementById(id);
const pct=(n,d)=>d?Math.round(n*100/d):0;
const initials=n=>n.split(' ').pop().slice(0,1).toUpperCase();
