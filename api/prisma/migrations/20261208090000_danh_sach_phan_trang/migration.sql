-- Danh sách phân trang ở máy chủ (api/src/common/list-page.ts): tìm không phân biệt dấu, xếp chữ kiểu tiếng Việt.
-- unaccent: bỏ dấu (cả đ → d) khi tìm, lọc chữ.
CREATE EXTENSION IF NOT EXISTS unaccent;

-- vi_list: xếp như localeCompare('vi', { numeric: true, sensitivity: 'base' }) của trình duyệt: thứ tự chữ tiếng Việt, số trong chữ theo giá trị, không phân biệt hoa thường, dấu.
CREATE COLLATION IF NOT EXISTS "vi_list" (provider = icu, locale = 'vi-u-kn-ks-level1', deterministic = false);
