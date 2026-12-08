/* Quyền: danh sách quyền, vai trò mặc định, và hàm kiểm tra quyền theo vai trò trong nhóm */

/* quyền trong nhóm: nhóm tự đặt vai trò, mỗi vai trò chọn các quyền dưới đây [mã, tên, mô tả] */
const PERMS=[
 ['manage','Quản lí nhóm',['Bỏ người khỏi nhóm (trừ chủ nhóm); đổi vai trò của từng người','Đổi tên nhóm; đặt nhóm công khai hoặc riêng tư, duyệt vào, ra nhóm','Làm được mọi thứ của quyền Mời thành viên, Duyệt thành viên','Luôn xem được thành viên và thông tin thành viên đã cung cấp']],
 ['invite','Mời thành viên',['Mời người khác vào nhóm bằng địa chỉ Gmail; người được mời nhận lời, điền thông tin nhóm yêu cầu rồi mới vào','Nhóm duyệt khi vào: người được mời vẫn phải chờ duyệt, trừ khi người mời có quyền Duyệt thành viên','Hủy lời mời mình đã gửi']],
 ['approveMembers','Duyệt thành viên',['Duyệt, từ chối yêu cầu tham gia, rời nhóm (khi nhóm bật xét duyệt)','Xem thông tin người yêu cầu tham gia đã điền','Hủy mọi lời mời đang chờ']],
 ['viewMembers','Xem thành viên',['Vào thẻ Thành viên: danh sách thành viên, vai trò của từng người','Xuất danh sách thành viên ra Excel','Xem khung Công việc theo thành viên: số việc của mọi người trong nhóm theo thời gian (chỉ là số liệu; mở được việc nào vẫn theo quyền Xem mọi việc)','Có quyền Quản lí nhóm thì luôn xem được']],
 ['viewInfo','Xem thông tin thành viên',['Xem thông tin từng người đã cung cấp cho nhóm (SĐT, CCCD, tệp…): nút Xem thông tin ở thẻ Thành viên, chỉ xem','Thấy cột Thông tin (Đủ / Thiếu) để biết ai còn thiếu','Xuất Excel danh sách thành viên kèm thông tin đã cung cấp','Cần thêm quyền Xem thành viên để vào thẻ Thành viên','Có quyền Quản lí nhóm thì luôn xem được','Thông tin của chính mình thì luôn xem, điền được; thông tin của người khác không ai sửa được']],
 ['settings','Sửa thiết lập',['Sửa mọi thứ ở thẻ Thiết lập: tạo, sửa, xóa vai trò và chọn quyền cho từng vai trò; thêm, sửa, bỏ thông tin thành viên phải cung cấp','Không có quyền này thì chỉ xem thẻ Thiết lập']],
 ['seeAll','Xem mọi việc',['Thấy và mở được mọi việc của nhóm, kể cả việc đang Chờ duyệt (chỉ xem, không duyệt)','Không có quyền này thì chỉ thấy việc mình làm, mình theo dõi hoặc mình thêm']],
 ['create','Thêm việc',['Thêm việc mới bằng tay, hoặc dùng AI trích việc từ nguồn: việc được giao trong nguồn, hoặc việc làm trên nguồn theo yêu cầu','Chỉ có quyền này: việc thêm vào phải chờ người khác duyệt; chưa chọn được người làm, hạn chót','Có cả quyền Duyệt và giao việc: tự chọn người làm, hạn chót và giao ngay','Muốn gắn nguồn vào việc thì cần thêm quyền Xem nguồn']],
 ['approve','Duyệt và giao việc',['Duyệt việc đang Chờ duyệt (cả việc về Chờ duyệt vì có người rời nhóm): chọn người làm, người theo dõi, hạn chót rồi giao','Sửa việc đang Chờ duyệt; đổi người làm của việc đã giao','Xóa việc do người khác thêm; thêm, bớt đoạn trích nguồn gắn với việc']],
 ['viewSources','Xem nguồn',['Vào trang Kho nguồn của nhóm và trang Nguồn của tôi','Mở xem nguồn, tổ hợp và tệp gốc','Gắn nguồn, tổ hợp có sẵn vào việc (không tạo nguồn mới)']],
 ['editSources','Thêm, sửa nguồn',['Làm được mọi thứ của quyền Xem nguồn','Thêm, sửa, xóa nguồn và tổ hợp','Dùng AI tóm tắt nguồn; sửa, xóa transcript (lời nói chép thành chữ)','Tạo nguồn, tổ hợp mới ngay lúc đang thêm việc','Chia sẻ cho nhóm khác cần thêm quyền Chia sẻ nguồn']],
 ['shareSources','Chia sẻ nguồn',['Làm được mọi thứ của quyền Xem nguồn','Chọn nhóm khác được xem, trích dẫn nguồn và tổ hợp của nhóm','Nhóm được chia sẻ chỉ xem, trích dẫn vào việc; không sửa, xóa, chia sẻ tiếp được']],
 ['postNews','Đăng tin',['Viết tin ở thẻ Tin tức, kèm ảnh, PDF, Word, Excel, ghi âm; tệp hiện ngay trên tin','Sửa, xóa tin của mình','Đọc tin, thả cảm xúc không cần quyền: ai trong nhóm cũng làm được']],
 ['manageNews','Quản lí tin',['Xóa tin của người khác (tin sai, tin cũ)','Không sửa được tin của người khác']]];
