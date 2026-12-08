/* Form Thêm / sửa tổ hợp nguồn */

/**
 * Form Thêm / Sửa tổ hợp: tên, mô tả, chọn các nguồn (một nguồn nằm được trong nhiều tổ hợp).
 * @param g        tổ hợp đang sửa; null là thêm mới
 * @param onSaved  gọi với tổ hợp vừa thêm (dùng ở form việc: chọn sẵn tổ hợp); bỏ trống thì mở trang tổ hợp vừa thêm (khi đã thêm xong)
 */
function openGroupForm(g,onSaved){
  // Thuộc nhóm · Chia sẻ cho (chỉ khi thêm mới), như form Thêm nguồn: Tổ hợp của tôi chọn sẵn Cá nhân, Kho nguồn chọn sẵn nhóm đang xem; thêm từ form việc thì khóa theo nhóm của việc
  const owners=sourceTeams().filter(T=>canEditSources(T.id)).sort((a,b)=>!!b.personal-!!a.personal);
  const lockTeam=!!onSaved&&!g&&ui.scope!=='all',want=ui.scope==='all'?personalId():ui.team;
  const share={owners:lockTeam?[teamOf(ui.team)].filter(Boolean):owners,value:lockTeam||owners.some(T=>T.id===want)?want:owners[0]?.id,locked:lockTeam,shared:[],
    targets:shareableTeams,canShare:owner=>has('shareSources',owner),
    ownerHint:lockTeam?'Tổ hợp tạo từ form việc thuộc nhóm của việc.':'Cá nhân: chỉ bạn và các nhóm được chia sẻ thấy. Đổi nhóm thì danh sách nguồn đổi theo.',shareHint:'Nhóm được chia sẻ xem và trích việc được, không sửa, không xóa được.'};
  openModal(g?'Sửa tổ hợp':'Thêm tổ hợp',`
  <form class="f" id="gf" novalidate>${fieldGroup('Thông tin tổ hợp',`${formField('Tên tổ hợp',`<input name="title" data-field="title" autocomplete="off" placeholder="VD: Giao ban phòng tuần 49" value="${esc(g?.title||'')}">`,{req:true,name:'title'})}
  ${g?'':ownerShareFields(share)}
  ${formField('Mô tả',richEditor('desc',g?.desc||'','Mô tả','Tổ hợp gom những nguồn nào, để làm gì…').replace('class="rtBox"','class="rtBox" data-field="desc"'),{name:'desc',tag:'div'})}`)}
  ${fieldGroup('Nguồn',srcPicker(g?.srcs||[]),{solo:true})}
  ${fieldGroup('Tệp riêng của tổ hợp',formField('Tệp riêng của tổ hợp',modeSwitch({name:'filefrom',label:'Lấy tệp từ',options:[['device','Từ máy'],['drive','Google Drive']],value:'device'})+filePick('Chọn tệp riêng cho tổ hợp').replace('class="dropZone"','class="dropZone" data-filefrombox="device"').replace('<ul class="fileList"',drivePane()+'<ul class="fileList"'),{tag:'div',name:'files',hint:'VD: ảnh chụp tin nhắn chỉ đạo, tài liệu nhận thêm. Tệp chỉ thuộc tổ hợp này, không vào Kho nguồn; xóa tổ hợp là xóa luôn các tệp này.'}),{solo:true})}
  ${formButtons('Lưu tổ hợp')}</form>`);
  bindSrcPicker($('gf'));
  // thêm mới: danh sách nguồn theo nhóm sở hữu (Cá nhân: mọi nguồn của Nguồn của tôi); đổi nhóm thì vẽ lại, giữ các nguồn đang tích còn trong danh sách
  if(!g){const list=$('gf').querySelector('.srcPick .choiceList'),empty=list.querySelector('.srcEmpty');
    const fill=owner=>{const checked=new Set([...list.querySelectorAll('[name=srcs]:checked')].map(x=>x.value)),items=isPersonal(owner)?mySources():teamSources(owner);
      list.querySelectorAll('.choice').forEach(c=>c.remove());
      empty.insertAdjacentHTML('beforebegin',[...items].sort((x,y)=>checked.has(y.id)-checked.has(x.id)||String(y.date).localeCompare(String(x.date))).map(x=>srcChoice(x,checked.has(x.id))).join(''));
      empty.hidden=items.length>0};
    fill(share.value);bindOwnerShare($('gf'),share);$('gf').querySelector('[data-ownersel]')?.addEventListener('change',e=>fill(e.target.value))}
  const grpFiles=bindFilePick($('gf'),g?.files||[]);
  // tệp riêng lấy từ máy hoặc Google Drive (như tệp gốc của nguồn); chọn trên Drive thì thêm vào danh sách
  bindDrivePick($('gf'));bindModeSwitch($('gf'),'filefrom');
  $('gf').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const title=f.get('title').trim();
    if(!showFormErrors(e.target,title?{}:{title:'Nhập tên tổ hợp.'}))return;
    const desc=f.get('desc')||'';const groupInput={title,desc:richPlain(desc)?richHtml(desc):'',srcs:f.getAll('srcs'),files:[...grpFiles]};
    if(g){change(()=>Object.assign(g,groupInput),'Đã lưu tổ hợp','g'+g.id);closeModal();return}
    const {team,shared}=readOwnerShare(e.target,share);if(!lockTeam&&!canEditSources(team))return;
    const group={id:'g'+(db.next++),team,shared,by:ui.me,createdAt:now(),...groupInput};
    // mở trang tổ hợp khi tổ hợp đã thêm xong (hết giờ chờ hoàn tác), như tạo nhóm
    change(()=>{db.groups.push(group);if(!onSaved)location.hash='#tohop/'+encodeURIComponent(group.id)},'Đã thêm tổ hợp');closeModal();
    if(onSaved)onSaved(group)};
}
