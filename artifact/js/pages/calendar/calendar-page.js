/* Trang Lịch: kiểu xem Năm / Tháng / Tuần, việc trong khoảng đang xem, tìm và lọc */

/* Lịch của tôi (gom mọi nhóm) hay Lịch của nhóm đang chọn */
const isMyCalendar=()=>ui.view==='lichtoi';
/* việc lên lịch: Lịch của tôi thì việc của tôi (như Việc của tôi) và việc mình đăng kí được; Lịch của nhóm thì việc của nhóm mình xem được */
const calSource=()=>isMyCalendar()?db.tasks.filter(t=>isMine(t)||canRegister(t)):teamTasks().filter(canSee);
/* thêm việc được trên lịch không: Lịch của tôi thêm việc cá nhân; Lịch của nhóm cần quyền tạo / duyệt việc */
const calCanAdd=()=>isMyCalendar()||canCreate()||canApprove();
/* các lần diễn ra (việc lặp tách thành từng lần) của việc có khung thời gian, diễn ra (một phần) trong khoảng ngày [from, to) */
const calTasks=(from,to)=>calSource().filter(t=>t.start&&calMatch(t)).flatMap(occurrences).filter(t=>t.start<iso(to)&&endOf(t)>=iso(from)).sort((a,b)=>a.start.localeCompare(b.start));
/* việc có thỏa ô tìm kiếm và bộ lọc của Lịch không (tìm theo tên, nội dung, người theo dõi, người thực hiện, người đăng kí) */
function calMatch(t){
  const q=tb().q.trim().toLowerCase();
  if(!matchFilters(t))return false;
  return !q||[t.title,richPlain(taskContent(t)),nm(t.fol),nmList(t.doers),...regsOf(t).map(r=>nm(r.user)),...(isMyCalendar()?[calTeamName(t)]:[])].join(' ').toLowerCase().includes(q);
}
/**
 * Nội dung một khối việc trên lịch tuần, tháng: tên (link sang việc), giờ, người thực hiện hoặc dòng đăng kí, nhãn trạng thái.
 * Khối thu gọn chỉ hiện một phần, di chuột / chọn / nhấn giữ thì hiện đủ (CSS .calBlock).
 * @param t  lần diễn ra của việc · @param titleExtra  HTML ghép sau tên (vd số đăng kí ở lịch tháng)
 * @returns  HTML bên trong khối
 */
/* tên nhóm của việc (Lịch của tôi gom mọi nhóm): việc cá nhân ghi Cá nhân */
const calTeamName=t=>isPersonal(t.team)?'Cá nhân':'Nhóm '+(teamOf(t.team)?.name||'');
const calTeamChip=t=>isMyCalendar()?`<span class="chip calTeam">${esc(calTeamName(t))}</span>`:'';
const calBlockBody=(t,titleExtra='')=>`${isMyCalendar()?`<span class="calHeadRow"><a class="calTitle" href="#viec/${t.id}">${esc(t.title)}${titleExtra}</a>${calTeamChip(t)}</span>`:`<a class="calTitle" href="#viec/${t.id}">${esc(t.title)}${titleExtra}</a>`}<span class="calTime">${timeRange(t)}</span>
 ${isSignup(t)?regLine(t):`<span class="calPeople">${t.doers.length?esc(nmList(t.doers)):'<span class="need">Chưa phân công</span>'}</span>`}${pill(t)}`;
/**
 * Một thanh việc nằm ngang qua các ngày (lịch tháng, dải Cả ngày của lịch tuần): ô giữ chỗ trong lưới, khối việc (calBlock) nổi bên trong.
 * Thu gọn một dòng; mở rộng thì đè lên, không đẩy lịch. Các thanh của cùng một lần diễn ra (bị cắt qua nhiều tuần) mở rộng cùng nhau (data-peek-group).
 * @param t  lần diễn ra của việc
 * @param o  {col: "đầu / cuối" của grid-column, row: grid-row (bỏ trống: tự xếp), long: việc nhiều ngày (tô đậm),
 *           cutL / cutR: bị cắt ở đầu / cuối tuần, toLeft: mở rộng sang trái (thanh ở T7, CN), toTop: mở rộng lên trên (hàng cuối), inline: HTML ghép sau tên, chỉ hiện khi thu gọn}
 * @returns  HTML thanh
 */
