#!/usr/bin/env bash
# Chuẩn bị máy Oracle Cloud (Ubuntu) lần đầu: cài Docker, mở cổng 80/443, tải mã nguồn.
#   bash setup-vm.sh git@github.com:<owner>/<repo>.git
set -euo pipefail

REPO_URL="${1:?Cách dùng: bash setup-vm.sh <địa chỉ git SSH của repo>}"

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
fi

# Ảnh Ubuntu của Oracle chặn mọi cổng trừ 22 bằng iptables; mở 80 (HTTP) và 443 (HTTPS, gồm HTTP/3).
for rule in "-p tcp --dport 80" "-p tcp --dport 443" "-p udp --dport 443"; do
  # shellcheck disable=SC2086
  sudo iptables -C INPUT $rule -j ACCEPT 2>/dev/null || sudo iptables -I INPUT 6 $rule -j ACCEPT
done
if command -v netfilter-persistent >/dev/null 2>&1; then
  sudo netfilter-persistent save
fi

if [ ! -d "$HOME/vendaria/.git" ]; then
  git clone "$REPO_URL" "$HOME/vendaria"
fi

cd "$HOME/vendaria/deploy"
[ -f .env ] || cp .env.example .env
[ -f server.env ] || cp server.env.example server.env
echo
echo "Xong. Tiếp theo:"
echo "  1. Đăng xuất rồi SSH lại (để dùng docker không cần sudo)."
echo "  2. Sửa ~/vendaria/deploy/.env và ~/vendaria/deploy/server.env."
echo "  3. cd ~/vendaria/deploy && docker compose up -d --build"
