/* Dữ liệu mẫu: kết quả AI mô phỏng (tóm tắt, trích việc) */

/* Bản tóm tắt mẫu AI trả về cho từng tệp gốc mẫu (blackbox AI_SUMMARY dùng). Bản thật: AI đọc tệp rồi viết. */
const MOCK_SUMMARY={
 df14:'Phân công nhóm cộng tác viên trực tư vấn tuyển sinh văn bằng 2 tháng 12: trực fanpage và trả lời tin nhắn trong ngày, trực bàn tư vấn tại sảnh A sáng thứ Bảy, tổng hợp câu hỏi thường gặp gửi Phòng Đào tạo cuối mỗi tuần.',
 df1:'Giao ban Phòng Đào tạo tuần 48 (23/11/2026) do Trưởng phòng Trần Thị Hạnh chủ trì. Trong tuần, Phòng xử lý 214 đơn học vụ và hỗ trợ các khoa xếp lịch giảng dạy học kỳ II. Trưởng phòng kết luận ba việc: cập nhật thời khóa biểu học kỳ II lên cổng thông tin sau khi các khoa chốt lịch, gửi thông báo đăng ký học phần học kỳ II cho toàn bộ sinh viên, và hoàn thành báo cáo học vụ tháng 11 gửi Ban giám hiệu.',
 df2:'Bảng phân công kèm kết luận giao ban tuần 48: Tổ học vụ gửi thông báo đăng ký học phần học kỳ II (hạn 02/12/2026); Phạm Thu Trang hoàn thành báo cáo học vụ tháng 11 (hạn 26/11/2026); việc cập nhật thời khóa biểu học kỳ II lên cổng thông tin chưa có người phụ trách.',
 df4:'Trưởng phòng giao ba nhiệm vụ về công tác học vụ (18/11/2026): rà soát đề cương học phần còn thiếu và đề nghị các khoa bổ sung trước 15/12/2026, lập kế hoạch thi kết thúc học phần học kỳ I, và chuẩn bị hồ sơ kiểm định chương trình đào tạo. Các tổ liên quan chủ động phối hợp.',
 df3:'Cuộc họp chốt ba việc. Một là tổng hợp danh sách sinh viên đủ điều kiện xét tốt nghiệp đợt tháng 12 để trình hội đồng họp ngày 15, rà kỹ số tín chỉ vì năm trước có sai sót. Hai là xử lý dứt điểm khoảng 65 đơn xin miễn học phần đang tồn trong tuần tới, khoa nào chậm xác nhận bảng điểm thì gửi thư nhắc, thứ Sáu báo lại số đơn còn tồn. Ba là lịch thi học kỳ I đã gửi các khoa góp ý, các khoa phản hồi trước thứ Tư tuần sau để tổng hợp trình Trưởng phòng.',
 df8:'Phòng Đào tạo thông báo chuẩn bị tuyển sinh văn bằng 2 đợt 1 năm 2027: đăng thông báo tuyển sinh trên cổng thông tin, chuẩn bị biểu mẫu hồ sơ và hướng dẫn nộp trực tuyến, tổng hợp số liệu tuyển sinh năm 2026 làm căn cứ xác định chỉ tiêu. Hồ sơ dự kiến nhận từ 05/01 đến 28/02/2027; các bộ phận báo cáo tiến độ trước 20/12/2026.',
 df9:'Tuần này tập trung cho kỳ thi. Tổ khảo thí rà soát danh sách phòng thi kết thúc học phần học kỳ I và gửi các khoa trước thứ Sáu; do thiếu phòng thi, cần hỏi Phòng Quản trị mượn thêm hội trường. Bộ phận văn bằng in phôi bằng tốt nghiệp đợt tháng 10 trong tuần, in xong đối chiếu tên với quyết định công nhận tốt nghiệp.',
 df10:'Ban giám hiệu đề nghị Phòng Đào tạo xây dựng kế hoạch đào tạo năm học 2026–2027, trình trước ngày 15/12/2026, đồng thời tổng hợp nhu cầu mở lớp học phần học kỳ hè từ các khoa.',
 df11:'Phòng Đào tạo họp với các khoa về thời khóa biểu học kỳ II. Các khoa thống nhất chốt lịch giảng dạy trước 05/12; hai khoa còn thiếu giảng viên thỉnh giảng sẽ gửi danh sách dự kiến trước, bổ sung lịch sau. Phòng gửi bản dự thảo thời khóa biểu để các khoa góp ý qua email trong vòng một tuần.',
 df5:'Trưởng phòng nhắc việc trong nhóm chat của Phòng: Tổ khảo thí lập danh sách sinh viên thi lại học kỳ I, gửi các khoa trước 10/12; mọi người cập nhật tiến độ trên hệ thống.',
 tf1:'Trưởng phòng đề nghị kiểm tra dữ liệu điểm học kỳ I trên hệ thống trước khi công bố, đối chiếu với bảng điểm các khoa gửi và báo lại chỗ sai trước 15/12.',
 df6:'Văn phòng Ban giám hiệu đề nghị Phòng Đào tạo lập lịch bảo vệ khóa luận tốt nghiệp đợt tháng 1/2027, gửi Ban giám hiệu trước 20/12/2026, và thông báo lịch cho sinh viên, giảng viên hướng dẫn chậm nhất 2 tuần trước ngày bảo vệ.',
 df7:'Việc tuần 49 của Tổ khảo thí: in đề thi học kỳ I xong trước 8/12, phân công cán bộ coi thi theo lịch thi, kiểm tra phòng máy thi trực tuyến; Mai gửi lịch thi đã chốt cho cả tổ.'};
