#!/bin/sh
# Tạo chứng chỉ HTTPS tự kí cho localhost (và các tên miền thêm), để chạy thử docker-compose.prod.yml trên máy mình.
# Trình duyệt sẽ cảnh báo "không an toàn": bấm tiếp tục. Máy chủ thật dùng chứng chỉ thật (vd Cloudflare), không dùng tệp này.
# Chạy từ thư mục gốc repo: sh docker/nginx/make-dev-cert.sh [tên miền thêm…]
#   vd máy khác trong LAN mở bằng địa chỉ nip.io: sh docker/nginx/make-dev-cert.sh 192.168.32.93.nip.io
set -e

CERT_DIR="$(dirname "$0")/certs"
mkdir -p "$CERT_DIR"

# Tên trong chứng chỉ: localhost, 127.0.0.1 và các tên miền thêm
ALT_NAMES="DNS:localhost,IP:127.0.0.1"
for name in "$@"; do
  ALT_NAMES="$ALT_NAMES,DNS:$name"
done

# MSYS_NO_PATHCONV: Git Bash trên Windows không đổi "/CN=…" thành đường dẫn
MSYS_NO_PATHCONV=1 openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
  -keyout "$CERT_DIR/privkey.pem" -out "$CERT_DIR/fullchain.pem" \
  -subj "/CN=localhost" -addext "subjectAltName=$ALT_NAMES"

echo "Đã tạo $CERT_DIR/fullchain.pem và $CERT_DIR/privkey.pem ($ALT_NAMES)"
