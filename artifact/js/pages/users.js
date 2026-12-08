/* Trang Quản lí tài khoản (Cấu hình, chỉ Admin), như trang Quản lí tài khoản của Cổng xử lí đơn:
   bảng họ tên, email, vai trò, SĐT, CCCD (che, nút Hiện CCCD); + Tạo tài khoản; nút Sửa cuối dòng mở hộp Sửa thông tin tài khoản. */

/* vai trò của ứng dụng: Admin (quản lí tài khoản) · Người dùng */
const ACCOUNT_ROLES=[['admin','Admin'],['user','Người dùng']];
const roleOfUser=u=>isAppAdmin(u)?'admin':'user';
/* SĐT, CCCD của tài khoản: giá trị đầu tiên của trường cố định trong hồ sơ Tôi; chưa có thì '' */
const accountPhone=u=>infoFieldOf(u,'phone')?.values?.[0]?.v||'';
const accountCccd=u=>infoFieldOf(u,'cccd')?.values?.[0]?.v||'';
/* CCCD che: chỉ hiện 4 số cuối */
const maskCccd=v=>v?'•'.repeat(Math.max(0,v.length-4))+v.slice(-4):'';

function usersPage(){
  if(!isAppAdmin())return `${backLink('#cauhinh')}${pageHead('Quản lí tài khoản','Chỉ Admin xem được trang này.')}`;
  const cccdOf=u=>ui.showCccd?accountCccd(u.id):maskCccd(accountCccd(u.id));
  const rows=listRows(USERS,u=>[u.name,userEmail(u.id),ACCOUNT_ROLES.find(r=>r[0]===roleOfUser(u.id))[1],accountPhone(u.id),...(ui.showCccd?[accountCccd(u.id)]:[])]);
  const dash='<span class="you">—</span>';
  const row=u=>`<tr><td class="nameCell"><span class="memberName">${hl(u.name)}${u.id===ui.me?'<small class="youTag">Bạn</small>':''}</span></td>
    <td><span class="acctEmail">${hl(userEmail(u.id))}</span></td>
    <td><span class="rolePill role_${roleOfUser(u.id)}">${hl(isAppAdmin(u.id)?'Admin':'Người dùng')}</span></td>
    <td class="numText">${accountPhone(u.id)?hl(accountPhone(u.id)):dash}</td>
    <td class="numText">${cccdOf(u)?hl(cccdOf(u)):dash}</td>
    <td class="goCell"><button type="button" class="btn sm" data-editacct="${u.id}" aria-label="Sửa tài khoản ${esc(u.name)}">Sửa</button></td></tr>`;
  const cccdBtn=`<button type="button" class="btn" data-showcccd aria-pressed="${!!ui.showCccd}">${ui.showCccd?'Ẩn CCCD':'Hiện CCCD'}</button>`;
  return `${backLink('#cauhinh')}
  ${listCard({title:'Quản lí tài khoản',refresh:'danh sách tài khoản',actions:'<button type="button" class="btn pri" data-newacct>+ Tạo tài khoản</button>',
    tools:tableTools('Tìm theo họ tên, email, vai trò, số điện thoại, CCCD','Tìm tài khoản',true,cccdBtn),
    body:dataTable({columns:[['Họ tên',['name']],['Email',['email']],['Vai trò',['role']],['Số điện thoại',['phone']],['CCCD',['cccd']]],actions:'Sửa tài khoản',rows,render:row,
      empty:USERS.length?'Không có tài khoản nào khớp điều kiện tìm kiếm và bộ lọc.':'Chưa có tài khoản nào.'})})}`;
}

/**
 * Hộp Tạo tài khoản mới / Sửa thông tin tài khoản (như Cổng): họ tên, email, vai trò bắt buộc; CCCD, SĐT không bắt buộc.
 * Sửa: email không đổi được; vai trò của chính mình bị khóa; Admin cuối cùng không bỏ được.
 * @param u  tài khoản đang sửa; null là tạo mới
 */
