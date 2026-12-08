/* Đăng kí trên giao diện: dòng đăng kí trên lịch, mục Đăng kí ở trang việc */

/* dòng đăng kí của ca: số người / cần, nút Đăng kí; đã đăng kí thì ghi rõ và có nút Hủy đăng kí riêng (không dùng chung một nút bấm lại là hủy) */
const regLine=t=>{const regs=regsOf(t);return `<span class="calRegLine"><span class="${regs.length<(t.need||1)?'need':''}">${regs.length}/${t.need||1} đăng kí</span>${canRegister(t)?(isRegistered(t)?`<span class="calRegMine">✓ Bạn đã đăng kí</span><button type="button" class="calRegBtn isCancel" data-unreg="${t.id}">Hủy đăng kí</button>`:`<button type="button" class="calRegBtn" data-reg="${t.id}">Đăng kí</button>`):'<small>Hết hạn đăng kí</small>'}</span>`};
/* các nút Đã đọc, Đăng kí / Hủy đăng kí của ca; cls: lớp của nút (đầu trang hoặc trong mục) */
function regButtons(t,cls,pri=''){
  if(!canRegister(t))return '';
  const read=hasRead(t)?'':`<button type="button" class="${cls}" data-markread="${t.id}">Đã đọc</button>`;
  return read+`<button type="button" class="${cls} ${isRegistered(t)?'':pri}" data-${isRegistered(t)?'unreg':'reg'}="${t.id}">${isRegistered(t)?'Hủy đăng kí':'Đăng kí'}</button>`;
}
/* tên người kèm ảnh chữ viết tắt */
const regPerson=u=>`<span class="regName"><span class="avatar sm">${initials(nm(u))}</span>${esc(nm(u))}</span>`;
/* một dòng người đăng kí: số thứ tự, tên, giờ đăng kí, nhãn */
const regRow=(u,i,at,tag='')=>`<li><span class="regNo">${i+1}</span>${regPerson(u)}<small>${fmt(at)}</small>${tag}</li>`;
/* một ô người đã đọc / chưa đọc: tên, dưới là giờ bấm Đã đọc (nếu có) */
const regChip=(u,at)=>`<li class="regChip${at?'':' isUnread'}"><span class="avatar sm">${initials(nm(u))}</span><span class="regChipText">${esc(nm(u))}${at?`<small>${fmt(at)}</small>`:''}</span></li>`;
/**
 * Mục Đăng kí ở trang chi tiết ca: ai đăng kí, lúc nào, ai được xếp.
 * Người xem được thành viên nhóm thấy thêm ai đã đọc mà không đăng kí, ai chưa đọc.
 * @param t  việc mở cho tự đăng kí
 * @returns  HTML mục, hoặc rỗng khi việc không mở đăng kí
 */
function regSection(t){
  // chỉ việc mở cho tự đăng kí mới có danh sách đăng kí (việc tách từng buổi kiểu giao cho người cũng có đầu việc nhưng không có regs)
  if(!t.regs)return '';

  // người đã đăng kí, kèm nhãn Được xếp / Không được xếp sau khi chốt
  const regs=regsOf(t);
  const tag=u=>(t.doers||[]).includes(u)?`<span class="chip s-ontime" title="${esc(t.arranged?.[u]||'')}">Được xếp</span>`:!isSignup(t)?'<span class="chip">Không được xếp</span>':'';
  const regList=regs.length?`<ol class="regList">${regs.map((r,i)=>regRow(r.user,i,r.at,tag(r.user))).join('')}</ol>`:'';

  // không xem được thành viên nhóm: chỉ danh sách đăng kí
  let body=regList||emptyNote('Chưa có ai đăng kí.');

  // xem được thành viên nhóm: ba nhóm Đã đăng kí, Đã đọc, Chưa đọc; số người cạnh tên nhóm, nhóm trống chỉ còn số 0
  if(canViewMembers(t.team)){
    const reads=readOnly(t),unread=unreadOf(t),open=isSignup(t)&&canRegisterUntil(t);
    const group=(label,list)=>`<p class="pgroup">${label} <span class="psecCount">${list.length}</span></p>`;
    const chips=(label,list)=>group(label,list)+(list.length?`<ul class="regChips">${list.join('')}</ul>`:'');
    body=group('Đã đăng kí',regs)+regList
      +chips(open?'Đã đọc':'Đã đọc, không đăng kí',reads.map(r=>regChip(r.user,r.at)))
      +chips('Chưa đọc',unread.map(u=>regChip(u,'')));
  }

  return detailSection({title:'Đăng kí',note:`<span class="regCount">${regs.length} người đăng kí · cần ${t.need||1}${isSignup(t)?` · hạn đăng kí ${fmt(t.closeAt)}${msLeft(t.closeAt)<0?' (đã hết hạn)':''}`:''}</span>`,actions:regButtons(t,'psecAction'),body});
}

// bấm các nút của module này
onClick('reg',(d,el,e)=>{toggleRegister(+d.reg,true);return false});
onClick('unreg',(d,el,e)=>{toggleRegister(+d.unreg,false);return false});
onClick('markread',(d,el,e)=>{markRead(+d.markread);return false});
