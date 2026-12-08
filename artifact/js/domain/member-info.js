/* Thông tin thành viên: hồ sơ Tôi (các trường, mỗi trường nhiều giá trị) · trường của nhóm · ánh xạ trường của nhóm → một giá trị trong hồ sơ */

/* kiểu của trường trong hồ sơ (Trả lời ngắn: một dòng · Trả lời dài: nhiều dòng, vd động lực vào nhóm · Số: số lượng, có số thập phân, số âm, vd tuổi, cân nặng · Chuỗi số: chỉ chữ số, giữ số 0 đầu, vd CCCD, MSSV); trường của nhóm có thêm Chọn một, Chọn nhiều (ép sang Trả lời ngắn khi lưu vào hồ sơ) */
const INFO_KINDS=[['text','Trả lời ngắn'],['long','Trả lời dài'],['amount','Số'],['number','Chuỗi số'],['date','Ngày'],['phone','Số điện thoại'],['email','Email'],['file','Tệp']];
const CHOICE_KINDS=[['choice','Chọn một'],['multi','Chọn nhiều']];
const kindLabel=k=>([...INFO_KINDS,...CHOICE_KINDS].find(x=>x[0]===k)||INFO_KINDS[0])[1];
/* trường Tệp của nhóm: các nhóm định dạng cho chọn, dung lượng mỗi tệp (MB) mặc định và tối đa */
const FILE_FORMAT_GROUPS=[[['pdf'],'PDF'],[['png','jpg','jpeg'],'Ảnh PNG, JPG'],[['doc','docx'],'Word'],[['xls','xlsx'],'Excel'],[['mp3','m4a','wav'],'Ghi âm']];
const DEFAULT_FILE_ACCEPT=['pdf','png','jpg','jpeg'],DEFAULT_MAX_MB=10,MAX_MB_LIMIT=50;
/* kiểu có chữ gợi ý trong ô trả lời (ô gõ chữ) */
const PLACEHOLDER_KINDS=['text','long','amount','number','phone','email'];
/* tên các định dạng một trường Tệp nhận, vd "PDF, Ảnh PNG, JPG" · @param accept  các đuôi tệp */
const acceptText=accept=>FILE_FORMAT_GROUPS.filter(([exts])=>exts.some(x=>accept.includes(x))).map(g=>g[1]).join(', ');
const isChoiceKind=k=>k==='choice'||k==='multi';
/* kiểu trường trong hồ sơ nhận được giá trị cho một trường của nhóm: câu chọn ép sang Trả lời ngắn, kiểu khác giữ nguyên */
const profileKind=k=>isChoiceKind(k)?'text':k;
const splitChoices=v=>String(v).split(',').map(s=>s.trim()).filter(Boolean);
/**
 * Một giá trị trong hồ sơ có dùng được cho trường của nhóm không: câu chọn thì chữ phải trùng lựa chọn của nhóm
 * (Chọn nhiều: các lựa chọn cách nhau dấu phẩy); kiểu khác luôn được.
 * @param tf  trường của nhóm · @param v  giá trị (chuỗi) · @returns  true / false
 */
function fitsField(tf,v){
  if(!isChoiceKind(tf.kind))return true;
  const parts=tf.kind==='multi'?splitChoices(v):[String(v).trim()];
  return parts.length>0&&parts.every(p=>(tf.options||[]).includes(p));
}
/* email đăng nhập (bản mẫu: ghép từ họ tên; bản thật: email Google) */
const userEmail=u=>user(u).email||normalizeText(user(u).name).replace(/[^a-z]/g,'')+'@gmail.com';
/* hai trường luôn có trong hồ sơ, không xóa được (giá trị không bắt buộc) */
const defaultInfoFields=()=>[{id:'phone',label:'Số điện thoại',kind:'phone',fixed:true,values:[]},{id:'cccd',label:'CCCD',kind:'number',fixed:true,values:[]}];
/* hồ sơ Tôi của một người (chưa có thì tạo với hai trường mặc định) */
const profileOf=(u=ui.me)=>(db.profiles||(db.profiles={}))[u]||(db.profiles[u]={fields:defaultInfoFields()});
const infoFieldOf=(u,fieldId)=>profileOf(u).fields.find(f=>f.id===fieldId);
/* các trường nhóm yêu cầu thành viên cung cấp (ngoài Họ tên, Email luôn có) */
const teamInfoFields=team=>teamOf(team)?.infoFields||[];
/* thành viên của nhóm; người đang xin vào thì lấy yêu cầu (có thông tin đã điền kèm) */
const memberOf=(team,u=ui.me)=>teamOf(team)?.members.find(m=>m.user===u)||teamOf(team)?.requests?.find(r=>r.type==='join'&&r.user===u);
/**
 * Giá trị một thành viên đã cung cấp cho một trường của nhóm. Hai nguồn:
 * tự điền ({own:{v, file?}}: chỉ lưu cho nhóm này) · từ trang Tôi ({f, v}: nối tới một giá trị trong hồ sơ, sửa ở hồ sơ thì nhóm thấy giá trị mới).
 * @returns  {field, value, own} (tự điền: field null) hoặc null (chưa có, hoặc giá trị đã bị xóa khỏi hồ sơ)
 */
