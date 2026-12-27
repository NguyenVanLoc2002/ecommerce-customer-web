# Cross-repository integration

The **Admin auth and live Mock purchase** job runs the three existing suites on one Docker-capable Ubuntu runner. Customer [#77](https://github.com/NguyenVanLoc2002/ecommerce-customer-web/issues/77) owns the orchestrator and the live half of the Customer [#76](https://github.com/NguyenVanLoc2002/ecommerce-customer-web/issues/76) test matrix. Backend [#105](https://github.com/NguyenVanLoc2002/ecommerce-backend/issues/105) and Admin [#56](https://github.com/NguyenVanLoc2002/ecommerce-admin-web/issues/56) call this workflow at an immutable commit from their own PRs.

The initiating checkout is the PR head commit, including on cross-repository calls. Read the artifact from that PR's Actions run and verify `candidate.sha` against its current head. `repositories` records the full SHA from each clean checkout, and `run_url` points to the precise attempt. Customer PRs take both peer pins from `ci/integration/candidates.env`. Backend and Admin callers supply their own PR head and explicit peers. The caller result applies to the three SHAs in its own manifest.

| Owner | Suite | Assertions |
| --- | --- | --- |
| Backend | `MockPaymentCommerceLifecycleIntegrationTest` ([#23](https://github.com/NguyenVanLoc2002/ecommerce-backend/issues/23)) | MariaDB Testcontainers and real Redis. Covers checkout, inventory reservation and deduction, Mock payment persistence, confirmation/processing, and customer order history. Two opt-in issue #34 benchmarks are reported as skips. An unexpected skip fails the gate. The suite's existing Testcontainers image is MariaDB 11.3. |
| Admin | `src/features/auth/__tests__/login.api.test.ts` ([#8](https://github.com/NguyenVanLoc2002/ecommerce-admin-web/issues/8)) | Nine live HTTP cases for login, validation, and cookie-based refresh at `localhost:8080`. |
| Customer | `e2e/mock-payment-purchase.spec.ts` ([#7](https://github.com/NguyenVanLoc2002/ecommerce-customer-web/issues/7)) | Chromium uses the real API and selects Mock. Customer HTTP reads verify order `AWAITING_PAYMENT`, order payment status and payment record `PAID`, and a one-unit decrease in the selected variant's cart availability. This spec stops at payment success. Backend's suite covers subsequent order processing and history; live Admin UI fulfillment and live customer history remain outside this browser case. |

## Run locally

Use three clean checkouts and their full candidate SHAs. Run the commands from their parent directory on Linux with Docker Compose v2, JDK 17, Node 24.22.3/npm 11.19.1, Python 3.10+, OpenSSL, curl, and GNU coreutils. Ports 8080 and 4173 must be free. Run one instance at a time on a given host. Run using an environment without production credentials.

```bash
export CUSTOMER_SHA=$(git -C ecommerce-customer-web rev-parse HEAD)
export BACKEND_SHA=$(git -C ecommerce-backend rev-parse HEAD)
export ADMIN_SHA=$(git -C ecommerce-admin-web rev-parse HEAD)
export E2E_ADMIN_EMAIL=integration-admin@example.test
export E2E_CUSTOMER_EMAIL=integration-customer@example.test
export E2E_PRODUCT_SLUG=integration-shirt
export E2E_ADMIN_PASSWORD="Aa1$(openssl rand -hex 20)"
export E2E_CUSTOMER_PASSWORD="Aa1$(openssl rand -hex 20)"

report=$(mktemp -d)
gate=ecommerce-customer-web/ci/integration/run.sh
timeout --signal=TERM --kill-after=90s 35m bash "$gate" \
  ecommerce-customer-web ecommerce-backend ecommerce-admin-web "$report/positive"
env -u E2E_PRODUCT_SLUG timeout --kill-after=5s 30s bash "$gate" \
  ecommerce-customer-web ecommerce-backend ecommerce-admin-web "$report/missing-fixture"
```

The expected results are exit 0 for the positive run and exit 2 for the missing-fixture run. Confirm the negative report contains `preflight FAIL 2` in `steps.tsv`, with no provision step, and that both manifests match. A second positive run with a new output directory allocates a fresh database. Local runners with a compatible system Chromium can set `INTEGRATION_CHROMIUM_EXECUTABLE` to its path. Hosted CI installs Playwright's Chromium and system dependencies.

The gate provisions MariaDB 11.4 and Redis 7.2 on ephemeral loopback ports. The Backend lifecycle suite uses Redis DB 1 and its own Testcontainers MariaDB. The Backend JAR migrates a separate empty database with Flyway validation, maps UUIDs to the existing MariaDB `CHAR` columns in the sandbox, and uses Redis DB 0. After health is UP, the fixture registers two synthetic users, assigns the Admin role, and seeds one address and one published variant with ten units. Test-owned records are removed with the database.

The runner has a 35-minute gate deadline and bounded provisioning, health, suite and cleanup operations. An exit trap stops the API process, removes the Compose containers, volumes and network, and checks that no resources for the project remain. Testcontainers cleans up the Backend suite's containers. Actions uploads the manifest, stage exit codes, and allowlisted suite counts on pass or fail with five-day retention. Raw test output, request data, cookies, JWTs, browser captures and DB contents stay out of the artifact.

For the mocked browser matrix in #76, exclude `e2e/mock-payment-purchase.spec.ts` and use this job for the live result on the same Customer head.
