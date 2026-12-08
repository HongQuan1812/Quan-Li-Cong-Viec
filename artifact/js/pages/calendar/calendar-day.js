/* Bấm + ở một ngày / ô giờ: thêm việc */

/**
 * Bấm + Thêm ở một ngày: mở form Thêm việc, điền sẵn khung giờ (ở form chọn giao người hay cho thành viên tự đăng kí; Lịch của tôi thì thêm việc cá nhân).
 * @param day   'YYYY-MM-DD'
 * @param hour  'HH:mm' khi bấm ô giờ ở lịch tuần
 */
function openCalDay(day,hour=''){
  if(!calCanAdd())return;
  const from=hour||'08:00',to=String(+from.slice(0,2)+1).padStart(2,'0')+':00',time={start:day+'T'+from,end:day+'T'+to};
  if(isMyCalendar())openMyTaskForm(time);else openForm(null,'new',[],'',time);
}

// bấm các nút của module này
onClick('calday',(d,el,e)=>{openCalDay(d.calday,d.hour);return;});
onClick('calnew',(d,el,e)=>{closeModal();openCalDay(d.day,d.hour);return;});
