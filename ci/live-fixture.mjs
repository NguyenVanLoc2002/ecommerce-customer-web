import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const fields = ['E2E_CUSTOMER_EMAIL', 'E2E_CUSTOMER_PASSWORD', 'E2E_PRODUCT_SLUG'];
const missing = fields.filter((name) => !process.env[name]?.trim());

async function check(path, data, label, token) {
  const api = new URL(process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080/api/v1');
  if (!['127.0.0.1', 'localhost'].includes(api.hostname)) throw new Error('Live fixture API must be local');
  const url = new URL(path, api.href.replace(/\/?$/, '/'));
  let response;
  try {
    response = await fetch(url, {
      method: data ? 'POST' : 'GET',
      headers: {
        ...(data && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: data && JSON.stringify(data),
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new Error(`${label} is unreachable`);
  }
  if (!response.ok) throw new Error(`${label} returned HTTP ${response.status}`);
  try {
    return (await response.json()).data;
  } catch {
    throw new Error(`${label} returned invalid JSON`);
  }
}

async function preflight() {
  if (missing.length) throw new Error(`Missing live fixture variables: ${missing.join(', ')}`);
  const [email, password, slug] = fields.map((name) => process.env[name]);
  const session = await check('auth/login', { email, password }, 'Customer login');
  const token = session?.accessToken ?? session?.tokens?.accessToken;
  if (!token) throw new Error('Customer login returned no access token');
  const product = await check(`products/slug/${encodeURIComponent(slug)}`, null, 'Fixture product');
  if (!product?.variants?.length) throw new Error('Fixture product has no variants');
  const addresses = await check('addresses', null, 'Fixture addresses', token);
  if (!addresses?.length) throw new Error('Fixture customer has no shipping address');
  console.log('Live fixture preflight passed (customer, variant, shipping address)');
}

async function seed(container) {
  if (!container || execFileSync('docker', ['inspect', '--format',
    '{{index .Config.Labels "customer-ci"}}', container], { encoding: 'utf8' }).trim() !== 'isolated') {
    throw new Error('Expected the isolated MariaDB fixture container');
  }
  const [email, password, slug] = fields.map((name) => process.env[name]);
  if (missing.length || !/^customer-[0-9a-f]+@example\.test$/.test(email) || !/^ci-product-[0-9a-f]+$/.test(slug)) {
    throw new Error('Expected generated synthetic fixture values');
  }
  await check('auth/register', { email, password, firstName: 'Test', lastName: 'Customer' }, 'Fixture registration');
  const [product, variant, warehouse, attribute, value] = Array.from({ length: 5 }, () => randomUUID());
  const sql = `
    START TRANSACTION;
    INSERT INTO products (id,name,slug,status,created_at,updated_at)
      VALUES ('${product}','CI Product','${slug}','PUBLISHED',NOW(),NOW());
    INSERT INTO product_variants (id,product_id,sku,variant_name,base_price,weight_gram,created_at,updated_at)
      VALUES ('${variant}','${product}','CI-SKU','M',189000,300,NOW(),NOW());
    INSERT INTO product_attributes (id,name,code,type,created_at,updated_at)
      VALUES ('${attribute}','CI size','ci-size','VARIANT',NOW(),NOW());
    INSERT INTO product_attribute_values (id,attribute_id,value,display_value,created_at,updated_at)
      VALUES ('${value}','${attribute}','M','M',NOW(),NOW());
    INSERT INTO variant_attribute_values (variant_id,attribute_value_id) VALUES ('${variant}','${value}');
    INSERT INTO warehouses (id,name,code,created_at,updated_at)
      VALUES ('${warehouse}','CI warehouse','CI-WAREHOUSE',NOW(),NOW());
    INSERT INTO inventories (id,variant_id,warehouse_id,on_hand,created_at,updated_at)
      VALUES ('${randomUUID()}','${variant}','${warehouse}',10,NOW(),NOW());
    INSERT INTO addresses (id,customer_id,receiver_name,phone_number,street_address,ward,district,city,is_default,created_at,updated_at)
      SELECT '${randomUUID()}', c.id,'Test Customer','0900000000','1 Test Street','Ward 1','District 1','Ho Chi Minh City',TRUE,NOW(),NOW()
      FROM customers c JOIN users u ON c.user_id=u.id WHERE u.email='${email}';
    COMMIT;`;
  const result = spawnSync('docker', ['exec', '-i', container, 'sh', '-c',
    'MYSQL_PWD="$MARIADB_PASSWORD" exec mariadb --user="$MARIADB_USER" "$MARIADB_DATABASE"'],
  { input: sql, stdio: ['pipe', 'ignore', 'ignore'] });
  if (result.status !== 0) throw new Error('MariaDB fixture seed failed');
}

try {
  const [, , command, container] = process.argv;
  if (command === 'preflight') await preflight();
  else if (command === 'seed') await seed(container);
  else throw new Error('Expected preflight or seed');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
