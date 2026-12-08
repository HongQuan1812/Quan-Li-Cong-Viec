/* Trang Cấu hình và trang Giao diện */

const SETTINGS=[['giao-dien','giaodien','Giao diện','Nền sáng, nền tối hoặc theo máy'],['thong-bao','thongbao','Thông báo','Nhắc việc qua Google Calendar và thông báo trên thiết bị'],['tai-khoan','thanhvien','Quản lí tài khoản','Tạo, sửa tài khoản, đặt Admin (chỉ Admin)']];
function settings(){
  return `${pageHead('Cấu hình')}
  <nav class="setGrid" aria-label="Các trang cấu hình">${SETTINGS.filter(([path])=>path!=='tai-khoan'||isAppAdmin()).map(([path,ic,title,desc])=>`<a class="setCard" href="#cauhinh/${path}"><span class="setIcon">${IC[ic]}</span><strong class="setTitle">${title}</strong><span class="setDesc">${desc}</span></a>`).join('')}</nav>`;
}
/* trang Giao diện: chọn Theo máy / Sáng / Tối, áp dụng ngay, nhớ trên trình duyệt này */
function themePage(){
  const theme=document.documentElement.dataset.theme||'auto';
  const opts=[['auto','Theo máy','Đổi theo cài đặt sáng / tối của máy','<span class="pl"><i></i><i></i><i></i></span><span class="pd"><i></i><i></i><i></i></span>'],
    ['light','Nền sáng','Luôn dùng nền sáng','<span class="pl"><i></i><i></i><i></i></span>'],
    ['dark','Nền tối','Luôn dùng nền tối','<span class="pd"><i></i><i></i><i></i></span>']];
  return `${backLink('#cauhinh')}
  <section class="card"><h2 style="font-size:17px">Giao diện</h2><p class="sub">Chọn nền cho trang. Áp dụng ngay, lưu trên trình duyệt này.</p>
  <div class="themeGrid" role="radiogroup" aria-label="Giao diện">${opts.map(([k,l,d,p])=>`<label class="themeOpt"><input type="radio" name="theme" value="${k}" data-fk="theme-${k}" ${theme===k?'checked':''}><span class="prev" aria-hidden="true">${p}</span><span class="themeName">${l}</span><small>${d}</small></label>`).join('')}</div>
  </section>`;
}
