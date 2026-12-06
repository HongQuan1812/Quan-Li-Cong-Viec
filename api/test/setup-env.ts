/* Chạy trước mỗi tệp test: nạp .env.dev, như lúc chạy thật. */
import 'reflect-metadata';
import { loadDevEnvFile } from '../src/config/env-file';

loadDevEnvFile();
// Mặc định dùng bản giả (đăng nhập thử), không phụ thuộc .env.dev của máy đang chạy
process.env['ENABLE_DEMO_APIS'] = 'true';
process.env['ALWAYS_REAL_APIS'] = '';