/* Việc AI trích ra từ từng tệp gốc mẫu (blackbox AI_EXTRACT dùng), kèm đoạn trích đúng chỗ trong tệp.
   Có cả việc đã có trên bảng phân công: AI vẫn tìm thấy nhưng app bỏ qua vì trùng. Bản thật: AI đọc tệp rồi trích. */
const MOCK_EXTRACT={
 df14:[['Trực fanpage tư vấn tuyển sinh văn bằng 2',{page:1,text:'1. Trực fanpage, trả lời tin nhắn trong ngày.'}],
  ['Trực bàn tư vấn tại sảnh A sáng thứ Bảy',{page:1,text:'2. Trực bàn tư vấn tại sảnh A các buổi sáng thứ Bảy.'}],
  ['Tổng hợp câu hỏi thường gặp gửi Phòng Đào tạo',{page:1,text:'3. Tổng hợp câu hỏi thường gặp gửi Phòng Đào tạo cuối mỗi tuần.'}]],
 df1:[['Cập nhật thời khóa biểu học kỳ II lên cổng thông tin',{page:1,text:'1. Cập nhật thời khóa biểu học kỳ II lên cổng thông tin sau khi các khoa chốt lịch.'}],
  ['Gửi thông báo đăng ký học phần học kỳ II cho sinh viên',{page:2,text:'2. Gửi thông báo đăng ký học phần học kỳ II cho toàn bộ sinh viên.'}],
  ['Báo cáo tình hình học vụ tháng 11',{page:2,text:'3. Hoàn thành báo cáo tình hình học vụ tháng 11 gửi Ban giám hiệu.'}],
  ['Gửi kết luận giao ban tuần 48 cho các tổ thuộc Phòng',{page:2,text:'Nơi nhận: Ban giám hiệu (để báo cáo); các tổ thuộc Phòng; lưu VT.'}]],
 df2:[['Phân công người cập nhật thời khóa biểu học kỳ II lên cổng thông tin',{sheet:'Phân công',range:'B2:D2',text:'Cập nhật thời khóa biểu học kỳ II lên cổng thông tin · Chờ phân công'}],
  ['Gửi thông báo đăng ký học phần học kỳ II cho sinh viên',{sheet:'Phân công',range:'B3:D3',text:'Gửi thông báo đăng ký học phần học kỳ II · Tổ học vụ · 02/12/2026'}]],
 df3:[['Tổng hợp danh sách sinh viên đủ điều kiện xét tốt nghiệp đợt tháng 12',{start:'00:00:14',end:'00:00:23',text:'Tổng hợp danh sách sinh viên đủ điều kiện xét tốt nghiệp đợt tháng 12 để trình hội đồng.'}],
  ['Xử lý dứt điểm đơn xin miễn học phần tồn đọng',{start:'00:00:42',end:'00:00:51',text:'Việc thứ hai. Đơn xin miễn học phần đang tồn khá nhiều, cần xử lý dứt điểm trong tuần tới.'}],
  ['Tổng hợp góp ý của các khoa về lịch thi học kỳ I',{start:'00:01:15',end:'00:01:22',text:'Thứ Tư tuần sau các khoa phản hồi, em tổng hợp rồi trình chị.'}],
  ['Gửi thư nhắc các khoa chậm xác nhận bảng điểm đơn miễn học phần',{start:'00:00:59',end:'00:01:07',text:'Khoa nào chậm thì gửi thư nhắc, mình không chờ mãi được.'}]],
 df4:[['Rà soát đề cương học phần còn thiếu',{page:1,text:'- Rà soát các đề cương học phần còn thiếu, đề nghị các khoa bổ sung.'}],
  ['Lập kế hoạch tổ chức thi kết thúc học phần học kỳ I',{page:1,text:'- Lập kế hoạch tổ chức thi kết thúc học phần học kỳ I.'}],
  ['Chuẩn bị hồ sơ kiểm định chương trình đào tạo',{page:1,text:'- Chuẩn bị hồ sơ phục vụ kiểm định chương trình đào tạo.'}],
  ['Nhắc các khoa nộp đề cương học phần bổ sung trước 15/12/2026',{page:1,text:'Hạn nộp đề cương học phần bổ sung về Phòng: trước ngày 15/12/2026.'}]],
 df8:[['Đăng thông báo tuyển sinh văn bằng 2 đợt 1 năm 2027 trên cổng thông tin',{page:1,text:'1. Xây dựng và đăng thông báo tuyển sinh văn bằng 2 đợt 1 năm 2027 trên cổng thông tin.'}],
  ['Chuẩn bị biểu mẫu hồ sơ và hướng dẫn nộp hồ sơ trực tuyến văn bằng 2',{page:1,text:'2. Chuẩn bị biểu mẫu hồ sơ đăng ký xét tuyển và hướng dẫn nộp hồ sơ trực tuyến.'}],
  ['Tổng hợp số liệu tuyển sinh văn bằng 2 năm 2026',{page:2,text:'3. Tổng hợp số liệu tuyển sinh văn bằng 2 năm 2026 để làm căn cứ xác định chỉ tiêu.'}],
  ['Báo cáo tiến độ chuẩn bị tuyển sinh văn bằng 2 trước 20/12/2026',{page:2,text:'Các tổ, bộ phận liên quan chủ động phối hợp, báo cáo tiến độ về Phòng trước ngày 20/12/2026.'}]],
 df9:[['Rà soát danh sách phòng thi kết thúc học phần học kỳ I',{start:'00:00:10',end:'00:00:20',text:'Tổ khảo thí rà soát danh sách phòng thi kết thúc học phần học kỳ I, gửi các khoa trước thứ Sáu.'}],
  ['Mượn thêm hội trường của Phòng Quản trị làm phòng thi',{start:'00:00:25',end:'00:00:33',text:'Phòng thi năm nay thiếu, nhớ hỏi Phòng Quản trị mượn thêm hội trường.'}],
  ['In phôi bằng tốt nghiệp đợt tháng 10',{start:'00:00:33',end:'00:00:41',text:'Bộ phận văn bằng hoàn thành in phôi bằng tốt nghiệp đợt tháng 10.'},{start:'00:00:46',end:'00:00:52',text:'In xong thì đối chiếu lại tên với quyết định công nhận tốt nghiệp.'}]],
 df10:[['Xây dựng kế hoạch đào tạo năm học 2026–2027',{page:1,text:'1. Xây dựng kế hoạch đào tạo năm học 2026–2027, trình Ban giám hiệu trước ngày 15/12/2026.'}],
  ['Tổng hợp nhu cầu mở lớp học phần học kỳ hè',{page:1,text:'2. Tổng hợp nhu cầu mở lớp học phần học kỳ hè từ các khoa.'}]],
 df5:[['Lập danh sách sinh viên thi lại học kỳ I',{box:[2.5,23,83,17],text:'Tổ khảo thí lập danh sách sinh viên thi lại học kỳ I, gửi các khoa trước ngày 10/12.'}],
  ['Nhắc cả phòng cập nhật tiến độ trên hệ thống',{box:[2.5,41,83,12],text:'Mọi người nhớ cập nhật tiến độ trên hệ thống.'}]],
 df6:[['Lập lịch bảo vệ khóa luận tốt nghiệp đợt tháng 1/2027',{box:[3.5,37.5,93,13],text:'Đề nghị Phòng lập lịch bảo vệ khóa luận tốt nghiệp đợt tháng 1/2027, gửi Ban giám hiệu trước ngày 20/12/2026.'}],
  ['Thông báo lịch bảo vệ khóa luận cho sinh viên và giảng viên hướng dẫn',{box:[3.5,51.5,93,13],text:'Đồng thời thông báo lịch cho sinh viên và giảng viên hướng dẫn chậm nhất 2 tuần trước ngày bảo vệ.'}]],
 df7:[['In đề thi kết thúc học phần học kỳ I',{box:[4,19.5,82,12],text:'1. In đề thi HK I – xong trước 8/12'}],
  ['Phân công cán bộ coi thi học kỳ I',{box:[4,33.5,82,12],text:'2. Phân công CB coi thi (theo lịch thi)'}],
  ['Kiểm tra phòng máy thi trực tuyến',{box:[4,47.5,82,12],text:'3. Kiểm tra phòng máy thi trực tuyến'}],
  ['Gửi lịch thi học kỳ I đã chốt cho Tổ khảo thí',{box:[4,61.5,82,12],text:'→ Mai gửi lịch thi chốt cho cả tổ'}]],
 tf1:[['Kiểm tra dữ liệu điểm học kỳ I trước khi công bố',{box:[2.5,12,83,17],text:'Khoa ơi, trước khi công bố điểm học kỳ I em kiểm tra giúp chị dữ liệu trên hệ thống nhé.'}],
  ['Báo lại các chỗ sai lệch điểm học kỳ I trước 15/12',{box:[2.5,30,83,17],text:'Đối chiếu với bảng điểm các khoa gửi, chỗ nào sai báo lại chị trước ngày 15/12.'}]],
 df11:[['Chốt lịch giảng dạy học kỳ II với các khoa',{start:'00:00:07',end:'00:00:15',text:'Các khoa thống nhất chốt lịch giảng dạy học kỳ II trước ngày 05/12.'}],
  ['Nhận danh sách giảng viên thỉnh giảng dự kiến từ hai khoa',{start:'00:00:22',end:'00:00:29',text:'Hai khoa đó gửi danh sách giảng viên dự kiến trước, lịch cụ thể bổ sung sau.'}],
  ['Gửi dự thảo thời khóa biểu học kỳ II cho các khoa góp ý',{start:'00:00:29',end:'00:00:36',text:'Phòng Đào tạo gửi bản dự thảo thời khóa biểu cho các khoa góp ý.'}]]};
