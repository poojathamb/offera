#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${BACKUP_DIR:?Use a restricted off-host backup volume}"
: "${BACKUP_RECIPIENT:?Set the age public recipient}"
: "${MONGO_BACKUP_CONFIG:?Path to the read-only mongodump YAML config}"
test -d "$BACKUP_DIR"
test -r "$MONGO_BACKUP_CONFIG"
tmp=$(mktemp "$BACKUP_DIR/offera-$(date -u +%Y%m%dT%H%M%SZ)-XXXXXXXX")
trap 'rm -f -- "$tmp"' EXIT
mongodump --config="$MONGO_BACKUP_CONFIG" --archive --gzip --oplog | age -r "$BACKUP_RECIPIENT" > "$tmp"
test -s "$tmp"
mv -- "$tmp" "$tmp.archive.age"
echo "Backup complete $tmp.archive.age"
