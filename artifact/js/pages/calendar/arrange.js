/* Hộp Chốt người: chọn người cho các việc đã hết hạn đăng kí */

/* hộp Chốt người: thuật toán tích sẵn người đề xuất, người duyệt tích lại (tối đa đủ số người cần) rồi bấm Duyệt và giao; việc không tích ai thì để lại, chưa giao */
function openArrange(){
  const plan=planShifts();
  const person=(p,x,on)=>`<li><label class="arrPick"><input type="checkbox" data-arrtask="${p.t.id}" value="${x.user}" data-suggest="${on}" ${on?'checked':''}><span class="arrName">${esc(nm(x.user))}</span><small>${x.why}</small>${on?'<span class="arrTag">Đề xuất</span>':''}</label></li>`;
  const row=p=>`<li class="arrRow" data-arrrow="${p.t.id}" data-need="${p.t.need||1}"><div class="arrHead"><b>${esc(p.t.title)}</b><span>${calWhen(p.t)}</span><span class="arrCount"></span></div>
    ${p.picked.length?`<ul class="arrPeople">${p.picked.map(x=>person(p,x,true)).join('')}${p.left.map(x=>person(p,x,false)).join('')}</ul>`:'<p class="need">Không có ai đăng kí: việc này chưa giao được.</p>'}</li>`;
  openModal('Chốt người cho các việc',`<div class="f"><p class="arrNote"><b>Chỉ gồm các việc đã hết hạn đăng kí.</b><br><span>Đã tích sẵn người đề xuất: ai ít buổi trong tháng hơn, rồi ai đăng kí sớm hơn. Bấm để đổi người.</span></p>
   <ol class="arrList">${plan.map(row).join('')}</ol>
   <div class="formButtons"><button class="btn ghost" type="button" id="arrReset">Về đề xuất</button><span class="grow"></span><button class="btn ghost" type="button" data-mclose>Hủy</button><button class="btn ok" type="button" id="arrOk">Duyệt và giao</button></div></div>`);
  const modal=$('arrOk').closest('.modal'),boxes=[...modal.querySelectorAll('[data-arrtask]')];
  const chosen=id=>boxes.filter(b=>b.dataset.arrtask===String(id)&&b.checked).map(b=>b.value);

  // cập nhật số người đã tích mỗi việc, khóa ô khi đủ người, số việc trên nút Duyệt
  const refresh=()=>{
    modal.querySelectorAll('[data-arrrow]').forEach(r=>{const id=r.dataset.arrrow,need=+r.dataset.need,n=chosen(id).length,c=r.querySelector('.arrCount');
      c.textContent=n?`${n}/${need} người`:`0/${need} người · để lại, chưa giao`;c.className='arrCount '+(n<need?'need':'muted');
      r.querySelectorAll('[data-arrtask]').forEach(b=>{b.disabled=!b.checked&&n>=need;b.closest('.arrPick').classList.toggle('isOff',b.disabled)})});
    const ready=plan.filter(p=>chosen(p.t.id).length).length;
    $('arrOk').textContent=`Duyệt và giao ${ready} việc`;$('arrOk').disabled=!ready;
  };
  boxes.forEach(b=>b.onchange=refresh);
  $('arrReset').onclick=()=>{boxes.forEach(b=>b.checked=b.dataset.suggest==='true');refresh()};
  refresh();

  // giao các việc có người được tích; lí do: đề xuất kèm số buổi, hoặc người duyệt tự chọn
  $('arrOk').onclick=()=>{const time=now(),pick=Object.fromEntries(plan.map(p=>[p.t.id,chosen(p.t.id)])),ready=plan.filter(p=>pick[p.t.id].length);
    const whyOf=(p,u)=>{const x=[...p.picked,...p.left].find(y=>y.user===u);return p.picked.some(y=>y.user===u)?x.why:`${nm(ui.me)} chọn · ${x.why}`};
    change(()=>ready.forEach(p=>{const t=db.tasks.find(x=>x.id===p.t.id);if(!t||!isSignup(t))return;const doers=pick[p.t.id];
      Object.assign(t,{doers,acc:Object.fromEntries(doers.map(u=>[u,time])),fin:{},folOk:t.fol===ui.me?time:false,approvedBy:ui.me,approvedAt:time,assignedAt:time,arranged:Object.fromEntries(doers.map(u=>[u,whyOf(p,u)]))});
      t.status=allAcc(t)?'doing':'assigned'}),`Đã xếp lịch và giao ${ready.length} việc`,'arrange',{flashTasks:ready.map(p=>p.t.id)});closeModal()};
}

// bấm các nút của module này
onClick('arrange',(d,el,e)=>{if(canApprove())openArrange();return;});
