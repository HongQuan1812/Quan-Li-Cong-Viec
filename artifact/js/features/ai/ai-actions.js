/* AI: trích việc từ nguồn / tổ hợp, tóm tắt nguồn */

/**
 * Lí do AI không đọc được các tệp: có tệp Mất tệp. Ghi âm mất tệp mà còn transcript thì AI vẫn đọc transcript.
 * @param files  các tệp AI sẽ đọc
 * @returns câu lí do (để trong title của nút khóa), '' nếu đọc được
 */
function aiReadBlock(files){
  const lost=files.filter(f=>fileLost(f)&&!(previewKindOf(f.name)==='audio'&&transcriptTextOf(f)));
  if(!lost.length)return '';
  return (lost.length>1?`Mất ${lost.length} tệp: `+lost.map(f=>f.name).join(', '):'Mất tệp '+lost[0].name)+'. AI không đọc được.';
}
/* các tệp AI đọc khi trích việc: nguồn (key "s:<id>") hoặc mọi nguồn và tệp riêng của tổ hợp (key "g:<id>") */
function aiExtractFiles(key){
  const [kind,id]=[key.slice(0,1),key.slice(2)],g=kind==='g'?grpOf(id):null,s=kind==='s'?srcOf(id):null;
  return [...(g?groupSrcs(g):s?[s]:[]),...(g?grpFileSrcs(g):[])].flatMap(x=>x.files||[]);
}
/* nút Trích việc bằng AI: không có quyền thì ẩn; đang chạy thì quay; có tệp mất thì khóa kèm lí do */
const aiExtractBtn=key=>{
  if(!canCreate())return '';
  if(ui.aiBusy.has(key))return `<button class="btn" disabled aria-busy="true"><span class="spin" aria-hidden="true"></span>AI đang trích việc…</button>`;
  const block=aiReadBlock(aiExtractFiles(key));
  return `<button class="btn" ${block?`disabled title="${esc(block)}"`:`data-aiextract="${esc(key)}"`}>${AI_SPARK}Trích việc bằng AI</button>`};
/**
 * Hộp chọn cách trích việc: tìm việc được giao trong nguồn, hoặc tạo việc làm trên nguồn theo yêu cầu (vd dịch, rà soát).
 * @param key  "s:<id>" (nguồn) hoặc "g:<id>" (tổ hợp)
 */
function openAiExtract(key){
  if(!canCreate()||ui.aiBusy.has(key))return;
  const block=aiReadBlock(aiExtractFiles(key));if(block)return toast(block);
  openModal('Trích việc bằng AI',`<form class="f" id="aixf" novalidate>
  ${formField('Cách trích',`<div class="choiceList" role="radiogroup" aria-label="Cách trích">${choiceOpt('radio','mode','find','Việc được giao trong nguồn','AI tìm các việc nguồn yêu cầu làm, vd kết luận, biên bản, ghi âm cuộc họp.',true)}${choiceOpt('radio','mode','ask','Việc làm trên nguồn','Nguồn là tài liệu cần xử lí. AI tạo việc theo yêu cầu bên dưới.',false)}</div>`,{tag:'div'})}
  <div class="aixAsk" hidden>${formField('Yêu cầu',`<textarea name="request" data-field="request" rows="4" placeholder="VD: Dịch sang tiếng Anh; rà soát lỗi chính tả"></textarea>`,{req:true,name:'request',hint:'Mỗi dòng hoặc mỗi ý cách bằng dấu ; thành một việc.'})}</div>
  ${formButtons('Trích việc')}</form>`);
  const form=$('aixf'),ask=form.querySelector('.aixAsk'),submit=form.querySelector('[type=submit]');
  form.addEventListener('change',e=>{if(e.target.name!=='mode')return;const on=e.target.value==='ask';ask.hidden=!on;submit.textContent=on?'Tạo việc':'Trích việc';if(on)form.request.focus()});
  form.onsubmit=e=>{e.preventDefault();const f=new FormData(form),mode=f.get('mode'),request=(f.get('request')||'').trim();
    if(mode==='ask'&&!showFormErrors(form,request?{}:{request:'Nhập yêu cầu.'}))return;
    closeModal();runAiExtract(key,mode==='ask'?request:'')};
}
/**
 * Gọi AI trích việc cho một nguồn (key "s:<id>") hoặc một tổ hợp (key "g:<id>").
 * Việc AI đề xuất vào trạng thái Chờ duyệt, gắn nguồn / tổ hợp đó; việc trùng tên với việc đã có thì bỏ.
 * @param request  yêu cầu của người dùng (việc làm trên nguồn); bỏ trống thì tìm việc được giao trong nguồn
 */
