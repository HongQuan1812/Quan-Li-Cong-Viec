/* Các trang của ứng dụng. Thêm trang mới ở đây (bước Khung trang thêm thanh menu, kiểm tra đăng nhập). */
import { createBrowserRouter } from 'react-router';
import { HomePage } from '../pages/home/HomePage';

export const router = createBrowserRouter([{ path: '/', element: <HomePage /> }]);
