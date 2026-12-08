/* Biểu đồ tròn: tỉ lệ việc theo trạng thái */

function donut(parts,total,center=total,sub='việc',label='Biểu đồ tròn tỉ lệ công việc theo trạng thái'){
  const r=58,C=2*Math.PI*r;let off=0;
  const segs=parts.map(p=>{const len=total?p.n/total*C:0;const g=len>4?2:0;const s=`<circle${p.k!=null?` data-hk="${esc(p.k)}"`:''} r="${r}" cx="80" cy="80" fill="none" style="stroke:${p.c}" stroke-width="26" stroke-dasharray="${Math.max(len-g,0)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 80 80)"/>`;off+=len;return s}).join('');
  return `<svg viewBox="0 0 160 160" class="donut" role="img" aria-label="${label}">${total?segs:`<circle r="${r}" cx="80" cy="80" fill="none" style="stroke:var(--line)" stroke-width="26"/>`}<text x="80" y="82" text-anchor="middle" class="dn">${center}</text><text x="80" y="102" text-anchor="middle" class="dl">${sub}</text></svg>`;
}
