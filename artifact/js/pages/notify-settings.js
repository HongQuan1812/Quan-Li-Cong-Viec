/* Trang Cấu hình › Thông báo: hai kênh ngoài app (Google Calendar, thông báo trên thiết bị) và chọn loại tin nào đi kênh nào.
   Bản mẫu: chưa có máy chủ nên chưa gửi tin thật; riêng quyền thông báo và nút Gửi thử chạy thật trên trình duyệt đang dùng. */

/* các loại tin: khóa, tên, mô tả, có mốc giờ không (chỉ loại có mốc giờ mới ghi được lên Google Calendar), mặc định [Calendar, thiết bị] */
const NOTIFY_TYPES=[
  ['assigned','Được giao việc','Có người giao việc cho bạn, hoặc thêm bạn làm người theo dõi',false,[false,true]],
  ['approve','Có việc chờ bạn duyệt','Thành viên thêm việc, AI đề xuất việc trong nhóm bạn có quyền duyệt',false,[false,true]],
  ['returned','Việc bị đổi người hoặc trả lại','Bạn không còn làm việc đó, hoặc việc được giao lại',false,[false,true]],
  ['reported','Người thực hiện báo xong','Việc bạn theo dõi: có người báo xong phần việc, chờ bạn xác nhận',false,[false,true]],
  ['dueSoon','Sắp tới hạn chót','Việc bạn làm hoặc theo dõi sắp tới hạn',true,[true,true]],
  ['overdue','Đã quá hạn','Việc bạn làm hoặc theo dõi đã quá hạn mà chưa xong',false,[false,true]],
  ['timeWindow','Việc có khung thời gian, buổi đã đăng kí','Ghi lên lịch đúng giờ bắt đầu, kết thúc',true,[true,false]],
  ['signupClose','Hạn đăng kí sắp đóng','Việc tự đăng kí bạn chưa đăng kí',true,[false,true]],
  ['news','Tin mới trong nhóm','Bài đăng mới ở Tin tức của các nhóm bạn ở',false,[false,false]]];
const REMIND_OPTS=[['15m','15 phút trước'],['1h','1 giờ trước'],['1d','1 ngày trước'],['1d1h','1 ngày và 1 giờ trước']];

/* cấu hình thông báo của người đang dùng (lưu cùng dữ liệu app; Khôi phục dữ liệu mẫu thì về mặc định) */
function myNotify(){
  db.notify=db.notify||{};
  if(!db.notify[ui.me])db.notify[ui.me]={cal:{on:false,remind:'1d1h'},types:Object.fromEntries(NOTIFY_TYPES.map(([k,,,,d])=>[k,{cal:d[0],push:d[1]}])),quiet:{on:true,from:'18:00',to:'07:30',weekend:true},batch:true};
  return db.notify[ui.me];
}

