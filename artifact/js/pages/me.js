/* Trang Tôi: tài khoản (email, họ tên, SĐT, CCCD), thông tin thêm (các trường, mỗi trường nhiều giá trị, giá trị nào đang dùng ở nhóm nào), thông tin đã cung cấp cho các nhóm */

/**
 * Một trường của hồ sơ, cùng kiểu dòng với khung Thông tin thành viên phải cung cấp của nhóm:
 * ô kiểu, tên, các giá trị (★ giá trị chính, nhãn, nhóm đang dùng), nút thêm giá trị / sửa / xóa.
 * @param f  trường · @returns  HTML <li>
 */
function infoFieldBlock(f){
  const many=f.values.length>1;

  // một giá trị: ★ (khi có từ 2 giá trị), giá trị + nhãn, nhóm đang dùng, nút sửa / xóa
  const valueRow=(v,i)=>{const uses=valueUses(ui.me,v.id),star=i===0?'Giá trị chính':'Đặt làm giá trị chính';
    return `<li class="profVal">
     ${many?`<button type="button" class="infoStar${i===0?' on':''}" data-infomain="${f.id}|${v.id}" aria-label="${star}" title="${star}">★</button>`:''}
     <div class="profValMain"><span class="infoV">${esc(showInfo(f.kind,v.v))}</span>${v.note?`<span class="chip">${esc(v.note)}</span>`:''}</div>
     <div class="profUses">${uses.length?uses.map(x=>`<a class="useChip" href="#nhom/${x.team.id}/thietlap" title="Nhóm ${esc(x.team.name)} · trường “${esc(x.tf.label)}”">${icon('team',12,2.2)}${esc(x.team.name)}</a>`).join(''):'<span class="useNone">Chưa nhóm nào dùng</span>'}</div>
     <span class="reqActs"><button type="button" class="x" data-infovaledit="${f.id}|${v.id}" aria-label="Sửa giá trị" title="Sửa">${icon('edit',15)}</button><button type="button" class="x isDanger" data-infovalrm="${f.id}|${v.id}" aria-label="Xóa giá trị" title="Xóa">${icon('trash',15)}</button></span></li>`};

  // đầu trường: ô kiểu, tên, kiểu · số giá trị, nút
  const acts=`<button type="button" class="btn sm" data-infoaddval="${f.id}">+ Giá trị</button>${f.fixed?'':`<button type="button" class="x" data-infofieldedit="${f.id}" aria-label="Sửa trường ${esc(f.label)}" title="Sửa trường">${icon('edit',16)}</button><button type="button" class="x isDanger" data-infofieldrm="${f.id}" aria-label="Xóa trường ${esc(f.label)}" title="Xóa trường">${icon('trash',16)}</button>`}`;
  return `<li class="profItem">
   <div class="reqItem">${kindTile(f.kind)}<div class="reqMain"><strong>${esc(f.label)}</strong><div class="reqSub"><span>${kindLabel(f.kind)}</span><span>${f.values.length?f.values.length+' giá trị':'Chưa có giá trị'}</span></div></div>
    <div class="reqSide"><span class="reqActs">${acts}</span></div></div>
   ${f.values.length?`<ul class="profVals">${f.values.map(valueRow).join('')}</ul>`:''}</li>`;
}
/**
 * Trang Tôi: khung Hồ sơ (Họ tên, Email từ tài khoản; các trường) và khung bên phải (tài khoản, các nhóm đã cung cấp đủ chưa).
 * @returns  HTML trang
 */
