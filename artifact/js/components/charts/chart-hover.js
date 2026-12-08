/* Di chuột lên biểu đồ hoặc chú thích: làm nổi cùng một phần ở cả hai (như biểu đồ của Cổng xử lí đơn).
   Phần của biểu đồ (lát donut, đoạn thanh) và dòng chú thích cùng mang data-hk="<khóa>", nằm chung một khối .dwrap. */

/**
 * Làm nổi một phần trong khối biểu đồ, hoặc bỏ làm nổi.
 * @param wrap  khối .dwrap
 * @param key   khóa phần cần làm nổi; null thì bỏ
 */
function focusChartPart(wrap,key){
  wrap.classList.toggle('hasFocus',key!=null);
  wrap.querySelectorAll('[data-hk]').forEach(el=>el.classList.toggle('focused',el.dataset.hk===key));
}

// chuột vào một phần / dòng chú thích: làm nổi; ra khỏi khối biểu đồ: bỏ
document.addEventListener('mouseover',e=>{
  const part=e.target.closest('.dwrap [data-hk]');
  document.querySelectorAll('.dwrap.hasFocus').forEach(wrap=>{if(!part||!wrap.contains(part))focusChartPart(wrap,null)});
  if(part)focusChartPart(part.closest('.dwrap'),part.dataset.hk);
});
