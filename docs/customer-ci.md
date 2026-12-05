# Customer CI

Use the exact Node version in `.nvmrc` and npm 11.19.1. The workflow runs on PRs and pushes to `dev` or `main`, and supports manual runs. PR jobs test the PR head SHA. The `customer-ci` result requires success from frontend, mocked Chromium, live Chromium and the image smoke test in the same run.

## Run Chromium locally

```bash
npm install --global npm@11.19.1
npm ci
npx --no-install playwright install --with-deps chromium
node ci/verify-browser.mjs
CI=true bash ci/e2e.sh mocked
```

The mocked gate discovers every spec except `mock-payment-purchase.spec.ts`. It covers cart, shipment (#22), returns (#23), order hold (#28), layout (#31), discovery (#32), PDP (#33), checkout (#35), orders (#37), account (#38), authentication (#39), and notifications and 404 (#40).

For the live gate, check out the public Backend and Admin repos at the exact commits in `ci/live-versions.env`. Build Backend with Java 17 and `bash ./mvnw -B -DskipTests package` from its checkout. Run from Customer with Docker and Java 17 available.

```bash
CI=true bash ci/live-stack.sh /absolute/ecommerce-backend /absolute/ecommerce-admin-web
```

The stack uses fresh MariaDB and Redis containers, Flyway, a generated account, an address and one in-stock product. It waits for health before seeding and verifies login, variants and addresses before Playwright starts. Retry the entire stack for another clean database. Override the local backend port with `CUSTOMER_CI_BACKEND_PORT` if needed. The manifest under `ci-results/live-stack/` records Customer, Backend and Admin SHA. The existing Customer journey asserts paid order/payment state and an inventory decrement. Fulfillment, customer history and the Admin auth cases are part of the broader cross-repository verification in Customer #77.

To exercise missing-fixture handling, unset `E2E_CUSTOMER_EMAIL`, `E2E_CUSTOMER_PASSWORD`, `E2E_PRODUCT_SLUG` and run `bash ci/e2e.sh live`. The expected exit code is 1 before Playwright runs. The CI reporter fails the gate if discovery is empty, the spec group is incorrect, a test fails or a required test is skipped.

## Reports and image smoke

Download the mocked or live artifact from the corresponding Actions run. The workflow retains them for three days. Each gate writes HTML and JUnit with test names, timings in JUnit and outcomes. Failure trace exports contain action names and timings only. Auth and account screenshots are withheld, and live checkout screenshots mask form fields and exclude login routes. The runner removes raw outputs, and the live stack removes containers, DB volumes and backend logs on exit.

Run `bash ci/smoke-image.sh` to build and start the image locally. `/cart`, `/checkout` and `/checkout/address` serve the SPA shell. Vite assets serve with an immutable cache header. Missing assets and `/api` paths return HTTP 404 from the standalone image. Set the public `VITE_API_BASE_URL` build argument for an external API, or route same-origin `/api` traffic to the backend at the ingress. For a trusted package mirror or proxy, `CUSTOMER_CI_NPM_CA` can reference the local PEM file used as a BuildKit secret during the image build.
