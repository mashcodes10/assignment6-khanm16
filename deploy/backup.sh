#!/bin/sh
set -eu
cd /opt/solitaire
backup_dir=/var/backups/solitaire
mkdir -p "$backup_dir"
chmod 700 "$backup_dir"
docker compose exec -T mongo sh -c 'exec mongodump --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --db solitaire --archive --gzip' > "$backup_dir/solitaire-$(date -u +%Y%m%dT%H%M%SZ).archive.gz"
find "$backup_dir" -name 'solitaire-*.archive.gz' -mtime +7 -delete
