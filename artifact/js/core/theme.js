/* Giao diện sáng / tối: áp dụng, nhớ lựa chọn */

const setTheme=m=>{if(m==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=m;try{localStorage.setItem(KEY+'-theme',m)}catch(e){}};
let savedTheme='auto';
try{savedTheme=localStorage.getItem(KEY+'-theme')||'auto'}catch(e){}
setTheme(['light','dark'].includes(savedTheme)?savedTheme:'auto');

// chọn giao diện ở trang Giao diện
document.addEventListener('change',e=>{if(e.target.name==='theme'){setTheme(e.target.value);render()}});