function mePage(){
  const P=profileOf(),teams=realTeams(),U=ME();
  const fields=[...P.fields.filter(f=>f.fixed),...P.fields.filter(f=>!f.fixed)];
  const valueCount=fields.reduce((n,f)=>n+f.values.length,0);

  // khung Hồ sơ: hai mục từ tài khoản, rồi các trường
  const lockBadge=`<span class="reqBadge lockBadge">${icon('lock',13)}Tài khoản</span>`;
  const accountRow=(kind,label,value)=>`<li class="profItem locked"><div class="reqItem">${kindTile(kind)}<div class="reqMain"><strong>${label}</strong><div class="reqSub"><span class="profFixed">${value}</span></div></div><div class="reqSide">${lockBadge}</div></div></li>`;
  const main=listCard({title:'Hồ sơ',refresh:'hồ sơ',actions:'<button class="btn pri" data-infoaddfield>+ Thêm trường</button>',
    body:`<p class="infoCardNote">${fields.length} trường · ${valueCount} giá trị. Mỗi trường có thể có nhiều giá trị; nhóm chỉ thấy giá trị được chọn gửi.</p>
     <ul class="reqList profList">${accountRow('text','Họ tên',esc(U.name))}${accountRow('email','Email',esc(userEmail(ui.me)))}${fields.map(infoFieldBlock).join('')}</ul>`});

  // khung bên phải: tài khoản; mỗi nhóm một thẻ: tên nhóm; đủ / thiếu trường bắt buộc (thiếu thì kể tên); số trường không bắt buộc chưa điền
  const teamRow=T=>{const all=teamInfoFields(T.id),req=all.filter(tf=>tf.req),miss=missingInfo(T.id),optLeft=all.filter(tf=>!tf.req&&!memberInfo(T.id,ui.me,tf)).length;
    const state=!all.length?'<span>Nhóm không yêu cầu thông tin</span>'
      :miss.length?`<span class="profState isMissing">Thiếu ${miss.map(tf=>esc(tf.label)).join(', ')}</span>`
      :`<span class="profState">${req.length?`Đủ ${req.length} trường bắt buộc`:'Không có trường bắt buộc'}</span>`;
    return `<li class="profTeam"><div class="profTeamHead"><a href="#nhom/${T.id}/thanhvien">${esc(T.name)}</a>${all.length?`<button type="button" class="linkbtn" data-teaminfo="${T.id}">${miss.length?'Điền ngay':'Xem / đổi'}</button>`:''}</div>
     <div class="profTeamFoot">${state}</div>
     ${optLeft?`<span class="profOpt">Chưa điền ${optLeft} trường không bắt buộc</span>`:''}</li>`};
  const card=`<div class="profCard"><span class="avatar profAvatar">${initials(U.name)}</span><div><strong>${esc(U.name)}</strong><span>${esc(userEmail(ui.me))}</span></div></div>`;
  const side=`${psec('meAccount','Tài khoản',card+meta([['Số trường',String(fields.length)],['Số giá trị',String(valueCount)],['Số nhóm',String(teams.length)]]))}
   ${psec('meTeams','Cung cấp cho nhóm',teams.length?`<ul class="profTeams">${teams.map(teamRow).join('')}</ul>`:'<p class="infoEmpty">Bạn chưa ở nhóm nào.</p>',{count:teams.length})}
   ${meDriveSection()}`;

  return `${pageHead('Tôi','Hồ sơ của bạn. Nhóm lấy thông tin thành viên từ đây.',panelToggle('me','Tóm tắt'))}
  ${detailLayout('me','Tóm tắt',main,side)}`;
}
/* xóa giá trị / trường (có hoàn tác); nhóm đang dùng thì báo trường nào sẽ thiếu */
function removeInfoValues(f,values,what){
  const uses=values.flatMap(v=>valueUses(ui.me,v.id)),ids=values.map(v=>v.id);
  const lost=uses.length?` ${uses.map(x=>`${x.team.name} thiếu “${x.tf.label}”`).join(', ')}.`:'';
  change(()=>{if(what==='trường')profileOf().fields=profileOf().fields.filter(x=>x!==f);else f.values=f.values.filter(v=>!ids.includes(v.id));unlinkValues(ui.me,ids)},`Đã xóa ${what}.${lost}`,'info'+f.id);
}
const valueRef=s=>{const [fid,vid]=s.split('|'),f=infoFieldOf(ui.me,fid);return{f,v:f?.values.find(x=>x.id===vid)}};

// bấm các nút của module này
onClick('infoaddfield',(d,el,e)=>{openInfoFieldForm();return false});
onClick('infofieldedit',(d,el,e)=>{openInfoFieldForm(d.infofieldedit);return false});
onClick('infofieldrm',(d,el,e)=>{const f=infoFieldOf(ui.me,d.infofieldrm);if(f&&!f.fixed)removeInfoValues(f,f.values,'trường');return false});
onClick('infoaddval',(d,el,e)=>{openInfoValueForm(d.infoaddval);return false});
onClick('infovaledit',(d,el,e)=>{const {f,v}=valueRef(d.infovaledit);if(v)openInfoValueForm(f.id,v.id);return false});
onClick('infovalrm',(d,el,e)=>{const {f,v}=valueRef(d.infovalrm);if(v)removeInfoValues(f,[v],'giá trị');return false});
onClick('infomain',(d,el,e)=>{const {f,v}=valueRef(d.infomain);if(!v)return false;f.values=[v,...f.values.filter(x=>x!==v)];save();return true});
