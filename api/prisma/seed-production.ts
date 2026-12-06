/* Seed bản thật: dữ liệu bắt buộc phải có (vd Admin đầu tiên). Không xóa dữ liệu nào, chạy lại vẫn an toàn.
   Container bản thật tự chạy mỗi lần bật / restart (api/Dockerfile). Chưa có bảng nào nên chưa làm gì. */
import { loadDevEnvFile } from '../src/config/env-file';

loadDevEnvFile();
console.log('Seed bản thật: chưa có dữ liệu bắt buộc nào.');