function openAccountForm(u){
  const role=u?roleOfUser(u.id):'user',roleLock=u?(u.id===ui.me?'Không đổi được vai trò của chính mình.':removeAdminBlock(u.id)?removeAdminBlock(u.id)+'.':''):'';
  openModal(u?'Sửa thông tin tài khoản':'Tạo tài khoản mới',`<form class="f" id="acctf" novalidate>
   ${formField('Họ và tên',`<input name="name" data-field="name" autocomplete="off" value="${esc(u?.name||'')}">`,{req:true,name:'name',hint:'Ghi đầy đủ, có dấu, đúng như trên CCCD'})}
   ${formField('Email',`<input name="email" type="email" data-field="email" autocomplete="off" value="${esc(u?userEmail(u.id):'')}" ${u?'disabled':''}>`,{req:true,name:'email',hint:u?'Lấy từ tài khoản Google, không sửa được':'Dùng để đăng nhập, không đổi được sau khi tạo'})}
   ${formField('Số CCCD',`<input name="cccd" data-field="cccd" inputmode="numeric" autocomplete="off" value="${esc(u?accountCccd(u.id):'')}">`,{name:'cccd'})}
   ${formField('Số điện thoại',`<input name="phone" data-field="phone" inputmode="tel" autocomplete="off" value="${esc(u?accountPhone(u.id):'')}">`,{name:'phone'})}
   ${formField('Vai trò',`<div class="choiceList" role="radiogroup" aria-label="Vai trò"${roleLock?` title="${esc(roleLock)}"`:''}>${ACCOUNT_ROLES.map(([k,l])=>`<label class="choice"><input type="radio" name="role" value="${k}" ${k===role?'checked':''} ${roleLock?'disabled':''}>${l}</label>`).join('')}</div>`,{req:true,tag:'div',name:'role',hint:roleLock||'Admin quản lí tài khoản. Việc trong nhóm do nhóm tự đặt vai trò.'})}
   ${formButtons(u?'Lưu':'Tạo tài khoản')}</form>`);
  const form=$('acctf');
  form.onsubmit=e=>{e.preventDefault();const f=new FormData(form);
    const name=f.get('name').trim().replace(/\s+/g,' '),email=u?userEmail(u.id):(f.get('email')||'').trim().toLowerCase();
    const cccd=(f.get('cccd')||'').replace(/\s/g,''),phone=(f.get('phone')||'').replace(/[\s.]/g,''),newRole=roleLock?role:f.get('role');
    const errors={};
    if(!name)errors.name='Nhập họ và tên.';
    if(!u){if(!email)errors.email='Nhập email.';else if(!EMAIL_RE.test(email))errors.email='Email chưa đúng.';else if(USERS.some(x=>userEmail(x.id)===email))errors.email='Email này đã có tài khoản.'}
    if(cccd&&!/^\d{12}$/.test(cccd))errors.cccd='Số CCCD gồm 12 chữ số.';
    if(phone&&checkInfo('phone',phone))errors.phone=checkInfo('phone',phone);
    if(!showFormErrors(form,errors))return;
    closeModal();
    const id=u?.id||'u'+(db.next++);
    change(()=>{
      // tài khoản: tạo mới thì thêm vào danh sách người dùng (kèm nhóm cá nhân); giữ email cũ khi đổi họ tên; lưu vào db.accounts (nạp lại khi mở app)
      let acct=user(id);if(!acct){acct={id,name,email};USERS.push(acct);addPersonalTeams(db)}
      acct.email=acct.email||email;acct.name=name;(db.accounts||(db.accounts={}))[id]={name,email:acct.email};
      // SĐT, CCCD: giá trị đầu tiên của trường cố định ở hồ sơ Tôi
      const setFirst=(fieldId,v,note)=>{const fld=infoFieldOf(id,fieldId);if(!fld)return;if(v){if(fld.values[0])fld.values[0].v=v;else fld.values.push({id:`v-${id}-${fieldId}${Date.now().toString(36)}`,v,note})}else if(fld.values[0]&&!valueUses(id,fld.values[0].id).length)fld.values.shift()};
      setFirst('phone',phone,'Cá nhân');setFirst('cccd',cccd,'');
      // vai trò
      if(newRole==='admin'&&!isAppAdmin(id))db.admins.push(id);
      if(newRole==='user'&&isAppAdmin(id)&&!removeAdminBlock(id))db.admins=db.admins.filter(x=>x!==id);
    },u?'Đã lưu thông tin tài khoản '+name:'Đã tạo tài khoản '+name,'acct'+id,{onUndo:render});
  };
}

// bấm các nút của module này
onClick('newacct',(d,el,e)=>{if(isAppAdmin())openAccountForm(null);return false});
onClick('editacct',(d,el,e)=>{const u=user(d.editacct);if(u&&isAppAdmin())openAccountForm(u);return false});
onClick('showcccd',(d,el,e)=>{ui.showCccd=!ui.showCccd;return true});
