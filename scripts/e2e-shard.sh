#!/usr/bin/env bash
# CI 에서 화면 테스트 한 묶음을 돌린다: bash scripts/e2e-shard.sh <프로젝트> <묶음> <묶음 수>
# Playwright 는 파일 이름 차례대로 똑같은 개수씩 나눠서, 오래 걸리는 테스트(화면 맞춤, 마구 눌러 보기)가 몇 묶음에 몰린다
# (2026-12-26: 가장 빠른 묶음 1분, 가장 느린 묶음 21분). 그래서 네 갈래를 저마다 같은 수로 나눠, 묶음마다 넷을 조금씩 맡긴다.
# 네 갈래를 합치면 모든 테스트다: 하나도 빼지 않는다 (tests/ 에 새 파일이 생기면 저절로 '나머지'에 든다)
set -u
project=$1 shard=$2 total=$3
port=4321

# 화면은 한 번만 만들고 네 번 같이 쓴다 (playwright.config.ts 의 reuseExistingServer)
npm run build || exit 1
npx vite preview --port "$port" --strictPort > /dev/null 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null' EXIT
for _ in $(seq 60); do curl -fs "http://localhost:$port/" > /dev/null && break; sleep 0.5; done

fits='[fF]it\.spec\.ts'
mash='Mash\.spec\.ts'
read='readable\.spec\.ts'
failed=0
run() { # 이름, 고르는 방법
  local name=$1
  shift
  npx playwright test --project="$project" --shard="$shard/$total" --output="test-results/$name" "$@" || failed=1
}
run fit "$fits"
run mash "$mash"
run read "$read"
run rest --grep-invert "$fits|$mash|$read"
exit "$failed"
