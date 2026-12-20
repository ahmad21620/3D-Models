#!/bin/sh
set -eu
cd /opt/vesper
docker run -d --name vesper-studio --restart unless-stopped \
  --pull never --user 54318:54318 --network none --read-only \
  --cap-drop ALL --security-opt no-new-privileges:true \
  --memory 128m --memory-swap 128m --cpus 0.50 --pids-limit 64 \
  --ulimit nofile=1024:1024 --ulimit fsize=1048576:1048576 \
  --log-driver local --log-opt max-size=3m --log-opt max-file=2 \
  --tmpfs /data:rw,noexec,nosuid,nodev,size=2m,uid=54318,gid=54318,mode=0700 -e XDG_DATA_HOME=/data \
  --mount type=volume,src=shared-ingress_caddy_config,dst=/run/vesper,volume-subpath=vesper,volume-nocopy \
  -e GOMEMLIMIT=80MiB -e GOMAXPROCS=1 \
  vesper-studio:1
