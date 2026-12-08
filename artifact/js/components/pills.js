/* Nhãn trạng thái (pill) của việc, nguồn, tổ hợp */

const pill=t=>`<span class="pill s-${stOf(t)}">${LBL[stOf(t)]}</span>`;
const statusPill=code=>{const [,l,c]=SRC_STS.find(([k])=>k===code);return `<span class="pill ${c}">${l}</span>`};
const srcPill=x=>statusPill(srcStatus(x));
const groupPill=g=>statusPill(groupStatus(g));
