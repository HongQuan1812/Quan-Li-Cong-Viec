/* Tạo file Excel (.xlsx) ngay trong trình duyệt, không cần thư viện ngoài.
   File .xlsx là một tệp zip chứa vài tệp XML; ở đây nén kiểu "store" (không nén) cho gọn, Excel vẫn mở bình thường.
   Chỉ có các kiểu ô cần cho file thống kê: chữ thường, chữ đậm, tiêu đề cột, ô số có nền theo mức (như lưới nhiệt). */

/* các kiểu ô (số thứ tự trong cellXfs của styles.xml) */
const XLSX_STYLE={plain:0,title:1,bold:2,head:3,heat0:4,heat1:5,heat2:6,heat3:7,heat4:8,total:9};
/* nền 4 mức của lưới nhiệt: màu hồng "Đang mở đăng kí" pha trắng 18% · 38% · 62% · 100% (như .heatCell.l1–l4 ở nền sáng) */
const XLSX_HEAT_FILLS=['EEDAE5','DBB0C8','C57FA6','A1306F'];

/* bảng CRC-32 cho zip */
const CRC_TABLE=(()=>{const table=new Uint32Array(256);
  for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;table[n]=c>>>0}
  return table})();
/** CRC-32 của một mảng byte. @param bytes  Uint8Array @returns số không dấu */
const crc32=bytes=>{let c=0xFFFFFFFF;for(const b of bytes)c=CRC_TABLE[(c^b)&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0};

/**
 * Gói các tệp vào một tệp zip, không nén.
 * @param entries  [{name: đường dẫn trong zip, text: nội dung chữ}]
 * @returns        Uint8Array nội dung tệp zip
 */
function zipStore(entries){
  const enc=new TextEncoder(),parts=[],central=[];let offset=0;

  // từng tệp: phần đầu cục bộ + nội dung; ghi lại chỗ đặt để làm mục lục cuối tệp
  for(const entry of entries){
    const name=enc.encode(entry.name),data=enc.encode(entry.text),crc=crc32(data);
    const local=new DataView(new ArrayBuffer(30));
    [[0,0x04034b50,4],[4,20,2],[6,0x0800,2],[8,0,2],[10,0,2],[12,0x21,2],[14,crc,4],[18,data.length,4],[22,data.length,4],[26,name.length,2],[28,0,2]]
      .forEach(([at,v,size])=>size===4?local.setUint32(at,v,true):local.setUint16(at,v,true));
    const head=new DataView(new ArrayBuffer(46));
    [[0,0x02014b50,4],[4,20,2],[6,20,2],[8,0x0800,2],[10,0,2],[12,0,2],[14,0x21,2],[16,crc,4],[20,data.length,4],[24,data.length,4],[28,name.length,2],[30,0,2],[32,0,2],[34,0,2],[36,0,2],[38,0,4],[42,offset,4]]
      .forEach(([at,v,size])=>size===4?head.setUint32(at,v,true):head.setUint16(at,v,true));
    parts.push(new Uint8Array(local.buffer),name,data);central.push(new Uint8Array(head.buffer),name);
    offset+=30+name.length+data.length;
  }

  // mục lục cuối tệp
  const centralSize=central.reduce((sum,p)=>sum+p.length,0),end=new DataView(new ArrayBuffer(22));
  [[0,0x06054b50,4],[4,0,2],[6,0,2],[8,entries.length,2],[10,entries.length,2],[12,centralSize,4],[16,offset,4],[20,0,2]]
    .forEach(([at,v,size])=>size===4?end.setUint32(at,v,true):end.setUint16(at,v,true));
  const all=[...parts,...central,new Uint8Array(end.buffer)],out=new Uint8Array(all.reduce((sum,p)=>sum+p.length,0));
  let at=0;for(const p of all){out.set(p,at);at+=p.length}
  return out;
}

/* chữ an toàn trong XML */
const xmlEsc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
/* tên cột Excel theo số thứ tự (0 → A, 26 → AA) */
const colName=i=>(i>=26?colName(Math.floor(i/26)-1):'')+String.fromCharCode(65+i%26);

/**
 * XML của một sheet.
 * @param sheet  {rows: [[ô]], widths: [độ rộng cột], merges: ['A1:H1'], freezeRow: số hàng cố định ở trên}
 *               mỗi ô là chữ / số, hoặc {v: chữ / số, s: tên kiểu trong XLSX_STYLE}
 * @returns      chữ XML
 */
function sheetXml({rows,widths=[],merges=[],freezeRow=0}){
  const cell=(c,ri,ci)=>{
    const {v,s}=c!==null&&typeof c==='object'?c:{v:c,s:'plain'},ref=colName(ci)+(ri+1),style=XLSX_STYLE[s]||0;
    if(v===''||v===null||v===undefined)return style?`<c r="${ref}" s="${style}"/>`:'';
    return typeof v==='number'?`<c r="${ref}" s="${style}"><v>${v}</v></c>`:`<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`};
  const pane=freezeRow?`<sheetViews><sheetView workbookViewId="0"><pane ySplit="${freezeRow}" topLeftCell="A${freezeRow+1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`:'';
  const cols=widths.length?`<cols>${widths.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols>`:'';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${pane}${cols}<sheetData>${rows.map((row,ri)=>`<row r="${ri+1}">${row.map((c,ci)=>cell(c,ri,ci)).join('')}</row>`).join('')}</sheetData>${merges.length?`<mergeCells count="${merges.length}">${merges.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells>`:''}</worksheet>`;
}

/* styles.xml: phông, nền, viền và các kiểu ô theo đúng thứ tự XLSX_STYLE */
const XLSX_STYLES=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="${3+XLSX_HEAT_FILLS.length}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF1F5"/></patternFill></fill>${XLSX_HEAT_FILLS.map(c=>`<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/></patternFill></fill>`).join('')}</fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFD0D5DD"/></left><right style="thin"><color rgb="FFD0D5DD"/></right><top style="thin"><color rgb="FFD0D5DD"/></top><bottom style="thin"><color rgb="FFD0D5DD"/></bottom></border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="10">
<xf/>
<xf fontId="1" applyFont="1"/>
<xf fontId="2" applyFont="1"/>
<xf fontId="2" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf borderId="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf fontId="2" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf fontId="2" fillId="4" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf fontId="3" fillId="5" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf fontId="3" fillId="6" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
<xf fontId="2" borderId="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>
</cellXfs></styleSheet>`;

/**
 * Tạo file Excel từ các sheet.
 * @param sheets  [{name: tên sheet (tối đa 31 kí tự), rows, widths, merges, freezeRow}] (xem sheetXml)
 * @returns       Blob .xlsx
 */
function xlsxBlob(sheets){
  const names=sheets.map(s=>s.name.replace(/[\\/?*[\]:]/g,' ').slice(0,31));
  const files=[
    {name:'[Content_Types].xml',text:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`},
    {name:'_rels/.rels',text:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
    {name:'xl/workbook.xml',text:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n,i)=>`<sheet name="${xmlEsc(n)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`},
    {name:'xl/_rels/workbook.xml.rels',text:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`},
    {name:'xl/styles.xml',text:XLSX_STYLES},
    ...sheets.map((s,i)=>({name:`xl/worksheets/sheet${i+1}.xml`,text:sheetXml(s)}))];
  return new Blob([zipStore(files)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
