#!/usr/bin/env bash
set -euo pipefail
umask 077

base=/var/www/tradexinsights
source_url=https://github.com/kapoorabhi1939/Tradex-Ai-Stock-Trading-Portal
repository=ghcr.io/kapoorabhi1939/tradex-ai-stock-trading-portal
container=tradex-web-1
if [[ $# != 2 || ! $1 =~ ^[a-f0-9]{40}$ || ! $2 =~ ^sha256:[a-f0-9]{64}$ ]]; then
  printf 'Usage: bash deploy-hostinger-release.sh <approved-commit> <image-digest>\n' >&2
  exit 2
fi
revision=$1
digest=$2
image="$repository@$digest"

cd "$base"
[[ $(pwd -P) == "$base" ]]
[[ $(realpath .tools) == "$base/.tools" ]]
exec 9> .tools/release-deploy.lock
flock -n 9

health() {
  curl -fsS --max-time 5 --resolve tradexinsights.com:443:127.0.0.1 \
    https://tradexinsights.com/api/health | python3 -c 'import json,sys; assert json.load(sys.stdin)["status"] == "ok"'
}

siblings() {
  local site code
  for site in stockedgex.com trendmarksolutions.com zylodigital.shop; do
    code=$(curl -fsS --max-time 6 --resolve "$site:443:127.0.0.1" -o /dev/null -w '%{http_code}' "https://$site/") || return 1
    printf '%s %s\n' "$site" "$code"
    [[ $code == 200 ]] || return 1
  done
}

capacity() {
  [[ $(awk '/MemAvailable/ {print $2}' /proc/meminfo) -ge 1200000 ]]
  [[ $(df -Pk . | awk 'NR==2 {print $4}') -ge 4194304 ]]
  vmstat -n 1 4 | tail -3 | awk '{idle+=$15; steal+=$17} END {exit !(NR==3 && idle/NR>=25 && steal/NR<=20)}'
}

current=$(docker inspect "$container" --format '{{.Image}}')
[[ $(docker inspect "$container" --format '{{index .Config.Labels "com.docker.compose.project"}}|{{index .Config.Labels "com.docker.compose.service"}}|{{.State.Health.Status}}') == 'tradex|web|healthy' ]]
config_files=$(docker inspect "$container" --format '{{index .Config.Labels "com.docker.compose.project.config_files"}}')
IFS=, read -r -a files <<< "$config_files"
[[ ${#files[@]} -gt 0 ]]
compose=(docker compose --project-name tradex --project-directory "$base" --env-file "$base/.env.container.local")
baseline=("${compose[@]}")
candidate=("${compose[@]}")
for file in "${files[@]}"; do
  [[ $file == "$base/"* && $(realpath -e -- "$file") == "$file" && -f $file ]]
  baseline+=(-f "$file")
  # Keep the active CIO/site config stack and replace only a previous release's image override.
  case "$file" in
    "$base/.tools/image-releases/"*/compose.image.yaml|"$base/.tools/image-releases/"*/compose.rollback.yaml) ;;
    *) candidate+=(-f "$file") ;;
  esac
done
[[ $("${baseline[@]}" config --services) == web ]]
capacity
siblings
health

docker pull --platform linux/amd64 "$image"
[[ $(docker image inspect "$image" --format '{{.Os}}/{{.Architecture}}|{{index .Config.Labels "org.opencontainers.image.source"}}|{{index .Config.Labels "org.opencontainers.image.revision"}}') == "linux/amd64|$source_url|$revision" ]]
next=$(docker image inspect "$image" --format '{{.Id}}')
capacity
siblings
if [[ $next == "$current" ]]; then
  printf 'Approved TradeX image already running.\n'
  exit 0
fi

releases="$base/.tools/image-releases"
mkdir -p -- "$releases"
[[ $(realpath -e "$releases") == "$releases" ]]
release=$(mktemp -d "$releases/$revision.XXXXXX")
previous_tag="tradex-unified:rollback-$(basename "$release")"
docker image tag "$current" "$previous_tag"
[[ $(docker image inspect "$previous_tag" --format '{{.Id}}') == "$current" ]]
printf 'services:\n  web:\n    image: %s\n' "$image" > "$release/compose.image.yaml"
printf 'services:\n  web:\n    image: %s\n' "$previous_tag" > "$release/compose.rollback.yaml"
printf '%s\n' "$current" > "$release/previous-image-id"
printf '%s\n' "${files[@]}" > "$release/previous-compose-files"
candidate+=(-f "$release/compose.image.yaml")
rollback=("${baseline[@]}" -f "$release/compose.rollback.yaml")
"${candidate[@]}" config --quiet
[[ $("${candidate[@]}" config --services) == web && $("${candidate[@]}" config --images) == "$image" ]]
"${rollback[@]}" config --quiet

healthy_image() {
  local expected=$1
  for attempt in $(seq 1 15); do
    siblings || return 1
    if [[ $(docker inspect "$container" --format '{{.Image}}|{{.State.Health.Status}}|{{.RestartCount}}') == "$expected|healthy|0" ]] && health; then
      return 0
    fi
    sleep 4
  done
  return 1
}

switching=0
restore_on_failure() {
  local status=$?
  if (( status != 0 && switching )); then
    printf 'TradeX verification failed. Restoring the previous image.\n' >&2
    if "${rollback[@]}" up -d --no-deps --force-recreate --no-build --pull never web && healthy_image "$current"; then
      printf 'Previous TradeX image is healthy. Rollback record: %s\n' "$release" >&2
    else
      printf 'TradeX rollback needs operator attention. Rollback record: %s\n' "$release" >&2
    fi
  fi
}
trap restore_on_failure EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
switching=1
"${candidate[@]}" up -d --no-deps --force-recreate --no-build --pull never web
healthy_image "$next"
capacity
siblings
switching=0
printf 'TradeX is healthy on %s at %s. Rollback record: %s\n' "$revision" "$digest" "$release"