/* chia quyền thành từng mục cho dễ đọc ở form vai trò [tên mục, các mã quyền] */
const PERM_GROUPS=[['Nhóm',['manage','invite','approveMembers','viewMembers','viewInfo','settings']],['Công việc',['seeAll','create','approve']],['Nguồn',['viewSources','editSources','shareSources']],['Tin tức',['postNews','manageNews']]];
const ALL_PERMS=PERMS.map(p=>p[0]);
/* vai trò sẵn có của nhóm mới; nhóm sửa, thêm, xóa tùy ý */
const defaultRoles=()=>[{id:'r1',name:'Trưởng nhóm',perms:[...ALL_PERMS]},{id:'r2',name:'Thành viên',perms:['invite','viewMembers','create','postNews']}];
/* các quyền dưới đây xét quyền của vai trò mình trong nhóm được truyền vào (PERMS); bỏ trống là nhóm đang chọn */
const has=(p,team=ui.team)=>!!roleIn(team)?.perms.includes(p);
const seeAll=team=>has('seeAll',team);
const canApprove=team=>has('approve',team);
/* thêm việc mới (không có quyền duyệt thì việc vào Chờ duyệt) */
const canCreate=team=>has('create',team);
const canDeleteTask=t=>canApprove(t.team)||(!t.ai&&t.by===ui.me);
const canSources=team=>has('viewSources',team)||has('editSources',team)||has('shareSources',team);
/* thêm, sửa, xóa nguồn và tổ hợp (chia sẻ là quyền riêng: canShareItem) */
const canEditSources=team=>has('editSources',team);
/* nút Thêm nguồn / Thêm tổ hợp: Nguồn của tôi thì có ít nhất một nhóm được thêm */
const canAddSources=()=>ui.scope==='all'?myTeams().some(T=>canEditSources(T.id)):canEditSources();
/* thêm, bớt thành viên, đổi vai trò của từng người, đổi tên nhóm */
const canManageTeam=team=>has('manage',team);
/* chủ nhóm: mặc định là người tạo, chủ nhóm chuyển được cho thành viên khác */
const teamOwner=T=>T?.owner||T?.by;
const isOwner=(team,u=ui.me)=>{const T=teamOf(team??ui.team);return !!T&&teamOwner(T)===u};
/* xóa nhóm, chuyển chủ nhóm: chỉ chủ nhóm, không theo vai trò */
const canDeleteTeam=team=>isOwner(team);
/* mời người khác vào nhóm: quyền Mời thành viên, hoặc Quản lí nhóm */
const canInvite=team=>!isPersonal(team??ui.team)&&(has('invite',team)||canManageTeam(team));
/* duyệt yêu cầu vào, rời nhóm; hủy mọi lời mời: quyền Duyệt thành viên, hoặc Quản lí nhóm · @param u  người cần xét (mặc định: mình) */
const canApproveMembers=(team,u=ui.me)=>{const r=roleIn(team??ui.team,u);return !!r&&(r.perms.includes('approveMembers')||r.perms.includes('manage'))};
/* thẻ Thành viên (danh sách, khung Công việc theo thành viên): quyền Xem thành viên, hoặc Quản lí nhóm */
const canViewMembers=team=>has('viewMembers',team)||canManageTeam(team);
/* thẻ Thành viên hiện khi xem được thành viên, hoặc mời, duyệt được người vào nhóm */
const canMembersTab=team=>canViewMembers(team)||canInvite(team)||canApproveMembers(team);
/* xem thông tin thành viên đã cung cấp cho nhóm (SĐT, CCCD…): quyền Xem thông tin thành viên, hoặc Quản lí nhóm */
const canViewInfo=team=>has('viewInfo',team)||canManageTeam(team);
/* sửa thẻ Thiết lập (vai trò, thông tin thành viên phải cung cấp): quyền Sửa thiết lập; không có thì chỉ xem */
const canEditSettings=team=>has('settings',team);
/* thêm, xóa đoạn trích của việc: việc chưa hoàn thành; người duyệt, người theo dõi hoặc người tạo việc */
const canEditCites=t=>t.status!=='done'&&(canApprove(t.team)||(!pendingRegive(t)&&(t.fol===ui.me||(!t.ai&&t.by===ui.me))));
const isDoer=t=>(t.doers||[]).includes(ui.me);
/* ca của một đầu việc (trực, xét TOEIC…): cả nhóm cùng xem để đăng kí, biết ai trực */
const canSee=t=>isMember(t.team)&&(seeAll(t.team)||!!t.regs||isDoer(t)||t.fol===ui.me||(t.status==='proposed'&&(canApprove(t.team)||(!t.ai&&t.by===ui.me))));
/* Việc của tôi: việc mình thực hiện, theo dõi, chờ mình duyệt, hoặc việc đang mở đăng kí mình đã đăng kí / đã đọc, ở mọi nhóm */
const isMine=t=>isMember(t.team)&&(isDoer(t)||t.fol===ui.me||(t.status==='signup'&&hasRead(t))||(t.status==='proposed'&&(canApprove(t.team)||(!t.ai&&t.by===ui.me))));
/* được xem trang Kho nguồn / Nguồn của tôi không */
const canKho=()=>ui.scope==='all'?anySources():canSources();
/* dòng phụ dưới tên nguồn / tổ hợp do nhóm khác chia sẻ */
/* Nguồn của tôi: ghi nhóm sở hữu (và nhóm được chia sẻ); trong một nhóm: chỉ ghi khi nhóm khác chia sẻ */
const sharedFrom=x=>ui.scope==='all'?`<div class="subLine">Nhóm ${esc(teamLabel(x.team)||'—')}${(x.shared||[]).length?' · chia sẻ cho '+x.shared.map(id=>esc(teamOf(id)?.name||'')).join(', '):''}</div>`:x.team!==ui.team?`<div class="subLine sharedTag">Nhóm ${esc(teamLabel(x.team)||'khác')} chia sẻ</div>`:'';
/* nguồn / tổ hợp thuộc nhóm đang chọn (sửa, xóa, chia sẻ được); nhóm được chia sẻ chỉ xem và trích việc */
const ownsItem=x=>!!x&&(ui.scope==='all'?isMember(x.team)&&canSources(x.team):x.team===ui.team);
/* sửa, xóa, chia sẻ được nguồn / tổ hợp: của nhóm mình và có quyền Thêm, sửa nguồn ở nhóm đó */
const canEditItem=x=>ownsItem(x)&&canEditSources(x.team);
/* chia sẻ nguồn / tổ hợp cho nhóm khác: nguồn của nhóm mình, quyền Chia sẻ nguồn ở nhóm đó */
const canShareItem=x=>ownsItem(x)&&has('shareSources',x.team);
/* vai trò có quyền Quản lí nhóm không */
const isManagerRole=(T,roleId)=>!!T.roles.find(r=>r.id===roleId)?.perms.includes('manage');
/* nhóm còn người quản lí khác ngoài người này không (nhóm luôn phải có ít nhất một người quản lí) */
const otherManager=(T,u)=>T.members.some(m=>m.user!==u&&isManagerRole(T,m.role));

