/* Form Báo cáo tiến độ */

/**
 * Form Thêm báo cáo tiến độ, mở dạng hộp thoại lớn: nội dung (rich text), tệp đính kèm, có một trong hai hoặc cả hai.
 * @param t  việc cần báo cáo
 */
function openReportForm(t){
  openModal('Thêm báo cáo tiến độ',`
  <form class="f" id="rf" novalidate><b>${esc(t.title)}</b>
  <p class="demo">Nhập nội dung, đính kèm tệp, hoặc cả hai.</p>
  ${formField('Nội dung báo cáo',richEditor('body','','Nội dung báo cáo','Đã làm được gì, còn vướng gì, cần hỗ trợ gì…').replace('class="rtBox"','class="rtBox" data-field="body"'),{name:'body',tag:'div'})}
  ${formField('Tệp đính kèm',filePick('Chọn tệp đính kèm'),{tag:'div'})}
  ${formButtons('Gửi báo cáo')}</form>`);
  const chosenFiles=bindFilePick($('rf'));
  $('rf').onsubmit=e=>{e.preventDefault();const body=new FormData(e.target).get('body');
    if(!showFormErrors(e.target,richPlain(body)||chosenFiles.length?{}:{body:'Nhập nội dung báo cáo hoặc đính kèm tệp.'}))return;
    const report={by:ui.me,at:now(),html:richPlain(body)?richHtml(body):'',files:[...chosenFiles]};
    change(()=>{t.reports=t.reports||[];t.reports.push(report)},'Đã gửi báo cáo tiến độ','t'+t.id);closeModal()};
}