/* quyền thông báo của trình duyệt này: unsupported · ios (iPhone chưa thêm vào màn hình chính) · default · denied · granted */
const isIOS=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function pushState(){
  if(isIOS()&&!isStandalone())return 'ios';
  if(!('Notification' in window))return 'unsupported';
  return Notification.permission;
}
/* trình duyệt đang dùng, để hướng dẫn đúng chỗ bấm */
const browserName=()=>{const u=navigator.userAgent;return /Edg\//.test(u)?'Edge':/Firefox\//.test(u)?'Firefox':/Chrome\//.test(u)?'Chrome':/Safari\//.test(u)?'Safari':'trình duyệt'};
const osName=()=>{const u=navigator.userAgent;return isIOS()?'ios':/Android/.test(u)?'android':/Mac/.test(u)?'mac':/Win/.test(u)?'win':'other'};

/* biểu tượng "điều chỉnh" cạnh thanh địa chỉ (Chrome, Edge), vẽ nhỏ để người dùng nhận ra */
const TUNE_ICO='<svg class="nfKey" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M2 5h7M12 5h2M2 11h2M7 11h7"/><circle cx="10.5" cy="5" r="1.6"/><circle cx="5.5" cy="11" r="1.6"/></svg>';
/* 3 bước ngắn mở lại thông báo cho riêng app này */
function unblockSteps(){
  const b=browserName();
  const steps=b==='Safari'?['Mở <b>Safari › Cài đặt › Trang web</b>','Chọn <b>Thông báo</b>, tìm app này, chọn <b>Cho phép</b>','Tải lại trang']
    :b==='Firefox'?['Bấm biểu tượng bên trái thanh địa chỉ','Ở <b>Gửi thông báo</b>, bấm <b>×</b> để bỏ chặn','Tải lại trang, bấm <b>Bật thông báo</b>']
    :[`Bấm ${TUNE_ICO} bên trái thanh địa chỉ`,'Chọn <b>Cài đặt trang web</b>','Ở <b>Thông báo</b>, chọn <b>Cho phép</b>','Tải lại trang'];
  return `<ol class="nfSteps">${steps.map(s=>`<li><span>${s}</span></li>`).join('')}</ol>`;
}
/* gợi ý khi vẫn không thấy: máy/điện thoại có thể đang tắt thông báo của trình duyệt; máy đang dùng xếp đầu */
/* bảng đường dẫn theo từng loại thiết bị, máy đang dùng xếp đầu */
/* đường dẫn cài đặt: các bước nối bằng ›, bước cuối (bật/tắt) in đậm */
const crumb=parts=>parts.map((x,i)=>i===parts.length-1?`<b>${x}</b>`:x).join('<i>›</i>');
/* danh sách theo từng loại thiết bị, máy đang dùng xếp đầu và tô nhẹ */
function devTable(rows){
  const os=osName();rows=[...rows].sort((x,y)=>(y[0]===os)-(x[0]===os));
  return `<div class="nfDev">${rows.map(([k,name,parts])=>`<div class="nfDevRow${k===os?' cur':''}"><span class="nfDevName">${name}${k===os?'<em>máy này</em>':''}</span><span class="nfPath">${crumb(parts)}</span></div>`).join('')}</div>`;
}
/* khung thu gọn: tiêu đề một dòng, mở ra thì nội dung nằm trong khung viền; chỉ mở một khung một lúc */
const helpBox=(title,body)=>`<details class="nfMore" name="nfhelp"><summary>${title}</summary><div class="nfMoreBody">${body}</div></details>`;
function pushHelp(){
  const b=browserName(),bn=b==='Chrome'?'Google Chrome':b;
  return helpBox('Vẫn không được?',`<p class="nfHelpNote">Thiết bị có thể đang tắt thông báo của trình duyệt. Bật lại trong cài đặt của thiết bị:</p>
    ${devTable([['mac','Máy Mac',['Cài đặt hệ thống','Thông báo',bn,'Bật']],
      ['win','Máy Windows',['Cài đặt','Hệ thống','Thông báo',bn,'Bật']],
      ['android','Android',['Cài đặt','Ứng dụng',b,'Thông báo','Bật']],
      ['ios','iPhone, iPad',['Cài đặt','Thông báo','chọn app này','Bật']]])}`);
}
/* địa chỉ trang cài đặt thông báo của trình duyệt: web không mở thẳng được, người dùng dán vào thanh địa chỉ */
const siteSettingsUrl=()=>({Chrome:'chrome://settings/content/notifications',Edge:'edge://settings/content/notifications',Firefox:'about:preferences#privacy'})[browserName()]||'';
/* hướng dẫn tắt thông báo của trang web và ứng dụng khác, để thông báo của app không bị lẫn */
function noiseHelp(){
  const b=browserName(),url=siteSettingsUrl();
  const web=b==='Safari'?`<ol class="nfSteps"><li><span>Mở <b>Safari › Cài đặt › Trang web › Thông báo</b></span></li><li><span>Ở trang muốn tắt, chọn <b>Từ chối</b></span></li></ol>`
    :`<ol class="nfSteps"><li><div>Dán địa chỉ này vào thanh địa chỉ, bấm Enter<div class="nfCopy"><code>${url}</code><button type="button" class="nfLink" data-nfpush="copy">Sao chép</button></div></div></li>
      <li><span>${b==='Firefox'?'Kéo xuống <b>Quyền › Thông báo › Cài đặt…</b>, ở trang muốn tắt chọn <b>Chặn</b>':'Ở danh sách <b>Được phép gửi thông báo</b>, bấm <b>⋮</b> cạnh trang muốn tắt, chọn <b>Chặn</b>'}</span></li></ol>`;
  return helpBox('Quá nhiều thông báo từ trang khác?',`<section class="nfPart"><h4 class="nfSubh">Trang web khác trong ${b}</h4>${web}
      <p class="nfHelpNote">Mẹo: khi thông báo phiền hiện ra, bấm <b>⋯</b> ngay trên thông báo đó để tắt trang đó.</p></section>
    <section class="nfPart"><h4 class="nfSubh">Ứng dụng khác trên thiết bị</h4>
    ${devTable([['mac','Máy Mac',['Cài đặt hệ thống','Thông báo','chọn ứng dụng','Tắt']],
      ['win','Máy Windows',['Cài đặt','Hệ thống','Thông báo','Tắt ứng dụng đó']],
      ['android','Android',['Cài đặt','Ứng dụng','chọn ứng dụng','Thông báo','Tắt']],
      ['ios','iPhone, iPad',['Cài đặt','Thông báo','chọn ứng dụng','Tắt']]])}</section>`);
}

/* khung kênh Thông báo trên thiết bị: một câu, một việc cần làm, phần phụ thu gọn */
function pushCard(){
  const st=pushState(),b=browserName();
  const badge=st==='granted'?'<span class="nfBadge on">Đang bật</span>':st==='denied'?'<span class="nfBadge off">Đang chặn</span>':'<span class="nfBadge">Chưa bật</span>';
  const peek='<button type="button" class="nfLink" data-nfpush="preview">Xem mẫu</button>';
  const body=st==='granted'?`<p>Máy này đang nhận thông báo, kể cả khi đã đóng tab. Điện thoại cần bật riêng.</p>
      <div class="nfActs"><button type="button" class="btn" data-nfpush="test">Gửi thử</button></div><div class="nfHelps">${pushHelp()}${noiseHelp()}</div>`
    :st==='denied'?`<p>${b} đang chặn app này. Mở lại:</p>${unblockSteps()}
      <div class="nfActs"><button type="button" class="btn pri" data-nfpush="recheck">Tôi đã mở xong</button>${peek}</div><div class="nfHelps">${pushHelp()}${noiseHelp()}</div>`
    :st==='ios'?`<p>Trên iPhone, cần thêm app vào màn hình chính trước:</p>
      <ol class="nfSteps"><li><span>Mở trang này bằng <b>Safari</b></span></li><li><span>Bấm <b>Chia sẻ</b> → <b>Thêm vào MH chính</b></span></li><li><span>Mở app từ màn hình chính, vào lại đây</span></li></ol>
      <div class="nfActs">${peek}</div>`
    :st==='unsupported'?`<p>Trình duyệt này không hỗ trợ. Dùng Chrome, Edge, Firefox hoặc Safari bản mới.</p>`
    :`<p>Nhận tin ngay khi có việc cần bạn, kể cả khi đã đóng tab.</p>
      <div class="nfActs"><button type="button" class="btn pri" data-nfpush="ask">Bật thông báo</button>${peek}</div><div class="nfHelps">${pushHelp()}${noiseHelp()}</div>`;
  return `<section class="card nfChannel"><div class="nfHead"><span class="nfIcon">${IC.thongbao}</span><div><h2>Thông báo trên thiết bị</h2><p class="sub">Góc màn hình máy tính, màn hình khóa điện thoại</p></div>${badge}</div>${body}</section>`;
}

/* khung kênh Google Calendar (bản mẫu: kết nối giả, chưa ghi vào lịch thật) */
function calCard(){
  const c=myNotify().cal;
  const badge=c.on?'<span class="nfBadge on">Đã kết nối</span>':'<span class="nfBadge">Chưa kết nối</span>';
  const body=c.on?`<dl class="nfDl"><dt>Tài khoản</dt><dd>${esc(ME().name)} (Google)</dd><dt>Ghi vào lịch</dt><dd><b>Công việc</b>: lịch riêng, tắt hoặc đổi màu được trong Google Calendar, không lẫn vào lịch chính</dd>
      <dt>Nhắc trước</dt><dd><select class="nfSel" data-nf="remind" aria-label="Nhắc trước">${REMIND_OPTS.map(([v,l])=>`<option value="${v}" ${c.remind===v?'selected':''}>${l}</option>`).join('')}</select></dd></dl>
      <div class="nfActs"><button type="button" class="btn ghost btnDanger" data-nfcal="off">Ngắt kết nối</button></div>`
    :`<p>Việc có hạn chót, khung thời gian, buổi đã đăng kí được ghi thành sự kiện trong Google Calendar của bạn. App Calendar trên điện thoại sẽ nhắc đúng giờ.</p>
      <div class="nfActs"><button type="button" class="btn pri" data-nfcal="on">Kết nối Google Calendar</button></div>`;
  return `<section class="card nfChannel"><div class="nfHead"><span class="nfIcon isCal">${svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 14h3v3H8z"/>')}</span><div><h2>Google Calendar</h2><p class="sub">Nhắc theo giờ: hạn chót, khung thời gian</p></div>${badge}</div>
    ${body}<p class="nfNote">Bản mẫu: bấm kết nối chỉ để xem giao diện, chưa ghi vào lịch thật.</p></section>`;
}

/* bảng loại tin × kênh */
function typeTable(){
  const n=myNotify(),calOn=n.cal.on,pushOn=pushState()==='granted';
  const box=(k,ch,on,label)=>`<input type="checkbox" data-nf="type" data-nftype="${k}" data-nfch="${ch}" ${on?'checked':''} aria-label="${esc(label)}">`;
  return `<section class="card"><div class="ph"><div class="titleGroup"><h2>Nhận tin gì, qua kênh nào</h2></div></div>
    <p class="sub nfLead">Mọi tin vẫn luôn có trong app. Ở đây chỉ chọn tin nào được nhắc thêm ra ngoài. Chỉ tin có mốc giờ mới ghi lên Google Calendar được.</p>
    <div class="nfTableWrap"><table class="nfTable"><thead><tr><th scope="col">Loại tin</th><th scope="col">Google Calendar${calOn?'':'<small>chưa kết nối</small>'}</th><th scope="col">Thiết bị${pushOn?'':'<small>chưa bật</small>'}</th></tr></thead>
    <tbody>${NOTIFY_TYPES.map(([k,name,desc,timed])=>{const t=n.types[k]||{};
      return `<tr><th scope="row"><b>${name}</b><small>${desc}</small></th>
        <td>${timed?box(k,'cal',t.cal,name+' qua Google Calendar'):'<span class="nfNa" title="Tin này không có mốc giờ">—</span>'}</td>
        <td>${box(k,'push',t.push,name+' qua thông báo trên thiết bị')}</td></tr>`}).join('')}</tbody></table></div></section>`;
}

/* giờ yên lặng, gom tin */
function quietCard(){
  const n=myNotify(),q=n.quiet;
  return `<section class="card"><div class="ph"><div class="titleGroup"><h2>Không làm phiền</h2></div></div>
    <label class="nfRow"><input type="checkbox" data-nf="quiet" ${q.on?'checked':''}><span><b>Giờ yên lặng</b><small>Trong khoảng này không đẩy thông báo lên thiết bị, tin được gom lại gửi khi hết giờ. Tin quá hạn vẫn gửi.</small></span></label>
    <div class="nfTimes" ${q.on?'':'hidden'}><label>Từ <input type="time" data-nf="from" value="${q.from}"></label><label>đến <input type="time" data-nf="to" value="${q.to}"></label>
      <label class="nfInline"><input type="checkbox" data-nf="weekend" ${q.weekend?'checked':''}> Cả ngày thứ Bảy, Chủ nhật</label></div>
    <label class="nfRow"><input type="checkbox" data-nf="batch" ${n.batch?'checked':''}><span><b>Gom tin</b><small>Nhiều tin trong 10 phút thì gửi một thông báo, VD: "3 việc mới được giao cho bạn".</small></span></label></section>`;
}

function notifyPage(){
  return `${backLink('#cauhinh')}
  ${pageHead('Thông báo','Nhắc việc ra ngoài app qua hai kênh. Mỗi người tự chọn, chỉ áp dụng cho bạn.')}
  <div class="nfGrid">${pushCard()}${calCard()}</div>
  ${typeTable()}
  ${quietCard()}`;
}

/* thông báo mẫu ngay trong trang (khi trình duyệt không cho hiện thông báo thật): trông như thông báo của hệ điều hành */
function previewNotice(){
  document.querySelector('.nfPreview')?.remove();
  const el=document.createElement('div');el.className='nfPreview';el.setAttribute('role','status');
  el.innerHTML=`<span class="nfPreviewIcon">${IC.cuatoi}</span><div><b>Bạn được giao việc mới</b><p>Rà soát danh sách sinh viên dự thi · hạn 10/12 17:00</p><small>Quản lí công việc · bấm để mở việc</small></div>`;
  document.body.appendChild(el);requestAnimationFrame(()=>el.classList.add('show'));
  setTimeout(()=>{el.classList.remove('show');setTimeout(()=>el.remove(),300)},6000);
}
/* gửi thử một thông báo thật; trình duyệt không cho thì hiện thông báo mẫu trong trang */
function testPush(){
  try{const n=new Notification('Bạn được giao việc mới',{body:'Rà soát danh sách sinh viên dự thi · hạn 10/12 17:00',tag:'qlcv-test'});n.onclick=()=>{window.focus();n.close()};toast('Đã gửi thông báo thử. Không thấy? Xem mục "Vẫn không được?"')}
  catch(e){previewNotice();toast('Trình duyệt không cho hiện thông báo thật ở đây, đây là bản xem trước trong trang.')}
}

// đổi cấu hình: lưu ngay, không cần nút Lưu
document.addEventListener('change',e=>{
  const el=e.target.closest?.('[data-nf]');if(!el)return;
  const n=myNotify(),k=el.dataset.nf;
  if(k==='type'){const t=n.types[el.dataset.nftype]=n.types[el.dataset.nftype]||{};t[el.dataset.nfch]=el.checked}
  else if(k==='remind')n.cal.remind=el.value;
  else if(k==='quiet')n.quiet.on=el.checked;
  else if(k==='from'||k==='to'){if(el.value)n.quiet[k]=el.value}
  else if(k==='weekend')n.quiet.weekend=el.checked;
  else if(k==='batch')n.batch=el.checked;
  save();if(k==='quiet')render();
});
// bấm các nút của module này
onClick('nfpush',(d,el,e)=>{const a=d.nfpush;
  if(a==='ask'){try{Promise.resolve(Notification.requestPermission()).then(p=>{render();if(p==='granted')toast('Đã bật thông báo trên thiết bị này');else if(p==='denied')toast(`${browserName()} đã chặn. Làm theo các bước để mở lại.`,true)})}catch(err){toast('Trình duyệt không cho hỏi quyền ở đây. Mở app ở tab riêng để bật.',true)}return}
  if(a==='test'){testPush();return}
  if(a==='copy'){const u=siteSettingsUrl(),ok=()=>toast('Đã sao chép. Dán vào thanh địa chỉ rồi bấm Enter'),manual=()=>{const c=el.parentNode.querySelector('code');const r=document.createRange();r.selectNodeContents(c);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);toast('Đã bôi đen địa chỉ, bấm Ctrl+C (⌘C trên Mac) để sao chép')};
    try{navigator.clipboard.writeText(u).then(ok,manual)}catch(err){manual()}return}
  if(a==='preview'){previewNotice();return}
  if(a==='recheck'){render();toast(pushState()==='granted'?'Đã bật thông báo trên thiết bị này':'Vẫn đang chặn. Nhớ tải lại trang sau khi đổi cài đặt.',pushState()!=='granted');return}
});
onClick('nfcal',(d,el,e)=>{const n=myNotify();n.cal.on=d.nfcal==='on';save();toast(n.cal.on?'Đã kết nối Google Calendar (bản mẫu)':'Đã ngắt kết nối Google Calendar');return true});
