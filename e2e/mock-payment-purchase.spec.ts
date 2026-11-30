import { expect, request as apiRequest, test, type APIRequestContext } from '@playwright/test';

type ApiEnvelope<T> = {
  data: T;
};

type LoginPayload = {
  accessToken?: string;
  tokens?: {
    accessToken?: string;
  };
};

type ProductListItem = {
  slug: string;
};

type ProductPage = {
  items: ProductListItem[];
};

type CartItem = {
  availableStock: number;
  variantId: string;
};

type Cart = {
  items: CartItem[];
};

type Order = {
  carrierId?: string | null;
  id: string;
  paymentStatus: string | null;
  shippingFee?: number;
  status: string;
};

type Payment = {
  paymentUrl?: string | null;
  status: string;
};

type OrderPreview = {
  carrierId: string | null;
  shippingFee: number;
  totalAmount: number;
};

type CheckoutCarrierOption = {
  id: string;
};

type CheckoutRequestBody = {
  carrierId?: string;
  discountAmount?: number;
  shippingFee?: number;
  totalAmount?: number;
};

const requiredEnvironment = ['E2E_CUSTOMER_EMAIL', 'E2E_CUSTOMER_PASSWORD', 'E2E_PRODUCT_SLUG'] as const;
const missingEnvironment = requiredEnvironment.filter((name) => !process.env[name]?.trim());
const getApiBaseUrl = () => `${(process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080/api/v1').replace(/\/+$/, '')}/`;

const unwrap = <T>(body: unknown): T => {
  if (!body || typeof body !== 'object' || !('data' in body)) {
    throw new Error('Expected an API response envelope containing data.');
  }

  return (body as ApiEnvelope<T>).data;
};

const loginForApi = async (request: APIRequestContext) => {
  const response = await request.post('auth/login', {
    data: {
      email: process.env.E2E_CUSTOMER_EMAIL,
      password: process.env.E2E_CUSTOMER_PASSWORD,
    },
  });
  expect(response.ok(), 'The configured E2E customer must be able to sign in.').toBeTruthy();

  const payload = unwrap<LoginPayload>(await response.json());
  const accessToken = payload.accessToken ?? payload.tokens?.accessToken;
  if (!accessToken) {
    throw new Error('The authentication response did not contain an access token.');
  }

  return accessToken;
};