function runAiExtract(key,request=''){
  if(ui.aiBusy.has(key))return;
  const [kind,id]=[key.slice(0,1),key.slice(2)],g=kind==='g'?grpOf(id):null,s=kind==='s'?srcOf(id):null;
  const srcs=g?groupSrcs(g):s?[s]:[];
  if(!g&&!s)return aiNotice({title:'Chưa trích được việc',text:'Không tìm thấy nguồn.',err:true});
  // tổ hợp: AI đọc tệp của mọi nguồn trong tổ hợp và cả tệp riêng của tổ hợp
  const pairs=[...srcs,...(g?grpFileSrcs(g):[])].flatMap(x=>(x.files||[]).map(f=>({src:x,file:f})));
  const block=aiReadBlock(pairs.map(x=>x.file));if(block)return aiNotice({title:'Chưa trích được việc',text:esc(block),err:true});
  if(!pairs.length)return aiNotice({title:'Chưa trích được việc',text:g?'Tổ hợp chưa có nguồn hay tệp nào để AI đọc.':'Nguồn chưa có tệp gốc để AI đọc.',err:true});
  // ghi âm chưa có transcript thì AI không đọc được: báo lỗi, chỉ tệp cần tạo transcript
  const missing=pairs.filter(x=>previewKindOf(x.file.name)==='audio'&&!transcriptTextOf(x.file)).map(x=>x.file);
  if(missing.length)return aiNotice({title:'Chưa trích được việc',err:true,
    text:`${missing.length>1?missing.length+' tệp ghi âm':'Tệp ghi âm <b>'+esc(missing[0].name)+'</b>'} chưa có transcript nên AI không đọc được. Mở tệp, tạo transcript rồi trích việc lại.`,
    actions:missing.map(f=>({label:missing.length>1?'Mở '+f.name:'Mở tệp',run:()=>openFilePreview(f)}))});
  ui.aiBusy.add(key);render();
  const materials=pairs.map(x=>({...x,text:fileTextOf(x.file),custom:previewKindOf(x.file.name)==='audio'&&!!srcOfFile(x.file.id)?.transcript}));
  (request?AI_EXTRACT.fromRequest(materials,request,(g||s).title):AI_EXTRACT.extract(materials)).then(found=>{
    const have=new Set(teamTasks().map(t=>t.title.trim().toLowerCase()));
    const fresh=found.filter(x=>{const k=x.title.trim().toLowerCase();if(have.has(k))return false;have.add(k);return true});
    // cùng một việc trích từ nhiều tệp thì gộp đoạn trích
    const seen=new Map();found.forEach(x=>{const k=x.title.trim().toLowerCase();if(seen.has(k)&&fresh.includes(seen.get(k)))seen.get(k).cites.push(...x.cites);else if(!seen.has(k))seen.set(k,x)});
    const time=now(),ids=[];
    fresh.forEach(x=>{const id=db.next++;ids.push(id);db.tasks.push({id,team:ui.team,title:x.title,cites:x.cites.map(({src,...c})=>c),doers:[],fol:'',createdAt:time,due:'',status:'proposed',ai:true,by:ui.me,
      srcs:g?(request?srcs.map(x=>x.id):[...new Set(x.cites.map(c=>c.src).filter(id=>!String(id).startsWith('gf:')))]):[s.id],...(g?{grp:g.id}:{})})});
    if(!fresh.length&&request)return aiNotice({title:'AI trích việc',text:'Việc theo yêu cầu này đã có trên Bảng phân công, không thêm việc mới.'});
    if(!fresh.length)return aiNotice({title:'AI trích việc',text:found.length?`AI tìm thấy ${seen.size} việc nhưng đều đã có trên Bảng phân công, không thêm việc mới.`:`AI đã đọc ${g?'các nguồn của tổ hợp':'nguồn'} nhưng không thấy việc nào cần giao.`});
    save();
    aiNotice({title:'AI trích việc',text:`AI ${request?'tạo':'đề xuất'} ${fresh.length} việc mới${request?' theo yêu cầu':''}, đang ở Chờ duyệt. Hoàn tác để bỏ các việc này.`,
      undo:()=>{db.tasks=db.tasks.filter(t=>!ids.includes(t.id));save();render()}});
  }).catch(()=>aiNotice({title:'Chưa trích được việc',text:'Không kết nối được AI. Thử lại sau hoặc thêm việc thủ công.',err:true}))
    .finally(()=>{ui.aiBusy.delete(key);render()});
}
/* chữ đọc được của một tệp gốc: ghi âm lấy transcript; tệp khác lấy nội dung mô phỏng (bản thật: backend đọc tệp) */
function fileTextOf(file){
  if(previewKindOf(file.name)==='audio')return transcriptTextOf(file);
  const out=[],walk=v=>{if(typeof v==='string'){if(v.includes(' '))out.push(v)}else if(v&&typeof v==='object')Object.entries(v).forEach(([k,x])=>{if(k!=='kind')walk(x)})};
  walk(FILE_MOCK[file.id]);return out.join('\n');
}
/* nút Tóm tắt bằng AI: đang chạy thì quay; có tệp mất thì khóa kèm lí do */
const aiSummaryBtn=s=>{
  if(ui.aiBusy.has('sum:'+s.id))return `<button class="btn" disabled aria-busy="true"><span class="spin" aria-hidden="true"></span>AI đang tóm tắt…</button>`;
  const block=aiReadBlock(s.files||[]);
  return `<button class="btn" ${block?`disabled title="${esc(block)}"`:`data-aisummary="${esc(s.id)}"`}>${AI_SPARK}Tóm tắt bằng AI</button>`};