const calBar=(t,o)=>`<div class="calBarCell ${o.toLeft?'toLeft':''} ${o.toTop?'toTop':''} ${o.cutL?'cutL':''} ${o.cutR?'cutR':''}" style="grid-column:${o.col}${o.row?`;grid-row:${o.row}`:''}">
 <div class="calBar calBlock isShort ${o.long?'isLong':''}" data-task="${t.id}" data-peek data-peek-group="${esc(t.id+'@'+t.start)}" tabindex="-1" style="--c:${statusColor(stOf(t))}" title="${esc(t.title)} · ${timeRange(t)}${isMyCalendar()?' · '+esc(calTeamName(t)):''}">${calBlockBody(t,o.inline||'')}</div></div>`;
/* kì đang xem của Lịch: 'year' (đơn vị tháng) · 'month' (đơn vị ngày) · 'week' (đơn vị ngày và giờ) */
const calPeriod=makePeriod({viewKey:'calView',dateKey:'calDate',views:[['year','Năm'],['month','Tháng'],['week','Tuần']],fallback:'month'});
/**
 * Trang Lịch (thẻ Lịch của nhóm, hoặc trang Lịch của tôi): chọn kiểu xem Năm / Tháng / Tuần, nút Thêm việc,
 * nút Chốt người (chỉ Lịch của nhóm, ở mọi kiểu xem, khi nhóm có việc đã hết hạn đăng kí, chờ chốt).
 * @returns  HTML nội dung thẻ Lịch / cả trang Lịch của tôi
 */
function calendarPage(){
  const mine=isMyCalendar();
  if(!mine&&!teamOf(ui.team))return noTeam();
  const view=calPeriod.view(),{from,to}=calPeriod.range(),items=calTasks(from,to);
  const open=mine?[]:closedSignups(),addDay=iso(calPeriod.hasToday()?today:from);
  const body=view==='week'?calWeek(from,items):view==='month'?calMonth(from,to,items):calYear(from,items);

  // nút: Chốt người (khi có việc đã hết hạn đăng kí), Thêm việc
  const actions=`${canApprove()&&!mine?(open.length?`<button class="btn" data-arrange title="Chọn người cho các việc đã hết hạn đăng kí">Chốt người (${open.length} việc)</button>`:'<button class="btn" disabled title="Chưa có việc đăng kí nào hết hạn">Chốt người</button>'):''}${calCanAdd()?`<button class="btn pri" data-calnew="task" data-day="${addDay}">+ Thêm việc</button>`:''}`;
  return `${mine?pageHead('Lịch của tôi',`Việc bạn thực hiện, theo dõi, chờ bạn duyệt và việc bạn đăng kí được, ở cả ${realTeams().length} nhóm của bạn, kèm việc cá nhân bạn tự thêm.`):teamHeader('lich')}
  ${listCard({title:'Lịch',refresh:'lịch',actions,
    tools:tableTools('Tìm theo tên việc, nội dung, người theo dõi, người thực hiện, người đăng kí','Tìm việc trên lịch',false),
    body:`${periodNav(calPeriod,'cal')}
   ${body}
   <div class="calKey">${statusKey('bar')}</div>`})}`;
}

// bấm các nút của module này
onPeriodClick(calPeriod,'cal');
// sang lịch tuần thì ngày vừa bấm chớp lên (sang lịch tháng thì cả trang đã là tháng đó)
onClick('calgo',(d,el,e)=>{ui.calDate=d.calgo;ui.calView=d.view;if(d.view==='week')flashDay(d.calgo);return true});
