import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { installTapPeek } from './lib/tapPeek';
import { applyThemeChoice, readThemeChoice } from './lib/theme';
import './styles/tokens.css';
import './styles/global.css';

// Áp giao diện sáng / tối đã chọn trên trình duyệt này ngay, trước khi vẽ trang
applyThemeChoice(readThemeChoice());

// Màn hình cảm ứng: chạm một lần để xem đủ khối bị cắt (thẻ Theo nhóm…)
installTapPeek();

// Vẽ ứng dụng vào <div id="root">
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
