/* Chớp sáng rồi tắt: đánh dấu chỗ vừa tới / vừa đổi để mắt tìm thấy ngay, không giữ lại */

const FLASH_MS=1600;
/* các chỗ hẹn chớp sau lần vẽ trang tới: {selector, scroll} */
let flashQueue=[];
/**
 * Hẹn chớp các khối khớp selector sau lần vẽ trang tới.
 * @param selector  CSS selector · @param scroll  cuộn tới khối đầu tiên (khi vừa chuyển trang / kiểu xem)
 */
const flashNext=(selector,scroll=false)=>{flashQueue.push({selector,scroll})};
/* chớp một ngày của lịch (ô ngày, cột ngày có data-flash-day) · @param key  ngày yyyy-mm-dd */
const flashDay=key=>flashNext(`[data-flash-day="${key}"]`,true);
/* chớp các việc (khối lịch, dòng bảng, dòng to-do có data-task) · @param ids  mã việc · @param scroll  cuộn tới */
const flashTasks=(ids,scroll=false)=>{if(ids.length)flashNext(ids.map(id=>`[data-task="${id}"]`).join(','),scroll)};
/**
 * Chạy các chỗ đã hẹn trên trang đang hiện: thêm lớp isFlash (CSS chạy hiệu ứng), hết giờ thì bỏ
 * (bỏ theo giờ, không chờ animationend: máy tắt hiệu ứng chuyển động thì không có sự kiện đó).
 * Gọi ở cuối render(); chỗ không vẽ lại trang thì gọi thẳng.
 */
function runFlashes(){
  const queue=flashQueue;flashQueue=[];
  queue.forEach(({selector,scroll})=>{
    const els=[...document.querySelectorAll(selector)];
    if(scroll&&els[0])els[0].scrollIntoView({block:'nearest',inline:'nearest'});

    // chạy lại từ đầu nếu khối đang chớp dở
    els.forEach(el=>{el.classList.remove('isFlash');void el.offsetWidth;el.classList.add('isFlash');
      clearTimeout(el.flashTimer);el.flashTimer=setTimeout(()=>el.classList.remove('isFlash'),FLASH_MS)});
  });
}
