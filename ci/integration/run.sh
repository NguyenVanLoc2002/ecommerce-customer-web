#!/usr/bin/env bash
set -uo pipefail
umask 077

if [[ $# != 4 ]]; then
  printf 'Usage: %s CUSTOMER_CHECKOUT BACKEND_CHECKOUT ADMIN_CHECKOUT REPORT_DIR\n' "$0" >&2
  exit 2
fi
customer=$(realpath -e "$1") && backend=$(realpath -e "$2") && admin=$(realpath -e "$3") || exit 2
mkdir -p -- "$4" || exit 2
output=$(realpath -e "$4") || exit 2
if [[ -n $(ls -A -- "$output") ]]; then
  printf 'The report directory must be empty.\n' >&2
  exit 2
fi
scripts=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd) || exit 2
private=$(mktemp -d) || exit 2
project="ecommerce-integration-${private##*.}"
project=${project,,}
compose=(docker compose --project-name "$project" --file "$scripts/compose.yml")
compose_started=0
api_pid=
failed=0
printf 'stage\tstatus\texit_code\tcommand\n' > "$output/steps.tsv"

record() {
  printf '%s\t%s\t%s\t%s\n' "$@" >> "$output/steps.tsv"
  printf '%s %s (exit %s)\n' "$1" "$2" "$3"
}

step() {
  local stage=$1 command=$2 rc=0
  shift 2
  "$@" > "$private/$stage.log" 2>&1 || rc=$?
  if (( rc == 0 )); then
    record "$stage" PASS "$rc" "$command"
  else
    record "$stage" FAIL "$rc" "$command"
    failed=1
    if [[ $stage == preflight ]]; then
      cat "$private/$stage.log"
    fi
  fi
  return "$rc"
}

skip() {
  record "$1" SKIP - "$2 (${3})"
}

cleanup() {
  local status=$? rc=0 remaining
  trap - EXIT
  trap '' INT TERM
  if [[ -n $api_pid ]]; then
    kill "$api_pid" 2>/dev/null || true
    for ((attempt=0; attempt<10; attempt+=1)); do
      kill -0 "$api_pid" 2>/dev/null || break
      sleep 1
    done
    kill -KILL "$api_pid" 2>/dev/null || true
    wait "$api_pid" 2>/dev/null || true
  fi
  if (( compose_started )); then
    timeout --kill-after=5s 45s "${compose[@]}" down --volumes --remove-orphans --timeout 5 \
      > "$private/cleanup.log" 2>&1 || rc=$?
    if (( rc == 0 )); then
      remaining=$(timeout 10s docker ps -aq --filter "label=com.docker.compose.project=$project" &&
                  timeout 10s docker volume ls -q --filter "label=com.docker.compose.project=$project" &&
                  timeout 10s docker network ls -q --filter "label=com.docker.compose.project=$project") || rc=$?
      [[ -z $remaining ]] || rc=1
    fi
    if (( rc == 0 )); then
      record cleanup PASS 0 'stop API; docker compose down --volumes --remove-orphans; verify no project resources'
    else
      record cleanup FAIL "$rc" 'stop API; docker compose down --volumes --remove-orphans; verify no project resources'
      (( status != 0 )) || status=1
    fi
  else
    skip cleanup 'docker compose down --volumes --remove-orphans' 'no stack started'
  fi
  if [[ -n ${INTEGRATION_PRIVATE_LOG_DIR:-} ]]; then
    # Local troubleshooting only. Never include this directory in an artifact.
    mkdir -p -- "$INTEGRATION_PRIVATE_LOG_DIR" &&
      cp -- "$private/"*.log "$INTEGRATION_PRIVATE_LOG_DIR/" 2>/dev/null || true
  fi
  rm -rf -- "$private"
  exit "$status"
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

preflight() {
  local name
  for name in E2E_CUSTOMER_EMAIL E2E_CUSTOMER_PASSWORD E2E_PRODUCT_SLUG E2E_ADMIN_EMAIL E2E_ADMIN_PASSWORD; do
    if [[ ! ${!name:-} =~ [^[:space:]] ]]; then
      printf 'Missing required fixture: %s\n' "$name"
      return 2
    fi
  done
  if [[ ! $E2E_CUSTOMER_EMAIL =~ ^[a-z0-9._+-]+@example\.test$ ||
        ! $E2E_ADMIN_EMAIL =~ ^[a-z0-9._+-]+@example\.test$ ||
        $E2E_CUSTOMER_EMAIL == "$E2E_ADMIN_EMAIL" ||
        ! $E2E_PRODUCT_SLUG =~ ^[a-z0-9-]+$ ]]; then
    printf 'Use distinct synthetic example.test accounts and a lowercase product slug.\n'
    return 2
  fi
}

maven() (
  cd -- "$backend" && timeout --kill-after=15s "$1" bash ./mvnw -B -ntp "${@:2}"
)

in_repo() (
  local repo=$1
  shift
  cd -- "$repo" && "$@"
)

suite_report() {
  python3 "$scripts/report.py" suite "$output" "$@"
}

port_available() {
  python3 - "$1" <<'PY'
from socket import AF_INET, SOCK_STREAM, SOL_SOCKET, SO_REUSEADDR, socket
import sys
with socket(AF_INET, SOCK_STREAM) as listener:
    listener.setsockopt(SOL_SOCKET, SO_REUSEADDR, 1)
    listener.bind(("127.0.0.1", int(sys.argv[1])))
PY
}

lifecycle() (
  local redis
  rm -f -- "$backend_report" || exit 1
  redis=$(timeout 10s "${compose[@]}" port redis 6379) || exit 1
  export SPRING_DATA_REDIS_HOST=127.0.0.1 SPRING_DATA_REDIS_PORT="${redis##*:}" SPRING_DATA_REDIS_DATABASE=1
  maven 7m clean test -Dapi.version=1.44 -Dtest=MockPaymentCommerceLifecycleIntegrationTest
)

start_backend() {
  local db redis jar
  db=$(timeout 10s "${compose[@]}" port db 3306) &&
    redis=$(timeout 10s "${compose[@]}" port redis 6379) || return 1
  local boot_jars=("$backend"/target/*.jar)
  [[ ${#boot_jars[@]} == 1 && -f ${boot_jars[0]} ]] || return 1
  jar=${boot_jars[0]}
  (
    cd -- "$private" || exit 1
    export SPRING_PROFILES_ACTIVE=dev SERVER_ADDRESS=127.0.0.1 SERVER_PORT=8080
    export SPRING_DATASOURCE_URL="jdbc:mariadb://$db/integration"
    export SPRING_DATASOURCE_USERNAME=integration SPRING_DATASOURCE_PASSWORD="$INTEGRATION_DB_PASSWORD"
    export SPRING_DATA_REDIS_HOST=127.0.0.1 SPRING_DATA_REDIS_PORT="${redis##*:}" SPRING_DATA_REDIS_DATABASE=0 SPRING_CACHE_TYPE=redis
    export SPRING_FLYWAY_ENABLED=true SPRING_FLYWAY_VALIDATE_ON_MIGRATE=true SPRING_JPA_HIBERNATE_DDL_AUTO=none
    export APP_JWT_SECRET APP_AUTH_REFRESH_COOKIE_SECURE=false
    export APP_CORS_ALLOWED_ORIGINS=http://127.0.0.1:4173
    export APP_PAYMENT_MOCK_ENABLED=true APP_PAYMENT_BASE_CALLBACK_URL=http://127.0.0.1:8080/api/v1/payments
    export APP_PAYMENT_PAYPAL_ENABLED=false APP_PAYMENT_MOMO_ENABLED=false
    export APP_STORAGE_R2_ENABLED=false APP_EMAIL_SMTP_ENABLED=false APP_CARRIER_AHAMOVE_ENABLED=false
    APP_JWT_SECRET=$(openssl rand -hex 32) || exit 1
    exec "${JAVA_HOME:+$JAVA_HOME/bin/}java" -Dspring.jpa.properties.hibernate.type.preferred_uuid_jdbc_type=CHAR -jar "$jar"
  ) > "$private/api.log" 2>&1 &
  api_pid=$!
}

health() {
  local expires=$((SECONDS + 120))
  while (( SECONDS < expires )); do
    kill -0 "$api_pid" 2>/dev/null || return 1
    if curl --noproxy '*' -fsS --max-time 3 http://127.0.0.1:8080/actuator/health |
        python3 -c 'import json, sys; sys.exit(json.load(sys.stdin).get("status") != "UP")'; then
      return 0
    fi
    sleep 2
  done
  return 124
}

sql() {
  timeout --kill-after=5s 20s "${compose[@]}" exec -T db sh -c \
    'MYSQL_PWD="$MARIADB_PASSWORD" exec mariadb --user="$MARIADB_USER" --batch --skip-column-names "$MARIADB_DATABASE" "$@"' sh "$@"
}

migrations() {
  local history
  history=$(sql -e 'SELECT COUNT(*), SUM(success = 0) FROM flyway_schema_history;') &&
    [[ $history =~ ^[1-9][0-9]*$'\t'0$ ]]
}

seed() {
  python3 "$scripts/seed.py" || return 1
  local seeded
  seeded=$({
    printf "SET @admin_email = '%s', @customer_email = '%s', @product_slug = '%s';\n" \
      "$E2E_ADMIN_EMAIL" "$E2E_CUSTOMER_EMAIL" "$E2E_PRODUCT_SLUG"
    cat "$scripts/seed.sql"
  } | sql) &&
    [[ $seeded == $'1\n1' ]] &&
    curl --noproxy '*' -fsS --max-time 10 "http://127.0.0.1:8080/api/v1/products/slug/$E2E_PRODUCT_SLUG" |
      python3 -c 'import json, sys; sys.exit(json.load(sys.stdin).get("success") is not True)'
}

step manifest 'git rev-parse HEAD and git status --porcelain on three checkouts' \
  python3 "$scripts/report.py" manifest "$output" "$customer" "$backend" "$admin" || exit 2
step preflight 'require synthetic E2E_CUSTOMER_EMAIL, E2E_CUSTOMER_PASSWORD, E2E_PRODUCT_SLUG and Admin fixtures' \
  preflight || exit 2

backend_report="$backend/target/surefire-reports/TEST-com.locnguyen.ecommerce.integration.MockPaymentCommerceLifecycleIntegrationTest.xml"
admin_report="$private/admin.json"
customer_report="$private/customer.json"
export INTEGRATION_PLAYWRIGHT_REPORT="$customer_report"
export INTEGRATION_PLAYWRIGHT_OUTPUT="$private/browser"
export E2E_API_BASE_URL=http://127.0.0.1:8080/api/v1 E2E_BASE_URL=http://127.0.0.1:4173

stack_ready=0
if step docker 'docker info' timeout 15s docker info; then
  INTEGRATION_DB_PASSWORD=$(openssl rand -hex 24) || exit 1
  export INTEGRATION_DB_PASSWORD
  compose_started=1
  if step provision 'docker compose up --detach --wait --wait-timeout 90' \
      timeout --kill-after=10s 150s "${compose[@]}" up --detach --wait --wait-timeout 90; then
    stack_ready=1
  fi
else
  skip provision 'docker compose up --detach --wait' 'Docker unavailable'
fi

if (( stack_ready )); then
  step backend-lifecycle 'Redis DB 1; bash ./mvnw -B -ntp clean test -Dapi.version=1.44 -Dtest=MockPaymentCommerceLifecycleIntegrationTest' lifecycle
  step backend-report 'validate the fresh Surefire lifecycle XML' suite_report backend "$backend_report"
else
  skip backend-lifecycle 'MockPaymentCommerceLifecycleIntegrationTest' 'Redis fixture unavailable'
  skip backend-report 'validate Surefire lifecycle XML' 'suite did not start'
fi

admin_ready=0
if step admin-install 'npm ci --no-audit --no-fund' in_repo "$admin" timeout --kill-after=10s 4m npm ci --no-audit --no-fund; then
  admin_ready=1
fi
customer_ready=0
if step customer-install 'npm ci --no-audit --no-fund' in_repo "$customer" timeout --kill-after=10s 4m npm ci --no-audit --no-fund; then
  if [[ -n ${INTEGRATION_CHROMIUM_EXECUTABLE:-} ]]; then
    step chromium 'verify local Chromium executable' test -x "$INTEGRATION_CHROMIUM_EXECUTABLE" && customer_ready=1
  else
    step chromium 'npx --no-install playwright install --with-deps chromium' \
      in_repo "$customer" timeout --kill-after=10s 5m npx --no-install playwright install --with-deps chromium && customer_ready=1
  fi
else
  skip chromium 'Playwright Chromium install' 'Customer install failed'
fi

api_ready=0
if step backend-package 'bash ./mvnw -B -ntp clean package -DskipTests' maven 5m clean package -DskipTests; then
  if (( stack_ready )); then
    if step api-loopback 'verify port 8080 is free' port_available 8080 &&
       step api-start 'java -jar Backend candidate (dev profile, Mock enabled)' start_backend &&
       step api-health 'GET /actuator/health (120s deadline)' health &&
       step flyway 'check successful migrations in flyway_schema_history' migrations &&
       step seed 'register synthetic users; seed SQL; GET published fixture product' seed; then
      api_ready=1
    fi
  else
    skip api-start 'start Backend candidate' 'DB or cache unavailable'
  fi
else
  skip api-start 'start Backend candidate' 'Backend package failed'
fi

if (( api_ready && admin_ready )); then
  step admin-auth 'npm test -- src/features/auth/__tests__/login.api.test.ts --reporter=json' \
    in_repo "$admin" timeout --kill-after=10s 100s npm test -- src/features/auth/__tests__/login.api.test.ts \
    --reporter=json --outputFile="$admin_report"
  step admin-report 'verify exactly nine passing Admin auth tests' suite_report admin "$admin_report"
else
  skip admin-auth 'Admin login.api.test.ts' 'Admin install or API fixtures unavailable'
  skip admin-report 'verify exactly nine passing Admin auth tests' 'suite did not start'
fi
if (( api_ready && customer_ready )) && step browser-loopback 'verify port 4173 is free' port_available 4173; then
  step customer-live 'npm run test:e2e -- --config ci/integration/playwright.config.ts' \
    in_repo "$customer" timeout --kill-after=10s 150s npm run test:e2e -- --config ci/integration/playwright.config.ts
  step customer-report 'verify exact live spec and no skipped tests' suite_report customer "$customer_report"
else
  skip customer-live 'Customer mock-payment-purchase.spec.ts' 'Chromium, port 4173 or API fixtures unavailable'
  skip customer-report 'verify exact live spec and no skipped tests' 'suite did not start'
fi
exit "$failed"
