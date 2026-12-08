/* Nút ↻ tải lại một khung */

/**
 * Nút ↻ tải lại riêng một khung (như RefreshButton của app).
 * @param label  tên khung, vd "Quản lí công việc"
 * @returns      HTML nút tròn
 */
const refreshBtn=label=>`<button type="button" class="refresh" data-refresh aria-label="Tải lại ${label}" title="Tải lại ${label}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-9-9c2.5 0 4.9 1 6.7 2.7L21 8"/><path d="M21 3v5h-5"/></svg></button>`;

// bấm các nút của module này
onClick('refresh',(d,el,e)=>{el.disabled=true;el.classList.add('spinning');setTimeout(()=>{if(!pendingOps.length)db=load();render()},800);return false});
