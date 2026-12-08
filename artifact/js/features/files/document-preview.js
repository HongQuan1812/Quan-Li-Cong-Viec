/* Xem trước tệp mô phỏng: PDF / Word, Excel, ảnh, ghi âm */

function docPreview(mock,view){
  const hits=view?.hits||[],cur=view?.cur;let paraNo=0;
  return `<div class="fvPages">${mock.pages.map((paras,pageIndex)=>{
    const pageNo=pageIndex+1,marks=hitMarks(paras,hits.filter(c=>c.page<=pageNo&&pageNo<=(c.pageEnd||c.page)),cur);

    return `<div class="fvPage" aria-label="Trang ${pageNo}" data-hits="${esc(JSON.stringify(marks))}">${paras.map(text=>{paraNo++;
      return `<p class="fvP${paraNo===1?' fvTitle':''}">${esc(text)}</p>`}).join('')}
     ${Array.from({length:4},(_,i)=>`<i style="width:${[92,84,96,60][i]}%"></i>`).join('')}<span class="fvPageNo">${pageNo}</span></div>`}).join('')}</div>`;
}
/**
 * Vẽ đoạn trích trên các trang PDF / Word, lời ghi âm: một dòng thì một khung sát chữ; nhiều dòng thì dòng đầu từ chữ bắt đầu tới lề phải,
 * giữa trọn dòng, dòng cuối từ lề trái tới chữ kết thúc; viền chạy theo đúng hình đó.
 * @param body  khung xem tệp đã dựng docPreview / audioPreview
 */
function drawDocHits(body){
  // ô chữ thứ offset trong một đoạn văn
  const charRect=(para,offset)=>{const walker=document.createTreeWalker(para,NodeFilter.SHOW_TEXT);let node,left=offset;
    while((node=walker.nextNode())){if(left<node.length){const range=document.createRange();range.setStart(node,left);range.setEnd(node,left+1);return range.getClientRects()[0]||range.getBoundingClientRect()}left-=node.length}
    return null};
  const pathOf=points=>'M'+points.map(point=>point.map(n=>n.toFixed(1)).join(' ')).join('L')+'Z';

  body.querySelectorAll('[data-hits]').forEach(page=>{
    page.querySelector('.fvHitLayer')?.remove();
    const marks=JSON.parse(page.dataset.hits),paras=page.querySelectorAll('.fvP');if(!marks.length)return;
    const box=page.getBoundingClientRect(),edge=paras[0].getBoundingClientRect(),pad=3;
    const paths=marks.map(mark=>{
      const start=charRect(paras[mark.from[0]],mark.from[1]),end=charRect(paras[mark.to[0]],Math.max(0,mark.to[1]-1));if(!start||!end)return '';

      // tọa độ trong trang, nới 3px cho chữ không sát viền
      const left=edge.left-box.left-pad,right=edge.right-box.left+pad,startX=start.left-box.left-pad,top=start.top-box.top-pad,firstBottom=start.bottom-box.top+pad,
        endX=end.right-box.left+pad,lastTop=end.top-box.top-pad,bottom=end.bottom-box.top+pad;

      // một dòng: khung chữ nhật · hai dòng không chồng nhau: hai khung · còn lại: hình bậc thang
      let d;
      if(Math.abs(start.top-end.top)<2)d=pathOf([[startX,top],[endX,top],[endX,bottom],[startX,bottom]]);
      else if(lastTop<=firstBottom+1&&endX<startX)d=pathOf([[startX,top],[right,top],[right,firstBottom],[startX,firstBottom]])+pathOf([[left,lastTop],[endX,lastTop],[endX,bottom],[left,bottom]]);
      else d=pathOf([[startX,top],[right,top],[right,lastTop],[endX,lastTop],[endX,bottom],[left,bottom],[left,firstBottom],[startX,firstBottom]]);
      return `<path${mark.cur?' class="isCur"':''}${mark.n?` data-hitn="${mark.n}"`:''} d="${d}"/>`}).join('');
    page.insertAdjacentHTML('beforeend',`<svg class="fvHitLayer" aria-hidden="true">${paths}</svg>`)});

  body.dispatchEvent(new Event('fvhits'));
  // khung đổi cỡ thì vẽ lại
  if(!body.hitObserver){body.hitObserver=new ResizeObserver(()=>drawDocHits(body));body.hitObserver.observe(body)}
}
/* Excel mô phỏng: nền vàng các ô trong các vùng trích của sheet, một khung bao ngoài mỗi vùng; vùng đang xem viền đậm.
   mock.spanRows: các hàng (đếm từ 0) gộp hết chiều ngang (số) hoặc gộp từ một cột tới hết hàng ([hàng, cột]), như ô gộp của file thật (vd dòng tiêu đề của file thống kê) */