/* Lí do chặn (người có quyền vẫn thấy nút, nút khóa kèm lí do); '' là làm được */
/** Rời nhóm: chủ nhóm, người quản lí cuối cùng không rời được. @param T nhóm · @param u người rời */
const leaveTeamBlock=(T,u)=>u===teamOwner(T)?(u===ui.me?'Bạn là chủ nhóm. Chuyển chủ nhóm cho người khác trước':nm(u)+' là chủ nhóm'):isManagerRole(T,T.members.find(m=>m.user===u)?.role)&&!otherManager(T,u)?(u===ui.me?'Bạn là người quản lí cuối cùng. Giao quyền Quản lí nhóm cho người khác trước':nm(u)+' là người quản lí cuối cùng'):'';
/** Bỏ khỏi nhóm: cùng điều kiện với rời nhóm. */
const removeMemberBlock=(T,u)=>u===teamOwner(T)?'Không bỏ được chủ nhóm':isManagerRole(T,T.members.find(m=>m.user===u)?.role)&&!otherManager(T,u)?'Không bỏ được người quản lí cuối cùng':'';
/** Xóa vai trò: còn người giữ, hoặc là vai trò cuối cùng. @param T nhóm · @param r vai trò */
const removeRoleBlock=(T,r)=>{const n=T.members.filter(m=>m.role===r.id).length;return n?'Còn '+n+' người giữ vai trò này':T.roles.length===1?'Nhóm phải còn ít nhất một vai trò':''};
/** Bỏ Admin ứng dụng: phải còn ít nhất một Admin. */
const removeAdminBlock=u=>isAppAdmin(u)&&db.admins.length===1?'Ứng dụng phải còn ít nhất một Admin':'';