/**
 * AI đọc các tệp gốc của nguồn và viết Nội dung tóm tắt.
 * Ghi âm chưa có transcript thì dừng và báo lỗi, chỉ tệp cần tạo transcript.
 */
function runAiSummary(id){
  const s=srcOf(id),key='sum:'+id;if(!s||ui.aiBusy.has(key))return;
  const files=s.files||[];
  const block=aiReadBlock(files);if(block)return aiNotice({title:'Chưa tóm tắt được',text:esc(block),err:true});
  if(!files.length)return aiNotice({title:'Chưa tóm tắt được',text:'Nguồn chưa có tệp gốc để AI đọc.',err:true});
  const missing=files.filter(f=>previewKindOf(f.name)==='audio'&&!transcriptTextOf(f));
  if(missing.length)return aiNotice({title:'Chưa tóm tắt được',err:true,
    text:`${missing.length>1?missing.length+' tệp ghi âm':'Tệp ghi âm <b>'+esc(missing[0].name)+'</b>'} chưa có transcript nên AI không đọc được. Mở tệp, tạo transcript rồi tóm tắt lại.`,
    actions:missing.map(f=>({label:missing.length>1?'Mở '+f.name:'Mở tệp',run:()=>openFilePreview(f)}))});
  ui.aiBusy.add(key);render();
  AI_SUMMARY.summarize(files.map(f=>({id:f.id,name:f.name,text:fileTextOf(f),custom:!!s.transcript&&previewKindOf(f.name)==='audio'}))).then(html=>{
    const cur=srcOf(id);if(!cur)return;
    const prev={html:cur.html,text:cur.text},had=!!richPlain(cur.html||cur.text);
    cur.html=html;cur.text=richLines(html);save();
    aiNotice({title:'AI tóm tắt',text:`AI đã ${had?'viết lại':'viết'} tóm tắt từ ${files.length} tệp gốc. Hoàn tác để ${had?'lấy lại bản cũ':'bỏ tóm tắt này'}.`,
      undo:()=>{const x=srcOf(id);if(!x)return;x.html=prev.html;x.text=prev.text;save();render()}});
  }).catch(()=>aiNotice({title:'Chưa tóm tắt được',text:'Không kết nối được AI. Thử lại sau hoặc tự viết tóm tắt.',err:true}))
    .finally(()=>{ui.aiBusy.delete(key);render()});
}

// bấm các nút của module này
onClick('aisummary',(d,el,e)=>{runAiSummary(d.aisummary);return false});
onClick('aiextract',(d,el,e)=>{openAiExtract(d.aiextract);return false});
