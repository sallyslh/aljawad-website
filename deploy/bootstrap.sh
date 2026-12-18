#!/bin/bash
# Paste this into "User data" when launching an Amazon Linux 2023 EC2 instance.
# Change BRANCH if you pushed the changes to another branch.
set -ex
BRANCH="${BRANCH:-main}"
dnf install -y docker git
systemctl enable --now docker
mkdir -p /usr/local/lib/docker/cli-plugins
curl -SL https://github.com/docker/compose/releases/download/v2.29.7/docker-compose-linux-x86_64 -o /usr/local/lib/docker/cli-plugins/docker-compose
chmod +x /usr/local/lib/docker/cli-plugins/docker-compose
# 2 GB swap so the website build fits on a small machine
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
cd /opt && git clone -b "$BRANCH" https://github.com/sallyslh/aljawad-website.git app
cd app/deploy
cat > .env <<EOF
POSTGRES_PASSWORD=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24)
JWT_SECRET=$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 48)
OPENAI_API_KEY=
EOF
docker compose up -d --build
