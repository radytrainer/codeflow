#!/bin/bash
# Runs on the server: server.sh release [domain] | admin <email> | backup | restore <file> | status
set -euo pipefail
umask 077
base=${CODEFLOW_HOME:-/opt/codeflow}
export PATH=$PATH:/snap/bin
env=$base/.env
root=$(cd "$(dirname "$0")/../.." && pwd -P)
bucket=$(cat $base/bucket)
dc() { docker compose --env-file $env -f "$root/docker-compose.yml" -f "$root/deploy/aws/docker-compose.yml" "$@"; }
get() { sed -n "s/^$1=//p" $env | tail -1; }
put() { sed -i "/^$1=/d" $env; echo "$1=$2" >> $env; }
healthy() { for _ in $(seq 60); do curl -fsS -m 5 http://127.0.0.1:3000/api/health && echo && return 0; sleep 3; done 2>/dev/null; return 1; }
backup() {
  local name file
  name=codeflow-$(date -u +%Y%m%d-%H%M%S).dump; file=$base/backup.dump
  dc exec -T postgres pg_dump -U codeflow -Fc codeflow > "$file"
  aws s3 cp --only-show-errors "$file" "s3://$bucket/backups/$name"
  rm -f "$file"; echo "Backup saved: $name"
}

case "${1:-}" in
  release)
    domain=${2:-}
    if [ ! -e $env ]; then (umask 077; printf 'POSTGRES_PASSWORD=%s\nSESSION_SECRET=%s\n' "$(openssl rand -hex 24)" "$(openssl rand -hex 32)" > $env); fi
    if [ -z "$domain" ] && [ -z "$(get DOMAIN)" ]; then
      token=$(curl -fsS -X PUT -H "X-aws-ec2-metadata-token-ttl-seconds: 60" http://169.254.169.254/latest/api/token)
      domain=$(curl -fsS -H "X-aws-ec2-metadata-token: $token" http://169.254.169.254/latest/meta-data/public-ipv4 | tr . -).sslip.io
    fi
    if [ -n "$domain" ]; then put DOMAIN "$domain"; put APP_URL "https://$domain"; fi
    # The old version keeps running until the new one is built.
    dc build > $base/build.log 2>&1 || { tail -40 $base/build.log; echo "The build failed. The running version was not changed."; exit 1; }
    if [ -n "$(docker ps -q -f name=codeflow-postgres)" ]; then backup; fi
    dc up -d --remove-orphans 2>&1 | tail -15 || { dc logs --tail 40 migrate; exit 1; }
    healthy || { dc ps -a; dc logs --tail 40 migrate app; echo "The app did not become healthy."; exit 1; }
    ln -sfn "$root" $base/current
    ls -1d $base/releases/*/ | head -n -3 | while read -r old; do [ "$(realpath "$old")" = "$root" ] || rm -rf "$old"; done
    docker image prune -f > /dev/null; docker builder prune -f --keep-storage 5GB > /dev/null
    echo "Running at $(get APP_URL)" ;;
  admin) dc run --rm migrate npm run -s user:admin -- "$2" ;;
  backup) backup ;;
  restore)
    file=$base/restore.dump; aws s3 cp --only-show-errors "s3://$bucket/backups/$2" "$file"
    backup; dc stop app
    dc exec -T postgres pg_restore -U codeflow -d codeflow --clean --if-exists --single-transaction < "$file" || { dc start app; echo "The restore failed and nothing was changed."; exit 1; }
    dc start app; rm -f "$file"; healthy; echo "Restored $2" ;;
  status) dc ps -a; healthy || echo "The app does not answer."; df -h / | tail -1; free -h | head -2; get APP_URL ;;
  *) sed -n 2p "$0"; exit 1 ;;
esac
