import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { applyThemeChoice, readThemeChoice } from './lib/theme';
import './styles/tokens.css';
import './styles/global.css';

// Áp giao diện sáng / tối đã chọn trên trình duyệt này ngay, trước khi vẽ trang
applyThemeChoice(readThemeChoice());

// Vẽ ứng dụng vào <div id="root">
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