function sheetPreview(mock,sheetName,view){
  const rows=mock.sheets[sheetName],cols=Array.from({length:Math.max(6,...rows.map(r=>r.length))},(_,i)=>String.fromCharCode(65+i));
  const ranges=(view?.hits||[]).filter(c=>c.sheet===sheetName).map(c=>({c,m:c.range.match(/^([A-Z])(\d+):([A-Z])(\d+)$/)}));
  const rangeAt=(r,col)=>ranges.find(({m})=>r>=+m[2]&&r<=+m[4]&&col>=m[1]&&col<=m[3])?.c;
  const shown=ranges.find(x=>x.c===view?.cur)?.c||ranges[0]?.c;
  // hàng gộp: số r là gộp cả hàng; [r, c] là gộp từ cột c tới hết hàng
  const spanFrom=r=>{const span=(mock.spanRows||[]).find(x=>Array.isArray(x)?x[0]===r:x===r);return span===undefined?null:Array.isArray(span)?span[1]:0};
  const padded=[...rows,...Array.from({length:Math.max(0,14-rows.length)},()=>[])];
  // ô tên vùng (như Excel): chỉ hiện khi có vùng trích việc trong sheet này
  return `${shown?`<div class="fvNameBox"><b>${esc(sheetName+'!'+shown.range)}</b><span>Vùng trích việc</span></div>`:''}<div class="fvSheetScroll"><table class="fvSheet"><thead><tr><th class="corner" aria-hidden="true"></th>${cols.map(col=>`<th scope="col" class="colHead">${col}</th>`).join('')}</tr></thead><tbody>${padded.map((row,r)=>`<tr><th scope="row" class="rowHead">${r+1}</th>${spanFrom(r)!==null?`${cols.slice(0,spanFrom(r)).map((_,ci)=>`<td>${esc(row[ci]||'')}</td>`).join('')}<td colspan="${cols.length-spanFrom(r)}">${esc(row[spanFrom(r)]||'')}</td>`:cols.map((col,ci)=>{const text=row[ci]||'',hit=rangeAt(r+1,col);
      // ô ở mép vùng thì vẽ cạnh viền phía đó
      const m=hit&&ranges.find(x=>x.c===hit).m,edges=m?[r+1===+m[2]&&'inset 0 var(--edge) 0 var(--edgeColor)',r+1===+m[4]&&'inset 0 calc(-1*var(--edge)) 0 var(--edgeColor)',col===m[1]&&'inset var(--edge) 0 0 var(--edgeColor)',col===m[3]&&'inset calc(-1*var(--edge)) 0 0 var(--edgeColor)'].filter(Boolean):[];
      return `<td${hit?`${hit.n?` data-hitn="${hit.n}"`:''} class="fvCellHit${hit===view.cur?' isCur':''}"${edges.length?` style="box-shadow:${edges.join(',')}"`:''}`:''}>${esc(text)}</td>`}).join('')}</tr>`).join('')}</tbody></table></div>`;
}
/* ảnh chụp tin nhắn mô phỏng: khung vàng theo toạ độ AI trả về (x, y, rộng, cao theo %); nhiều khung thì đánh số */
function imagePreview(mock,view){
  const boxes=(view?.hits||[]).filter(c=>c.box),box=boxes.length>0;
  const boxHtml=boxes.map(c=>`<div${c.n?` data-hitn="${c.n}"`:''} class="fvBox${c===view.cur?' isCur':''}" style="left:${c.box[0]}%;top:${c.box[1]}%;width:${c.box[2]}%;height:${c.box[3]}%"></div>`).join('');
  const note='<p class="fvImgNote">Ảnh mô phỏng. Bản thật: AI đọc chữ trên ảnh và trả về toạ độ vùng chứa câu trích.</p>';
  // ảnh chụp email, bảng trắng…: các dòng chữ đặt theo toạ độ %
  if(mock.els)return `<div class="fvShot ${mock.frame}" role="img" aria-label="${esc(mock.label)}">${mock.head?`<div class="fvShotHead">${esc(mock.head)}</div>`:''}${mock.els.map(el=>`<div class="fvEl ${el.cls||''}" style="top:${el.top}%;left:${el.left??5}%;width:${el.w??90}%">${esc(el.text)}</div>`).join('')}${boxHtml}</div>${note}`;
  return `<div class="fvChat" role="img" aria-label="Ảnh chụp tin nhắn${box?', có khung chỉ chỗ trích việc':''}"><div class="fvChatHead">${esc(mock.chat)}</div>
   ${mock.msgs.map(msg=>`<div class="fvMsg${msg.me?' me':''}" style="top:${msg.top}%">${msg.who?`<small>${esc(msg.who)} · ${msg.time}</small>`:`<small>${msg.time}</small>`}${esc(msg.text)}</div>`).join('')}
   <div class="fvChatInput">Nhập tin nhắn…</div>
   ${boxHtml}</div>${note}`;
}
/* ghi âm mô phỏng: thanh thời gian có các đoạn trích tô vàng; lời chép theo mốc giờ, đoạn trích tô như PDF / Word; bấm phát thì chạy đúng đoạn đang xem */
function audioPreview(mock,view){
  const total=hms(mock.duration),hits=(view?.hits||[]).filter(x=>x.start),c=view?.cur?.start?view.cur:null,start=c?hms(c.start):0;
  // đoạn trích ghi âm luôn tính trọn câu: khung tô từ đầu câu đầu tới hết câu cuối
  const texts=mock.lines.map(line=>line[2]),marks=hitMarks(texts,hits,c).map(mark=>({...mark,from:[mark.from[0],0],to:[mark.to[0],texts[mark.to[0]].length]}));
  const curLine=marks.find(mark=>mark.cur)?.from[0];
  return `<div class="fvTrans"><div class="fvPlayer"><button type="button" class="fvSkip" data-fvskip="-5" aria-label="Lùi 5 giây" title="Lùi 5 giây (←)">−5</button><button type="button" class="fvPlay" data-fvplay aria-label="${c?'Phát đoạn trích':'Phát'}">▶</button><button type="button" class="fvSkip" data-fvskip="5" aria-label="Tới 5 giây" title="Tới 5 giây (→)">+5</button>
   <div class="fvTrack" title="Bấm hoặc kéo để tua">${hits.map(x=>`<div${x.n?` data-hitn="${x.n}"`:''} class="fvSeg${x===c?' isCur':''}" style="left:${hms(x.start)/total*100}%;width:${(hms(x.end)-hms(x.start))/total*100}%" title="Đoạn trích ${x.start} → ${x.end}"></div>`).join('')}<div class="fvHead" style="left:${start/total*100}%"></div></div>
   <span class="fvClock">${hmsText(start)} / ${mock.duration}</span></div>
   <p class="fvNote">Bản mẫu không có âm thanh thật, chỉ chạy đồng hồ để thấy cách phát đúng đoạn trích.</p>
   <div class="fvLines"><div class="fvLinesText" data-hits="${esc(JSON.stringify(marks))}">${mock.lines.map(([from,to,text],i)=>
     `<div class="fvLine${i===curLine?' isCur':''}" data-from="${hms(from)}" data-to="${hms(to)}"><button type="button" class="fvTime" data-fvseek="${hms(from)}" aria-label="Phát từ ${from}">${from}</button><p class="fvP">${esc(text)}</p></div>`).join('')}</div></div></div>`;
}
