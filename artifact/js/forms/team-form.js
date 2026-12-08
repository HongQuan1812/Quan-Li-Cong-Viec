/* Form Tạo / sửa nhóm: tên, công khai / riêng tư, duyệt vào, ra nhóm */

/* một lựa chọn kiểu nút radio / ô tích, có dòng mô tả bên dưới */
const choiceOpt=(type,name,value,label,desc,checked)=>`<label class="choice choiceDesc"><input type="${type}" name="${name}" value="${value}" ${checked?'checked':''}><span><b>${label}</b><small>${desc}</small></span></label>`;
/**
 * Form Tạo nhóm / Sửa nhóm. Người tạo nhóm là Trưởng nhóm (đủ mọi quyền).
 * Hiển thị: Riêng tư (chỉ vào khi được mời) / Công khai (ai cũng thấy, vào hoặc xin vào được).
 * Duyệt vào, ra nhóm: chọn nhiều Lúc vào / Lúc ra; không chọn là vào, ra tự do.
 * Tên + mã # (3–10 chữ cái, có dấu được, hoặc số; gợi ý sẵn 4 số) không trùng nhóm khác; đổi được cả hai.
 * @param T  nhóm đang sửa; null là tạo nhóm mới (tạo xong thì chuyển sang nhóm đó)
 */
function openTeamForm(T){
  openModal(T?'Sửa nhóm':'Tạo nhóm mới',`
  <form class="f" id="teamf" novalidate>${T?'':'<p class="demo">Nhóm mới có sẵn hai vai trò Trưởng nhóm (bạn, đủ mọi quyền) và Thành viên.</p>'}<div class="teamNameRow">${formField('Tên nhóm',`<input name="name" data-field="name" autocomplete="off" placeholder="VD: Cộng tác viên tuyển sinh" value="${esc(T?.name||'')}">`,{req:true,name:'name'})}${formField('Mã',`<span class="tagInput"><input name="tag" data-field="tag" autocomplete="off" maxlength="10" value="${esc(T?.tag||newTeamTag())}"></span>`,{req:true,name:'tag',hint:'3–10 chữ cái hoặc số, có dấu được.'})}</div>
  ${formField('Hiển thị',`<div class="choiceList" role="radiogroup" aria-label="Hiển thị">${choiceOpt('radio','visibility','private','Riêng tư','Chỉ vào được khi có lời mời.',!T||!isPublicTeam(T))}${choiceOpt('radio','visibility','public','Công khai','Ai cũng thấy nhóm và vào được.',T&&isPublicTeam(T))}</div>`,{tag:'div'})}
  ${formField('Duyệt vào, ra nhóm',`<div class="choiceList" role="group" aria-label="Duyệt vào, ra nhóm">${choiceOpt('checkbox','approveIn','1','Lúc vào','Tham gia, nhận lời mời phải chờ duyệt.',T?.approveIn)}${choiceOpt('checkbox','approveOut','1','Lúc ra','Rời nhóm phải chờ duyệt.',T?.approveOut)}</div>`,{tag:'div',hint:'Không chọn: vào, ra tự do.'})}
  ${formButtons(T?'Lưu':'Tạo nhóm')}</form>`);
  const form=$('teamf');
  form.onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),name=f.get('name').trim(),tag=f.get('tag').trim();
    const settings={visibility:f.get('visibility'),approveIn:!!f.get('approveIn'),approveOut:!!f.get('approveOut')};
    const errors={};if(!name)errors.name='Nhập tên nhóm.';
    if(!tag)errors.tag='Nhập mã.';else if(!TEAM_TAG_RE.test(tag))errors.tag='Chỉ chữ cái hoặc số, 3–10 kí tự.';else if(name&&teamTagTaken(name,tag,T?.id))errors.tag=`Đã có nhóm ${name}#${tag}.`;
    if(!showFormErrors(e.target,errors))return;
    if(T){change(()=>Object.assign(T,{name,tag},settings),'Đã sửa nhóm','team'+T.id);closeModal();return}
    const team={id:'t'+(db.next++),tag,name,by:ui.me,createdAt:now(),roles:defaultRoles(),members:[{user:ui.me,role:'r1'}],requests:[],...settings};
    change(()=>{db.teams.push(team);location.hash='#nhom/'+team.id},'Đã tạo nhóm '+name+'#'+team.tag);closeModal()};
}

// bấm các nút của module này
onClick('newteam',(d,el,e)=>{openTeamForm(null);return;});
onClick('renameteam',(d,el,e)=>{if(canManageTeam())openTeamForm(teamOf(ui.team));return;});