/**
 * AI cục bộ (backend để trống, coi như hộp đen). Giao diện chỉ gọi hai thứ:
 *  available       có kết nối được AI cục bộ không
 *  transcribe(file) trả về Promise<chuỗi transcript, mỗi dòng có mốc [hh:mm:ss]>
 * Bản demo: giả lập chờ vài giây rồi trả transcript mẫu.
 */
/* AI trích việc (blackbox): nhận chữ đọc được của các tệp gốc [{src, file, text, custom}], trả về các việc đề xuất {title, cites:[{src, file, …vị trí, text}]}.
   Bản mẫu: tệp mẫu lấy danh sách viết sẵn (MOCK_EXTRACT); tệp khác / transcript tự dán thì lấy các câu giao việc (đề nghị, cần, gửi, lập…). Backend thật thay hàm extract. */
const AI_EXTRACT={
  available:true,
  extract:materials=>new Promise((resolve,reject)=>{
    if(!AI_EXTRACT.available)return reject(new Error('offline'));
    const out=[],verb=/(đề nghị|cần|gửi|lập|rà soát|tổng hợp|báo cáo|chuẩn bị|hoàn thành|thông báo|kiểm tra|xây dựng|phân công|in )/i;
    materials.forEach(m=>{
      if(!m.custom&&MOCK_EXTRACT[m.file.id]){MOCK_EXTRACT[m.file.id].forEach(([title,...cites])=>out.push({title,cites:cites.map(c=>({src:m.src.id,file:m.file.id,...c}))}));return}
      m.text.split('\n').forEach(line=>{const time=/^\[(\d{1,2}:\d{2}(?::\d{2})?)\]/.exec(line);
        const text=line.replace(/^\[[\d:]+\]\s*/,'').replace(/^[^\s:]+(\s[^\s:]+){0,3}:\s+/,'').trim();
        if(text.length<20||text.endsWith('?')||!verb.test(text))return;
        let title=text.replace(/^(\d+[.)]|[-•→])\s*/,'').replace(/^(đề nghị|cần)\s+/i,'').replace(/[.;:]$/,'');
        title=title[0].toUpperCase()+title.slice(1);
        out.push({title:title.length>90?title.slice(0,87).replace(/\s+\S*$/,'')+'…':title,cites:[{src:m.src.id,file:m.file.id,...(time?{start:time[1].padStart(8,'00:'),end:time[1].padStart(8,'00:')}:{page:1}),text}]})})});
    setTimeout(()=>resolve(out),2200)}),
  /* tạo việc theo yêu cầu của người dùng, nguồn là tài liệu cần xử lí (vd "Dịch sang tiếng Anh").
     Bản mẫu: mỗi dòng / mỗi ý (cách bằng dấu ;) của yêu cầu thành một việc, kèm tên nguồn. Bản thật: AI đọc tệp và yêu cầu rồi chia việc. */
  fromRequest:(materials,request,subject)=>new Promise((resolve,reject)=>{
    if(!AI_EXTRACT.available)return reject(new Error('offline'));
    const out=request.split(/\n|;/).map(x=>x.replace(/^(\d+[.)]|[-•→])\s*/,'').replace(/[.;:]+$/,'').trim()).filter(Boolean).map(x=>{
      const title=x[0].toUpperCase()+x.slice(1)+': '+subject;
      return {title:title.length>110?title.slice(0,107).replace(/\s+\S*$/,'')+'…':title,cites:[]}});
    setTimeout(()=>resolve(out),2200)})
};
/* AI tóm tắt nguồn (blackbox): nhận chữ đọc được từ các tệp gốc [{id, name, text, custom}], trả về đoạn tóm tắt (HTML), mỗi tệp một đoạn.
   Bản mẫu: tệp mẫu lấy bản tóm tắt viết sẵn (MOCK_SUMMARY); tệp khác / transcript người dùng tự dán thì lọc ra các câu có nội dung. Backend thật thay hàm summarize. */