const createCustomerRequest = (accessToken: string) =>
  apiRequest.newContext({
    baseURL: getApiBaseUrl(),
    extraHTTPHeaders: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

test.describe('Mock payment purchase journey', () => {
  test.skip(missingEnvironment.length > 0, `Set ${missingEnvironment.join(', ')} before running this live E2E suite.`);

  test.afterEach(async ({ page }, info) => {
    if (process.env.CUSTOMER_E2E_SUITE !== 'live' || info.status === info.expectedStatus) return;
    const { origin, pathname } = new URL(page.url());
    const storefront = new URL(process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173');
    if (origin !== storefront.origin || !/^\/(cart|checkout(?:\/[a-z-]+)?|products\/[a-z0-9-]+|payment\/result)$/.test(pathname)) return;
    const path = info.outputPath('masked-checkout.png');
    await page.screenshot({
      path,
      timeout: 3_000,
      mask: [page.locator('input, textarea, [contenteditable], iframe')],
    });
    await info.attach('masked-checkout', { path, contentType: 'image/png' });
  });

  test('purchases a product with Mock payment and persists the paid order', async ({ page }) => {
    const apiBaseUrl = getApiBaseUrl();
    const unauthenticatedApi = await apiRequest.newContext({ baseURL: apiBaseUrl });
    const accessToken = await loginForApi(unauthenticatedApi);
    const customerApi = await createCustomerRequest(accessToken);

    try {
      const clearCartResponse = await customerApi.delete('cart');
      expect(clearCartResponse.ok() || clearCartResponse.status() === 404).toBeTruthy();

      const productListResponse = await customerApi.get('products?page=0&size=100&sort=createdAt,desc');
      expect(productListResponse.ok()).toBeTruthy();
      const productList = unwrap<ProductPage>(await productListResponse.json());
      expect(productList.items.some((product) => product.slug === process.env.E2E_PRODUCT_SLUG)).toBeTruthy();

      await page.goto('/login');
      await page.getByLabel('Địa chỉ email').fill(process.env.E2E_CUSTOMER_EMAIL ?? '');
      await page.getByLabel('Mật khẩu', { exact: true }).fill(process.env.E2E_CUSTOMER_PASSWORD ?? '');
      await page.getByRole('button', { name: 'Đăng nhập' }).click();
      await expect(page).toHaveURL(/\/(?:profile)?$/);

      await page.goto(`/products/${process.env.E2E_PRODUCT_SLUG}`);
      const variantGroups = page.getByRole('main').locator('fieldset').filter({
        has: page.locator('button[aria-pressed]'),
      });
      await expect(variantGroups.first(), 'The fixture product must have selectable variants.').toBeVisible();
      for (const group of await variantGroups.all()) {
        await group.locator('button[aria-pressed]:enabled').first().click();
      }
      await page.getByRole('button', { name: 'Thêm vào giỏ hàng', exact: true }).click();
      await expect(page.getByRole('link', { name: 'Xem giỏ hàng', exact: true })).toBeVisible();

      const cartBeforeOrderResponse = await customerApi.get('cart');
      expect(cartBeforeOrderResponse.ok()).toBeTruthy();
      const cartBeforeOrder = unwrap<Cart>(await cartBeforeOrderResponse.json());
      const selectedItem = cartBeforeOrder.items[0];
      if (!selectedItem) {
        throw new Error('The configured E2E product was not added to the customer cart.');
      }
      expect(selectedItem.availableStock).toBeGreaterThan(1);

      const carrierOptionsResponse = page.waitForResponse(
        (response) => response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/carriers/checkout-options'),
      );
      await page.goto('/cart');
      await page.getByRole('button', { name: 'Tiến hành đặt hàng' }).click();
      await expect(page.getByRole('heading', { name: /Địa chỉ giao hàng|Địa chỉ nhận hàng/ })).toBeVisible();
      const carrierOptionsApiResponse = await carrierOptionsResponse;
      expect(carrierOptionsApiResponse.ok()).toBeTruthy();
      const carrierOptions = unwrap<CheckoutCarrierOption[]>(await carrierOptionsApiResponse.json());

      const carrierRadios = page.locator('input[name="shipping-carrier"]');
      let selectedCarrierId: string | null = null;
      if (carrierOptions.length > 0) {
        await expect(carrierRadios).toHaveCount(carrierOptions.length);
        selectedCarrierId = await carrierRadios.first().inputValue();
        const carrierPreviewResponse = page.waitForResponse((response) => {
          return response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/v1/orders/preview');
        });
        await carrierRadios.first().check({ force: true });
        const previewResponse = await carrierPreviewResponse;
        const previewPayload = previewResponse.request().postDataJSON() as CheckoutRequestBody;
        expect(previewPayload.carrierId).toBe(selectedCarrierId);
        const carrierPreview = unwrap<OrderPreview>(await previewResponse.json());
        expect(carrierPreview.carrierId).toBe(selectedCarrierId);
        expect(carrierPreview.shippingFee).toBeGreaterThanOrEqual(0);
        expect(carrierPreview.totalAmount).toBeGreaterThan(0);
      } else {
        await expect(page.getByRole('heading', { name: /Phương thức vận chuyển|Đơn vị vận chuyển/i })).toBeVisible();
      }

      await page.getByRole('button', { name: /Tiếp tục sang bước thanh toán/i }).click();
      await expect(page.getByRole('heading', { name: /Phương thức thanh toán|Chọn cách bạn thanh toán/ })).toBeVisible();
      await page.getByRole('button', { name: /online/i }).first().click();
      await page.getByRole('button', { name: /Mock payment/ }).click();
      await page.getByRole('button', { name: /Tiếp tục sang bước khuyến mãi/i }).click();
      await page.getByRole('button', { name: /Tiếp tục sang bước xem lại đơn hàng/i }).click();
      const createOrderRequest = page.waitForRequest(
        (request) => request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/api/v1/orders'),
      );
      const createOrderResponse = page.waitForResponse(
        (response) => response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith('/api/v1/orders'),
      );
      await page.getByRole('button', { name: /Đặt hàng và thanh toán/i }).click();
      await expect(page.getByRole('heading', { name: 'Đơn hàng đã được tạo thành công' })).toBeVisible();
      const createOrderPayload = (await createOrderRequest).postDataJSON() as CheckoutRequestBody;
      expect(createOrderPayload.shippingFee).toBeUndefined();
      expect(createOrderPayload.discountAmount).toBeUndefined();
      expect(createOrderPayload.totalAmount).toBeUndefined();
      expect(createOrderPayload.carrierId ?? null).toBe(selectedCarrierId);
      const createdOrder = unwrap<Order>(await (await createOrderResponse).json());
      expect(createdOrder.carrierId ?? null).toBe(selectedCarrierId);
      expect(createdOrder.shippingFee).toBeGreaterThanOrEqual(0);

      const initiatePaymentRequest = page.waitForRequest(
        (request) => request.method() === 'POST' && new URL(request.url()).pathname.endsWith(`/api/v1/payments/order/${createdOrder.id}/initiate`),
      );
      const initiatePaymentResponse = page.waitForResponse(
        (response) => response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith(`/api/v1/payments/order/${createdOrder.id}/initiate`),
      );
      const mockCompletionResponse = page.waitForResponse(
        (response) => response.request().method() === 'GET' && new URL(response.url()).pathname.endsWith('/api/v1/payments/mock/complete'),
      );
      await page.getByRole('button', { name: /Tiếp tục với Mock payment/i }).click();

      const initiatedPaymentRequest = await initiatePaymentRequest;
      expect(initiatedPaymentRequest.postDataJSON()).toEqual({ provider: 'MOCK' });
      expect(initiatedPaymentRequest.headers()['idempotency-key']).toBeTruthy();
      expect((await initiatePaymentResponse).ok()).toBeTruthy();
      expect((await mockCompletionResponse).ok()).toBeTruthy();

      const orderResponse = await customerApi.get(`orders/${createdOrder.id}`);
      expect(orderResponse.ok()).toBeTruthy();
      const order = unwrap<Order>(await orderResponse.json());
      expect(order.paymentStatus).toBe('PAID');
      expect(order.status).toBe('AWAITING_PAYMENT');

      const paymentResponse = await customerApi.get(`payments/order/${createdOrder.id}`);
      expect(paymentResponse.ok()).toBeTruthy();
      expect(unwrap<Payment>(await paymentResponse.json()).status).toBe('PAID');

      await page.goto(`/payment/result?orderId=${createdOrder.id}&provider=MOCK`);
      await expect(page.getByRole('heading', { name: 'Thanh toán thành công.' })).toBeVisible();

      const restockProbeResponse = await customerApi.post('cart/items', {
        data: { variantId: selectedItem.variantId, quantity: 1 },
      });
      expect(restockProbeResponse.ok()).toBeTruthy();
      const restockProbe = unwrap<Cart>(await restockProbeResponse.json());
      const remainingItem = restockProbe.items.find((item) => item.variantId === selectedItem.variantId);
      expect(remainingItem?.availableStock).toBe(selectedItem.availableStock - 1);
    } finally {
      await customerApi.delete('cart');
      await customerApi.dispose();
      await unauthenticatedApi.dispose();
    }
  });
});
