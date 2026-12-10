#!/usr/bin/env bash
# TalentHub serverda yangilash: kod -> qurish -> qayta ishga tushirish. Faqat /home/projects/talenthub ichida ishlaydi.
set -euo pipefail
cd /home/projects/talenthub
git -C app fetch --quiet origin main
git -C app reset --quiet --hard origin/main
export GIT_COMMIT=$(git -C app rev-parse HEAD)
docker compose up -d --build app
docker image prune -f >/dev/null
echo "deploy: ${GIT_COMMIT:0:7}"
