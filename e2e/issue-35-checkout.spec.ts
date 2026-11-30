import { expect, test } from '@playwright/test';

const addresses = ['Nhà riêng', 'Văn phòng'].map((streetAddress, index) => ({
  id: 'address-' + (index + 1), receiverName: 'Trần Thị Mai', phoneNumber: '0900000000',
  streetAddress, ward: 'Cửa Nam', district: 'Hoàn Kiếm', city: 'Hà Nội', isDefault: index === 0,
}));
const items = [{
  id: 'cart-item', variantId: 'variant-1', variantName: 'Xám đá / M', productId: 'product-1', productName: 'Áo blazer',
  unitPrice: 1290000, quantity: 1, availableStock: 2, lineTotal: 1290000,
}];
const cart = { id: 'cart-1', totalItems: 1, subTotal: 1290000, items };
const applicableCode = 'AUREL10-' + 'A'.repeat(92);
const carriers = [
  { id: 'standard', code: 'STANDARD', name: 'Giao tiêu chuẩn', providerType: 'MANUAL' },
  { id: 'express', code: 'EXPRESS', name: 'Giao nhanh', providerType: 'MANUAL' },
];

type OrderInput = { shippingAddressId: string; carrierId: string; paymentMethod: 'COD' | 'ONLINE'; customerNote?: string; voucherCode?: string; confirmationToken?: string };