const AI_SUMMARY={
  available:true,
  summarize:materials=>new Promise((resolve,reject)=>{
    if(!AI_SUMMARY.available)return reject(new Error('offline'));
    const skip=/^(kính gửi|trân trọng|nơi nhận|chào|rồi,|dạ|vâng|mọi người ổn định|vậy thôi|thống nhất vậy|còn gì nữa)|cảm ơn|·/i;
    const gist=t=>t.split('\n').map(x=>x.replace(/^\[[\d:]+\]\s*/,'').replace(/^(\d+[.)]|[-•→])\s*/,'').replace(/^[^\s:]+(\s[^\s:]+){0,3}:\s+/,'').trim()).filter(x=>!x.startsWith('('))
      .filter(x=>x.length>25&&x!==x.toUpperCase()&&!/^[IVX]+\.\s/.test(x)&&!skip.test(x)&&!x.endsWith('?')).slice(0,4)
      .map(x=>/[.!]$/.test(x)?x:x+'.').join(' ');
    const paras=materials.map(m=>(!m.custom&&MOCK_SUMMARY[m.id])||gist(m.text)).filter(Boolean);
    const body=paras.length?paras.map(x=>`<p>${esc(x)}</p>`).join(''):`<p>Các tệp gốc (${materials.map(m=>esc(m.name)).join(', ')}) chưa có nội dung chữ để tóm tắt.</p>`;
    setTimeout(()=>resolve(body),2400)})
};
const LOCAL_AI={
  available:true,
  transcribe:file=>new Promise((resolve,reject)=>{
    if(!LOCAL_AI.available)return reject(new Error('offline'));
    setTimeout(()=>resolve(`[00:00:05] Hôm nay mình bàn các việc chuẩn bị cho học kỳ tới.\n[00:01:40] Đề nghị bộ phận khảo thí rà soát lịch thi và gửi các khoa trước thứ Sáu.\n[00:03:05] Văn phòng tổng hợp ý kiến, báo cáo Trưởng phòng vào đầu tuần sau.`),2500)})
};
