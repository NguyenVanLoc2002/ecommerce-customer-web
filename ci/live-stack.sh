#!/usr/bin/env bash
set -euo pipefail

source ci/live-versions.env
BACKEND_SHA=${BACKEND_INPUT:-$BACKEND_SHA}
ADMIN_SHA=${ADMIN_INPUT:-$ADMIN_SHA}
[[ $BACKEND_SHA =~ ^[0-9a-f]{40}$ && $ADMIN_SHA =~ ^[0-9a-f]{40}$ ]]
backend=$(realpath "${1:?Pass the pinned backend checkout}")
admin=$(realpath "${2:?Pass the pinned admin checkout}")
[[ $(git -C "$backend" rev-parse HEAD) == "$BACKEND_SHA" ]]
[[ $(git -C "$admin" rev-parse HEAD) == "$ADMIN_SHA" ]]
[[ -z $(git -C "$backend" status --porcelain) ]]
[[ -z $(git -C "$admin" status --porcelain) ]]
candidate=$(git rev-parse HEAD)
[[ ${CUSTOMER_SHA:-$candidate} == "$candidate" ]] || { echo 'Customer candidate SHA mismatch' >&2; exit 1; }
rm -rf ci-results/live-stack ci-results/live
mkdir -p ci-results/live-stack
printf 'customer=%s\nbackend=%s\nadmin=%s\n' "$candidate" "$BACKEND_SHA" "$ADMIN_SHA" | tee ci-results/live-stack/manifest.txt
if [[ -n ${GITHUB_WORKFLOW_SHA:-} ]]; then
  printf 'workflow=%s\n' "$GITHUB_WORKFLOW_SHA" >> ci-results/live-stack/manifest.txt
fi

jar="$backend/target/ecommerce-backend-0.0.1-SNAPSHOT.jar"
[[ -r "$jar" ]] || { echo 'Build the pinned Backend JAR before starting the fixture' >&2; exit 1; }
scratch=$(mktemp -d)
db=
redis=
backend_pid=
cleanup() {
  if [[ -n "$backend_pid" ]]; then
    kill "$backend_pid" 2>/dev/null || true
    wait "$backend_pid" 2>/dev/null || true
  fi
  if [[ -n "$db" ]]; then docker rm -fv "$db" >/dev/null || true; fi
  if [[ -n "$redis" ]]; then docker rm -fv "$redis" >/dev/null || true; fi
  rm -rf "$scratch"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

random_hex() { openssl rand -hex "$1"; }
suffix=$(random_hex 6)
export MARIADB_DATABASE=customer_ci MARIADB_USER=customer_ci
export MARIADB_PASSWORD=$(random_hex 24) MARIADB_ROOT_PASSWORD=$(random_hex 24)
db=$(docker run -d --label customer-ci=isolated -p 127.0.0.1::3306 \
  -e MARIADB_DATABASE -e MARIADB_USER -e MARIADB_PASSWORD -e MARIADB_ROOT_PASSWORD mariadb:11.4)
redis=$(docker run -d -p 127.0.0.1::6379 redis:7.2-alpine)
for ((attempt=0; attempt<60; attempt++)); do
  if docker exec "$db" healthcheck.sh --connect --innodb_initialized >/dev/null 2>&1 &&
     [[ $(docker exec "$redis" redis-cli ping 2>/dev/null) == PONG ]]; then break; fi
  sleep 1
done
[[ $attempt -lt 60 ]] || { echo 'MariaDB or Redis did not become ready' >&2; exit 1; }

export SERVER_ADDRESS=127.0.0.1 SERVER_PORT=${CUSTOMER_CI_BACKEND_PORT:-8080}
export SPRING_PROFILES_ACTIVE=dev
export SPRING_DATASOURCE_URL="jdbc:mariadb://$(docker port "$db" 3306/tcp)/$MARIADB_DATABASE"
export SPRING_DATASOURCE_USERNAME=$MARIADB_USER SPRING_DATASOURCE_PASSWORD=$MARIADB_PASSWORD
export SPRING_DATA_REDIS_HOST=127.0.0.1 SPRING_DATA_REDIS_PORT=$(docker port "$redis" 6379/tcp | cut -d: -f2)
export SPRING_CACHE_TYPE=redis SPRING_FLYWAY_ENABLED=true SPRING_FLYWAY_VALIDATE_ON_MIGRATE=true
export SPRING_JPA_HIBERNATE_DDL_AUTO=none APP_JWT_SECRET=$(random_hex 48)
export E2E_BASE_URL=http://127.0.0.1:4173
export APP_AUTH_REFRESH_COOKIE_SECURE=false APP_CORS_ALLOWED_ORIGINS=$E2E_BASE_URL
export APP_STORAGE_R2_ENABLED=false APP_EMAIL_SMTP_ENABLED=false APP_CARRIER_AHAMOVE_ENABLED=false
export APP_PAYMENT_MOCK_ENABLED=true APP_PAYMENT_MOMO_ENABLED=false APP_PAYMENT_PAYPAL_ENABLED=false
export E2E_API_BASE_URL="http://127.0.0.1:$SERVER_PORT/api/v1"
export APP_PAYMENT_BASE_CALLBACK_URL="$E2E_API_BASE_URL/payments"
export APP_PAYMENT_DEFAULT_RETURN_URL="$E2E_BASE_URL/payment/result"
export E2E_CUSTOMER_EMAIL="customer-$suffix@example.test"
export E2E_CUSTOMER_PASSWORD="Aa1$(random_hex 20)"
export E2E_PRODUCT_SLUG="ci-product-$suffix"
unset MARIADB_ROOT_PASSWORD MARIADB_PASSWORD

(
  cd "$scratch"
  exec "${JAVA_HOME:+$JAVA_HOME/bin/}java" -Dspring.jpa.properties.hibernate.type.preferred_uuid_jdbc_type=CHAR -jar "$jar"
) >"$scratch/backend.log" 2>&1 &
backend_pid=$!
for ((attempt=0; attempt<120; attempt++)); do
  kill -0 "$backend_pid" 2>/dev/null || { echo 'Backend exited before health check' >&2; exit 1; }
  if curl -fsS --max-time 3 "http://127.0.0.1:$SERVER_PORT/actuator/health" 2>/dev/null | grep -q '"status":"UP"'; then break; fi
  sleep 1
done
[[ $attempt -lt 120 ]] || { echo 'Backend did not become healthy' >&2; exit 1; }
echo 'Pinned backend, MariaDB and Redis are ready'
node ci/live-fixture.mjs seed "$db"
bash ci/e2e.sh live
