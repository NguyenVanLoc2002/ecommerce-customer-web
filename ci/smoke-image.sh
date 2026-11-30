#!/usr/bin/env bash
set -euo pipefail

scratch=$(mktemp -d)
image="customer-ci:${scratch##*.}"
container=
cleanup() {
  if [[ -n "$container" ]]; then docker rm -fv "$container" >/dev/null; fi
  docker image rm "$image" >/dev/null 2>&1 || true
  rm -rf "$scratch"
}
trap cleanup EXIT

build_args=()
if [[ -n "${CUSTOMER_CI_NPM_CA:-}" ]]; then
  build_args+=(--secret "id=npm_ca,src=$CUSTOMER_CI_NPM_CA")
fi
docker build "${build_args[@]}" --tag "$image" .
container=$(docker run -d -p 127.0.0.1::80 "$image")
base="http://$(docker port "$container" 80/tcp)"
curl -fsS --retry 10 --retry-connrefused --max-time 5 "$base/" -o "$scratch/index"
for route in /cart /checkout /checkout/address; do
  curl -fsS --max-time 5 "$base$route" -o "$scratch/route"
  cmp "$scratch/index" "$scratch/route"
  echo "SPA direct navigation $route: 200"
done

asset=$(sed -n 's/.*src="\(\/assets\/[^"]*\.js\)".*/\1/p' "$scratch/index" | head -n1)
[[ -n "$asset" ]]
curl -fsS --max-time 5 -D "$scratch/headers" "$base$asset" -o "$scratch/asset"
grep -Ei '^content-type: (application|text)/javascript' "$scratch/headers"
grep -Ei '^cache-control: .*immutable' "$scratch/headers"
[[ -s "$scratch/asset" ]]
for route in /assets/missing.js /missing.png /api /api/v1/missing; do
  [[ $(curl -sS --max-time 5 -o "$scratch/missing" -w '%{http_code}' "$base$route") == 404 ]]
  ! cmp -s "$scratch/index" "$scratch/missing"
  echo "Missing route $route: 404"
done