for (const device of [
  { name: 'Desktop', width: 1280, height: 900, online: false },
  { name: 'Mobile', width: 390, height: 844, online: true },
]) {
  test(device.name + ': checkout, voucher recovery and retry-safe order placement', async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: device.width, height: device.height });
    const requests: Array<{ key: string | undefined; body: OrderInput }> = [];
    let previews = 0;
    let quote = 35000;
    let cancelled = false;
    let verifiedPaid = false;
    let orderConfirmed = false;
    let orderReads = 0;
    let orderCreated = false;
    const order = () => ({
      id: 'order-1', orderCode: 'FS-9042', status: cancelled ? 'CANCELLED' : orderConfirmed ? 'CONFIRMED' : device.online ? 'AWAITING_PAYMENT' : 'PENDING',
      paymentStatus: verifiedPaid ? 'PAID' : 'PENDING', paymentMethod: device.online ? 'ONLINE' : 'COD',
      receiverName: 'Trần Thị Mai', receiverPhone: '0900000000', shippingStreet: 'Văn phòng', shippingCity: 'Hà Nội',
      carrierName: 'Giao tiêu chuẩn', subTotal: 1290000, discountAmount: 0, shippingFee: 45000, totalAmount: 1335000,
      items, createdAt: '2026-11-29T10:00:00Z',
    });
    await page.route('**/api/v1/**', async (route) => {
      const pathname = new URL(route.request().url()).pathname;
      const ok = (data: unknown, status = 200) => route.fulfill({ status, json: { success: true, code: 'SUCCESS', data } });
      const fail = (code: string, status: number) => route.fulfill({ status, json: { success: false, code, message: code } });

      switch (pathname) {
        case '/api/v1/auth/refresh-token':
          return ok({ accessToken: 'checkout-fixture', tokenType: 'Bearer', expiresIn: 900 });
        case '/api/v1/me':
          return ok({ id: 'customer', customerId: 'customer', email: 'fixture@example.test', firstName: 'Mai', lastName: 'Trần', status: 'ACTIVE', roles: ['CUSTOMER'] });
        case '/api/v1/cart':
          return ok(orderCreated ? { ...cart, items: [], subTotal: 0, totalItems: 0 } : cart);
        case '/api/v1/addresses':
          return ok(addresses);
        case '/api/v1/carriers/checkout-options':
          return ok(carriers);
        case '/api/v1/orders/preview': {
          previews += 1;
          const body: OrderInput = route.request().postDataJSON();
          expect(body.carrierId).toBe('standard');
          expect(route.request().headers()['idempotency-key']).toBeUndefined();
          if (body.voucherCode === 'EXPIRED') return fail('VOUCHER_EXPIRED', 422);
          const discount = body.voucherCode === applicableCode ? 129000 : 0;
          return ok({
            carrierId: 'standard', carrierName: 'Giao tiêu chuẩn', shippingServiceName: 'Tiêu chuẩn',
            deliveryEstimate: { basis: 'CARRIER_HANDOVER', minBusinessDays: 2, maxBusinessDays: 3 },
            paymentMethod: body.paymentMethod, subTotal: cart.subTotal, discountAmount: discount, shippingFee: quote,
            totalAmount: cart.subTotal + quote - discount, voucherCode: body.voucherCode?.toLowerCase(), confirmationToken: 'quote-' + quote,
          });
        }
        case '/api/v1/orders':
          requests.push({ key: route.request().headers()['idempotency-key'], body: route.request().postDataJSON() });
          if (requests.length === 1) {
            quote = 45000;
            return fail('CHECKOUT_PRICE_CHANGED', 409);
          }
          if (requests.length === 2) {
            await new Promise((resolve) => setTimeout(resolve, 350));
            return fail('IDEMPOTENCY_REQUEST_IN_PROGRESS', 409);
          }
          orderCreated = true;
          return ok(order(), 201);
        case '/api/v1/orders/order-1':
          orderReads += 1;
          return ok(order());
        default:
          return ok([]);
      }
    });
    const checkWidth = async () => {
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(device.width);
      await expect(page.locator('main h1')).toHaveCount(1);
    };
    const checkStickySummary = async () => {
      if (device.name !== 'Desktop') return;

      await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }));
      const top = (selector: string) => page.locator(selector).evaluate((element) => Math.round(element.getBoundingClientRect().top));
      await expect.poll(() => top('.checkout-header')).toBe(0);
      await expect.poll(() => top('.checkout-aside')).toBe(96);
    };

    await page.goto('/checkout/address?selectedAddressId=address-1');
    await expect(page.getByRole('button', { name: /Nhà riêng/ })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /Văn phòng/ }).click();
    await expect(page.getByRole('button', { name: /Văn phòng/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('link', { name: 'Chỉnh sửa' }).last()).toHaveAttribute('href', '/profile/addresses/address-2/edit?returnTo=checkout');
    expect(previews).toBe(0);
    await page.getByText('Giao tiêu chuẩn', { exact: true }).click();
    await expect(page.getByText(/Dự kiến 2–3 ngày/)).toBeVisible();
    expect(previews).toBe(1);
    await checkWidth();
    await page.getByRole('button', { name: /Tiếp tục sang bước thanh toán/ }).click();

    await expect(page).toHaveURL(/\/checkout\/payment$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await page.getByRole('button', { name: /Thanh toán trực tuyến/ }).click();
    await expect(page.getByRole('button', { name: /Ví điện tử MoMo/ })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /PayPal Quốc tế/ }).click();
    await expect(page.getByRole('button', { name: /PayPal Quốc tế/ })).toHaveAttribute('aria-pressed', 'true');
    if (device.online) {
      await page.getByRole('button', { name: /Ví điện tử MoMo/ }).click();
    } else {
      await page.getByRole('button', { name: /Thanh toán khi nhận hàng/ }).click();
      await expect(page.getByRole('button', { name: /Ví điện tử MoMo/ })).toHaveCount(0);
    }
    if (device.online) {
      await page.getByRole('link', { name: 'Đổi địa chỉ giao hàng' }).click();
      await expect(page).toHaveURL(/\/checkout\/address$/);
      await expect(page.getByRole('button', { name: /Văn phòng/ })).toHaveAttribute('aria-pressed', 'true');
      await page.getByRole('button', { name: /Tiếp tục sang bước thanh toán/ }).click();
      await expect(page.getByRole('button', { name: /Thanh toán trực tuyến/ })).toHaveAttribute('aria-pressed', 'true');
    }
    await page.getByLabel(/Ghi chú đơn hàng/).fill('Gọi trước khi giao');
    await checkWidth();
    await checkStickySummary();
    await page.getByRole('button', { name: /Tiếp tục sang bước khuyến mãi/ }).click();

    const voucher = page.getByLabel('Nhập mã ưu đãi');
    await voucher.fill('EXPIRED');
    await page.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    await expect(page.getByText('Mã ưu đãi đã hết hạn.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Tiếp tục sang bước xem lại/ })).toBeDisabled();
    await voucher.fill(applicableCode.toLowerCase());
    await page.getByRole('button', { name: 'Áp dụng', exact: true }).click();
    await expect(page.getByText('Đang áp dụng')).toBeVisible();
    await expect(page.getByText(/Giảm 129\.000/)).toBeVisible();
    await expect(page.getByRole('heading', { name: new RegExp('^' + applicableCode + '$', 'i') })).toBeVisible();
    for (const width of device.online ? [320, 390, 768, 1024] : [1280]) {
      await page.setViewportSize({ width, height: device.height });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await expect(page.getByRole('button', { name: 'Áp dụng', exact: true })).toBeInViewport();
      if (width < 768) {
        await expect(page.getByRole('navigation', { name: 'Các bước thanh toán' }).getByText('Xem lại', { exact: true })).toBeVisible();
      }
    }
    await page.setViewportSize({ width: device.width, height: device.height });
    await checkWidth();
    await page.getByRole('button', { name: 'Tiếp tục không dùng mã' }).click();

    await expect(page).toHaveURL(/\/checkout\/review$/);
    await checkWidth();
    const place = page.getByRole('button', { name: /^Đặt hàng/ });
    await expect(place).toHaveText(/1\.325\.000/);
    if (!device.online) {
      const firstStep = page.getByRole('navigation', { name: 'Các bước thanh toán' }).getByText('Địa chỉ nhận hàng', { exact: true });
      await expect.poll(() => firstStep.evaluate((element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      })).toBe(true);
    }
    await checkStickySummary();
    await place.click();
    await expect(page.getByText('Thông tin giá hoặc ưu đãi đã thay đổi')).toBeVisible();
    await expect(place).toHaveText(/1\.335\.000/);
    await place.click();
    await expect(page.getByRole('button', { name: /Đang tạo đơn/ })).toBeDisabled();
    await page.getByRole('button', { name: 'Kiểm tra lại' }).click();
    await expect(page).toHaveURL(/\/checkout\/confirmation$/);

    await expect(page.getByRole('heading', { name: 'Đơn hàng đã được tạo thành công' })).toBeVisible();
    await expect(page.getByText('Văn phòng', { exact: false })).toBeVisible();
    await expect(page.getByText('0900000000')).toBeVisible();
    expect(requests).toHaveLength(3);
    expect(requests[0].key).toBeTruthy();
    expect(requests[1].key).not.toBe(requests[0].key);
    expect(requests[1]).toEqual(requests[2]);
    expect(requests[0].body.confirmationToken).toBe('quote-35000');
    expect(requests[1].body).toEqual({
      shippingAddressId: 'address-2', carrierId: 'standard', paymentMethod: device.online ? 'ONLINE' : 'COD',
      customerNote: 'Gọi trước khi giao', voucherCode: '', confirmationToken: 'quote-45000',
    });
    await checkWidth();

    const pay = page.getByRole('button', { name: /Mở cổng thanh toán MoMo/ });
    if (device.online) {
      await expect(pay).toBeVisible();
      expect(orderReads).toBe(1);
      const paymentStatus = page.getByText('Trạng thái thanh toán', { exact: true }).locator('..');
      await expect(paymentStatus.getByText('Chờ thanh toán', { exact: true })).toBeVisible();
      verifiedPaid = true;
      await page.reload();
      await expect(paymentStatus.getByText('Đã thanh toán', { exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Đã ghi nhận thanh toán' })).toBeVisible();
      await expect(page.getByText(/đơn hàng đang chờ thanh toán online/i)).toHaveCount(0);
      await expect(pay).toHaveCount(0);
      orderConfirmed = true;
      await page.reload();
      await expect(page.locator('.checkout-confirmation-meta').getByText('Đã xác nhận', { exact: true })).toBeVisible();
      await expect(paymentStatus.getByText('Đã thanh toán', { exact: true })).toBeVisible();
      await expect(pay).toHaveCount(0);
      cancelled = true;
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Đã ghi nhận thanh toán, đơn đã hủy' })).toBeVisible();
      await expect(page.getByText(/đối soát và hoàn tiền thủ công/)).toBeVisible();
      await expect(pay).toHaveCount(0);
    } else {
      await expect(page.getByText(/lên đến 24 giờ/)).toBeVisible();
      await expect(pay).toHaveCount(0);
      expect(orderReads).toBe(0);
    }
  });
}