function memberInfo(team,u,tf){
  const ref=memberOf(team,u)?.info?.[tf.id];if(!ref)return null;
  if(ref.own)return fitsField(tf,ref.own.v)?{field:null,value:ref.own,own:true}:null;
  const field=infoFieldOf(u,ref.f),value=field?.values.find(v=>v.id===ref.v);
  return value&&fitsField(tf,value.v)?{field,value}:null;
}
/* các trường bắt buộc mà thành viên chưa cung cấp */
const missingInfo=(team,u=ui.me)=>teamInfoFields(team).filter(tf=>tf.req&&!memberInfo(team,u,tf));
/* một giá trị trong hồ sơ đang được nhóm nào dùng, cho trường nào · @returns [{team, tf}] */
const valueUses=(u,valueId)=>realTeams(u).flatMap(T=>teamInfoFields(T.id).filter(tf=>memberOf(T.id,u)?.info?.[tf.id]?.v===valueId).map(tf=>({team:T,tf})));
/* hiện giá trị: ngày đổi sang dd/mm/yyyy */
const showInfo=(kind,v)=>kind==='date'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split('-').reverse().join('/'):v;
/**
 * Kiểm một giá trị theo kiểu.
 * @returns  câu lỗi, hoặc '' nếu đúng
 */
function checkInfo(kind,v){
  if(!v)return kind==='file'?'Chọn tệp.':isChoiceKind(kind)?'Chọn một lựa chọn.':'Nhập giá trị.';
  const digits=v.replace(/[\s.]/g,'');
  if(kind==='phone'&&!/^0\d{9,10}$/.test(digits))return 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.';
  if(kind==='number'&&!/^\d+$/.test(digits))return 'Chỉ gồm chữ số.';
  if(kind==='amount'&&!/^-?(\d+|\d{1,3}(\.\d{3})+)([.,]\d+)?$/.test(v.replace(/\s/g,'')))return 'Nhập một số, vd 21 hoặc 52,5.';
  if(kind==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))return 'Email chưa đúng.';
  if(kind==='date'&&!/^\d{4}-\d{2}-\d{2}$/.test(v))return 'Chọn ngày.';
  return '';
}
/* hai tên trường có cùng ý không (bỏ dấu, chữ thường; SĐT ~ Số điện thoại) */
const INFO_ALIASES={'sdt':'so dien thoai','dien thoai':'so dien thoai','can cuoc':'cccd','can cuoc cong dan':'cccd','nam sinh':'ngay sinh'};
const infoKey=s=>{const k=normalizeText(s).replace(/[^a-z0-9 ]/g,'').trim();return INFO_ALIASES[k]||k};
const sameInfoName=(a,b)=>{const x=infoKey(a),y=infoKey(b);return x===y||x.includes(y)||y.includes(x)};
/**
 * Gợi ý một giá trị trong hồ sơ cho một trường của nhóm khi thành viên điền lần đầu:
 * trường cùng tên ở nhóm khác đã nối giá trị nào thì lấy giá trị đó · trường cùng kiểu, tên gần giống → giá trị chính · chỉ có một trường số điện thoại / email → giá trị chính.
 * @returns  {f, v} hoặc null
 */
function suggestInfo(team,tf,u=ui.me){
  for(const T of realTeams(u)){if(T.id===team)continue;
    const other=teamInfoFields(T.id).find(x=>x.kind===tf.kind&&sameInfoName(x.label,tf.label)),got=other&&memberInfo(T.id,u,other);
    const ref=got&&!got.own&&memberOf(T.id,u).info[other.id];
    if(ref&&fitsField(tf,infoFieldOf(u,ref.f).values.find(v=>v.id===ref.v).v))return ref}
  // trường cùng kiểu có giá trị dùng được (câu chọn: chữ trùng lựa chọn)
  const same=profileOf(u).fields.filter(f=>f.kind===profileKind(tf.kind)&&f.values.some(v=>fitsField(tf,v.v)));
  // chỉ có một trường cùng kiểu: chỉ gợi ý với kiểu rõ nghĩa (số điện thoại, email); chuỗi số, chữ, ngày phải trùng tên (tránh gợi ý CCCD cho Số tài khoản)
  const pick=same.find(f=>sameInfoName(f.label,tf.label))||(same.length===1&&['phone','email'].includes(tf.kind)?same[0]:null);
  return pick?{f:pick.id,v:pick.values.find(v=>fitsField(tf,v.v)).id}:null;
}
/* bỏ mọi chỗ nhóm đang nối tới các giá trị này (khi xóa giá trị / trường) */
const unlinkValues=(u,valueIds)=>realTeams(u).forEach(T=>{const m=memberOf(T.id,u);if(m?.info)Object.keys(m.info).forEach(k=>{if(valueIds.includes(m.info[k].v))delete m.info[k]})});
