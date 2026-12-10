#!/usr/bin/env bash
# Deploy bản thật bằng image đã build sẵn trên GHCR. Job deploy của .github/workflows/deploy.yml gọi tệp này trên máy đích.
#   1. sao lưu bằng chính chức năng Sao lưu của cổng (lệnh backup-before-update trong container api đang chạy):
#      database + uploads/ vào mọi nơi lưu kiểu "Thư mục trên máy chủ", giữ N bản, lịch sử ghi "Trước cập nhật"
#   2. kéo image mới
#   3. bật lại (api tự chạy migrate deploy → seed:production), chờ tới khi khỏe
#
# Biến cần có:
#   DEPLOY_TARGET  máy đích workflow đang deploy, vd dev-machine, prod-machine
#   DEPLOY_DIR  thư mục trên máy đích chứa .env.prod, chứng chỉ (TLS_CERT_DIR); không cần mã nguồn
#               (máy dev: chính thư mục repo đang làm, nên trùng container với pnpm prod:up).
#               Đặt trong tệp .env ở thư mục cài runner.
#   DEPLOY_DIR_<MÁY ĐÍCH>  không bắt buộc, vd DEPLOY_DIR_PROD_MACHINE: có thì dùng thay DEPLOY_DIR khi deploy lên máy đích đó.
#               Máy dev kiêm máy chủ (một runner gắn nhãn dev-machine, dev-machine-<số> và prod-machine):
#               DEPLOY_DIR = bản thử, DEPLOY_DIR_PROD_MACHINE = bản thật; .env.prod mỗi thư mục một STACK_NAME (staging, prod)
#               và cổng riêng, nên deploy bộ này không đụng bộ kia (README, mục Máy dev kiêm máy chủ)
#   API_IMAGE   vd ghcr.io/<chủ repo>/quan-li-cong-viec-api:<commit>
#   WEB_IMAGE   vd ghcr.io/<chủ repo>/quan-li-cong-viec-web:<commit>
# Tệp compose lấy từ mã nguồn của commit đang deploy (thư mục đang đứng); đường dẫn tương đối trong đó tính từ DEPLOY_DIR,
# riêng tệp lấy từ mã nguồn (docker/postgres/init) thì compose đọc theo SOURCE_DIR do tệp này đặt.
set -euo pipefail

# Git Bash trên Windows: không tự đổi các chuỗi bắt đầu bằng / thành đường dẫn Windows
export MSYS_NO_PATHCONV=1

# Thư mục deploy theo máy đích: prod-machine → DEPLOY_DIR_PROD_MACHINE nếu có; còn lại DEPLOY_DIR
target_dir_variable="DEPLOY_DIR_$(echo "${DEPLOY_TARGET:-}" | tr '[:lower:]-' '[:upper:]_')"
DEPLOY_DIR="${!target_dir_variable:-${DEPLOY_DIR:-}}"
: "${DEPLOY_DIR:?Chưa đặt $target_dir_variable hoặc DEPLOY_DIR (thêm dòng <tên biến>=<thư mục> vào tệp .env trong thư mục cài runner của máy này, rồi chạy lại runner)}"
echo "Deploy vào $DEPLOY_DIR"
: "${API_IMAGE:?Thiếu API_IMAGE}"
: "${WEB_IMAGE:?Thiếu WEB_IMAGE}"

# Git Bash trên Windows: pwd trả /d/..., docker cần D:/... nên đổi bằng cygpath (Linux không có cygpath, giữ nguyên)
native_path() {
  if command -v cygpath >/dev/null; then cygpath -m "$1"; else echo "$1"; fi
}

DEPLOY_DIR="$(native_path "$DEPLOY_DIR")"
# Mã nguồn của commit đang deploy (runner vừa tải về): compose lấy docker/postgres/init ở đây, không ở DEPLOY_DIR
SOURCE_DIR="$(native_path "$(pwd)")"
export SOURCE_DIR
COMPOSE_FILE_PATH="$SOURCE_DIR/docker-compose.prod.yml"
ENV_FILE="$DEPLOY_DIR/.env.prod"
BACKUP_COMMAND=dist/backups/backup-before-update.mjs

if [ ! -f "$ENV_FILE" ]; then
  echo "Không thấy $ENV_FILE" >&2
  exit 1
fi

compose() {
  docker compose -f "$COMPOSE_FILE_PATH" --project-directory "$DEPLOY_DIR" --env-file "$ENV_FILE" "$@"
}

# 1. Sao lưu trước khi đổi bản; lỗi thì dừng, không deploy
#    (lần deploy đầu chưa có container api, hoặc bản đang chạy chưa có lệnh này: bỏ qua)
#    Container api của đúng bộ này (STACK_NAME trong .env.prod), không phải bộ khác trên cùng máy
API_CONTAINER="$(compose ps -q --status running api 2>/dev/null || true)"
if [ -z "$API_CONTAINER" ]; then
  echo "Chưa có api đang chạy, bỏ qua sao lưu"
elif ! docker exec "$API_CONTAINER" test -f "$BACKUP_COMMAND"; then
  echo "Bản đang chạy chưa có lệnh sao lưu trước cập nhật, bỏ qua sao lưu"
else
  docker exec "$API_CONTAINER" node "$BACKUP_COMMAND"
fi

# 2. Kéo image mới
export API_IMAGE WEB_IMAGE
compose pull

# 3. Bật lại bằng image vừa kéo (không build), chờ api khỏe
compose up -d --no-build --wait --wait-timeout 300
compose ps

# Dọn image không còn tên (bản cũ bị thay)
docker image prune -f
