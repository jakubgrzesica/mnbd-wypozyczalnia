#!/usr/bin/env bash
# Deploys the last commit to the Azure VM. Usage: bash infra/ansible/deploy.sh [extra ansible-playbook args]
set -euo pipefail

cd "$(dirname "$0")"
ROOT="$(git rev-parse --show-toplevel)"
KEY="${SSH_KEY:-$HOME/.ssh/mnbd_azure}"

# Windows paths for Docker Desktop when running from Git Bash
to_host() { if command -v cygpath >/dev/null; then cygpath -m "$1"; else echo "$1"; fi; }

mkdir -p .build
git -C "$ROOT" archive --format=tar.gz -o "$(pwd)/.build/app.tar.gz" HEAD
echo "Wdrażany commit: $(git -C "$ROOT" log -1 --format='%h %s')"

docker build -q -t mnbd-ansible . >/dev/null

MSYS_NO_PATHCONV=1 docker run --rm \
  -v "$(to_host "$(pwd)"):/work" \
  -v "$(to_host "$KEY"):/tmp/deploy_key:ro" \
  mnbd-ansible \
  sh -c 'install -m 600 /tmp/deploy_key /root/.ssh/id && ansible-playbook site.yml "$@"' -- "$@"
