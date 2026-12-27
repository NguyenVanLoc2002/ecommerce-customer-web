import { expect, test, type Page } from '@playwright/test';

const orderId = 'order-lifecycle-review';

const apiEnvelope = <T,>(data: T) => ({ success: true, code: 'SUCCESS', message: 'ok', data, timestamp: '2026-11-23T00:00:00Z' });

const order = {
  id: orderId,
  orderCode: 'FS-37001',
  customerId: 'customer-review',
  status: 'COMPLETED',
  paymentMethod: 'ONLINE',
  paymentStatus: 'PAID',
  carrierId: null,
  carrierCode: null,
  carrierName: null,
  carrierProviderType: null,
  shippingReceiverName: 'Demo Customer',
  shippingPhoneNumber: '0900000000',
  shippingStreetAddress: '10 Sample Street',
  shippingWard: 'Ward 1',
  shippingDistrict: 'District 1',
  shippingCity: 'Ho Chi Minh City',
  shippingPostalCode: null,
  subTotal: 2210000,
  discountAmount: 0,
  shippingFee: 0,
  totalAmount: 2210000,
  voucherCode: null,
  customerNote: null,
  items: [
    {
      id: 'item-review',
      productId: 'product-review',
      productSlug: 'linen-shirt',
      productName: 'Áo sơ mi linen',
      brandName: 'Fashion Shop',
      variantId: 'variant-review',
      variantName: 'Natural / M',
      sku: 'LINEN-M',
      unitPrice: 2210000,
      salePrice: null,
      quantity: 1,
      lineTotal: 2210000,
      productImageUrl: null,
    },
  ],
  createdAt: '2026-11-23T00:00:00Z',
  updatedAt: '2026-11-23T00:30:00Z',
  totalItems: 1,
};

const installAuthenticatedSession = async (page: Page) => {
  await page.route('**/api/v1/auth/refresh-token', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(apiEnvelope({ accessToken: 'review-token', tokenType: 'Bearer', expiresIn: 900 })),
    }),
  );
  await page.route('**/api/v1/me', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(
        apiEnvelope({
          id: 'customer-review',
          email: 'review@example.test',
          firstName: 'Demo',
          lastName: 'Customer',
          phoneNumber: '0900000000',
          status: 'ACTIVE',
          roles: ['CUSTOMER'],
          customerId: 'customer-review',
          gender: null,
          birthDate: null,
          avatarUrl: null,
          loyaltyPoints: 0,
          createdAt: '2026-11-01T00:00:00Z',
        }),
      ),
    }),
  );
};



const review = {
  id: 'review-37', orderId, orderItemId: 'previous-order-item', productId: 'product-review',
  productSlug: 'linen-shirt', productName: 'Áo sơ mi linen', rating: 5,
  comment: 'Chất liệu nhẹ và phom dáng vừa vặn.', status: 'PENDING',
  createdAt: order.createdAt,
};
const paged = <T,>(items: T[]) => ({ items, page: 0, size: 20, totalItems: items.length, totalPages: 1, hasNext: false, hasPrevious: false });

test('retries an interrupted image, drops removed attachments and loads owner thumbnails on demand', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await installAuthenticatedSession(page);
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX2sAAAAASUVORK5CYII=', 'base64',
  );
  const file = (name: string) => ({ name, mimeType: 'image/png', buffer: png });
  const uploaded: string[] = [];
  let submitCount = 0;
  let detailCount = 0;
  let thumbnailCount = 0;
  let selectionAttempts = 0;
  const submitted = { ...review, orderItemId: order.items[0].id, mediaCount: 1 };
  const media = [{ assetId: 'retained-image', type: 'IMAGE', width: 1, height: 1, position: 0 }];

  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.slice('/api/v1'.length);
    if (path === '/auth/refresh-token' || path === '/me') return route.fallback();
    if (path === '/orders/' + orderId) return route.fulfill({ json: apiEnvelope(order) });
    if (path === '/reviews/my/order-items') {
      return route.fulfill({ json: apiEnvelope(submitCount ? [submitted.orderItemId] : []) });
    }
    if (path === '/reviews/media/uploads') {
      const body = route.request().postData() ?? '';
      expect(route.request().headers()['content-type']).toMatch(/^multipart\/form-data; boundary=/);
      expect(url.searchParams.get('orderItemId')).toBe(submitted.orderItemId);
      expect(body).toContain('name="file"');
      const name = body.includes('filename="retained.png"') ? 'retained-image' : 'removed-image';
      uploaded.push(name);
      if (name === 'retained-image' && ++selectionAttempts === 1) return route.abort('connectionreset');
      return route.fulfill({ json: apiEnvelope({ assetId: name, expiresAt: '2099-01-01T00:00:00Z' }) });
    }
    if (path === '/reviews' && route.request().method() === 'POST') {
      submitCount += 1;
      expect(route.request().postDataJSON()).toEqual({
        orderItemId: submitted.orderItemId, rating: 5, comment: submitted.comment, mediaAssetIds: ['retained-image'],
      });
      return route.fulfill({ json: apiEnvelope(submitted) });
    }
    if (path === '/reviews/my') return route.fulfill({ json: apiEnvelope(paged([submitted])) });
    if (path === '/reviews/my/rating-counts') return route.fulfill({ json: apiEnvelope([{ rating: 5, count: 1 }]) });
    if (path === '/reviews/my/' + submitted.id) {
      detailCount += 1;
      return route.fulfill({ json: apiEnvelope({ ...submitted, media }) });
    }
    if (path === '/reviews/my/' + submitted.id + '/media/retained-image') {
      thumbnailCount += 1;
      expect(route.request().headers().authorization).toBe('Bearer review-token');
      expect(url.searchParams.get('thumbnail')).toBe('true');
      return thumbnailCount === 1 ? route.abort('connectionreset') : route.fulfill({ body: png, contentType: 'image/png' });
    }
    return route.fulfill({ json: apiEnvelope(paged([])) });
  });

  await page.goto('/orders/' + orderId + '/review');
  const picker = page.getByLabel('Ảnh đính kèm (tùy chọn)');
  await picker.setInputFiles({ name: 'video.mp4', mimeType: 'video/mp4', buffer: png });
  await expect(page.getByText(/video\.mp4: chọn ảnh/)).toBeVisible();
  expect(uploaded).toHaveLength(0);
  await picker.setInputFiles([file('retained.png'), file('removed.png')]);
  await expect(page.getByRole('img', { name: 'Xem trước retained.png' })).toBeVisible();
  await expect(page.getByText('Không thể tải ảnh lên. Vui lòng thử lại.')).toBeVisible();
  const submit = page.getByRole('button', { name: 'Gửi đánh giá' });
  await expect(submit).toBeDisabled();
  await page.getByRole('button', { name: 'Bỏ ảnh removed.png' }).click();
  await page.getByRole('button', { name: 'Thử tải lại retained.png' }).click();
  await expect(page.getByText('Đã tải lên', { exact: true })).toHaveCount(1);
  expect(uploaded).toEqual(['retained-image', 'removed-image', 'retained-image']);
  await page.getByRole('button', { name: 'Rate 5 stars' }).click();
  await page.getByLabel('Nhận xét').fill(submitted.comment);
  await submit.evaluate((button: HTMLButtonElement) => {
    button.form?.requestSubmit();
    button.form?.requestSubmit();
  });
  await expect(page.getByText('Review submitted.', { exact: true })).toBeVisible();
  expect(submitCount).toBe(1);

  await page.getByRole('link', { name: 'View my reviews' }).click();
  const showImages = page.getByRole('button', { name: 'Xem 1 ảnh đính kèm' });
  await expect(showImages).toBeVisible();
  expect(detailCount).toBe(0);
  expect(thumbnailCount).toBe(0);
  await showImages.click();
  await page.getByRole('button', { name: 'Thử tải lại ảnh đánh giá 1' }).click();
  const image = page.getByRole('img', { name: 'Ảnh đánh giá 1', exact: true });
  await expect(image).toHaveAttribute('src', /^blob:/);
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(1);
  expect(detailCount).toBe(1);
  expect(thumbnailCount).toBe(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('order lifecycle and review screens render at desktop and mobile widths', async ({ page }) => {
  test.setTimeout(120000);
  await installAuthenticatedSession(page);
  let reviewRequests = 0;
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname.slice('/api/v1'.length);
    if (path === '/auth/refresh-token' || path === '/me') return route.fallback();
    let data: unknown;
    if (path === '/orders') data = paged([{
      ...order,
      totalItems: 4,
      totalAmount: 4990000,
      itemsPreview: [
        { ...order.items[0], productImageUrl: '/src/features/home/assets/home-editorial-approved.jpg' },
        { ...order.items[0], id: 'item-preview-2', productName: 'Quần dài xếp ly', variantName: 'Than chì / M', productImageUrl: '/src/features/home/assets/home-hero-approved.jpg', lineTotal: 990000 },
        { ...order.items[0], id: 'item-preview-3', productName: 'Áo blazer dáng suông', variantName: 'Xám đá / M', lineTotal: 1290000 },
      ],
      remainingItemLines: 1,
    }]);
    if (path === '/orders/' + orderId) data = order;
    if (path === '/orders/' + orderId + '/returns') data = { eligibleItems: [], requests: [] };
    if (path === '/reviews/my/rating-counts') data = [{ rating: 5, count: 1 }];
    if (path === '/reviews/my') {
      const rating = new URL(route.request().url()).searchParams.get('rating');
      data = paged(rating === null || rating === '5' ? [review] : []);
    }
    if (path === '/reviews/my/order-items') {
      expect(new URL(route.request().url()).searchParams.get('orderId')).toBe(orderId);
      data = reviewRequests ? ['item-review'] : [];
    }
    if (path === '/reviews' && route.request().method() === 'POST') {
      reviewRequests += 1;
      expect(route.request().postDataJSON()).toEqual({ orderItemId: 'item-review', rating: 5, comment: review.comment });
      data = { ...review, orderItemId: 'item-review' };
    }
    if (path === '/shipments/order/' + orderId) data = {
      id: 'shipment-37', orderId, orderCode: order.orderCode, shipmentCode: 'SHP-37', carrier: 'Vận chuyển mẫu',
      trackingNumber: 'TRACK-37', status: 'IN_TRANSIT', estimatedDeliveryDate: null, deliveredAt: null,
      shippingFee: 0, note: null, events: [{ id: 'event-37', status: 'IN_TRANSIT', location: 'Hà Nội', description: 'Đã bàn giao', eventTime: order.createdAt }],
      createdAt: order.createdAt, updatedAt: order.updatedAt,
    };
    if (path === '/invoices/order/' + orderId) data = {
      ...order, orderId, invoiceCode: 'INV-37', status: 'PAID', issuedAt: order.createdAt, paidAt: order.updatedAt,
      billingReceiverName: order.shippingReceiverName, billingPhoneNumber: order.shippingPhoneNumber,
      billingStreetAddress: order.shippingStreetAddress, billingWard: order.shippingWard,
      billingCity: order.shippingCity, discountAmount: 0,
    };
    if (path === '/payments/order/' + orderId) data = {
      id: 'payment-37', orderId, orderCode: order.orderCode, paymentCode: 'PAY-37',
      method: 'ONLINE', status: 'PAID', amount: order.totalAmount, paidAt: order.updatedAt, createdAt: order.createdAt,
      transactions: [{ id: 'trans-37', transactionCode: 'TXN-37', status: 'PAID', amount: order.totalAmount,
        method: 'ONLINE', provider: 'MOMO', providerTxnId: null, referenceType: 'ORDER', referenceId: orderId,
        note: null, createdAt: order.updatedAt }],
    };
    return route.fulfill({ json: apiEnvelope(data ?? paged([])) });
  });
  const screens = [
    ['/orders', 'orders', '#FS-37001'],
    ['/orders/' + orderId, 'detail', 'Sản phẩm trong đơn'],
    ['/orders/' + orderId + '/tracking', 'tracking', 'Hành trình vận chuyển'],
    ['/orders/' + orderId + '/invoice', 'invoice', 'Hóa đơn INV-37'],
    ['/orders/' + orderId + '/review', 'review', 'Mức độ hài lòng'],
    ['/profile/reviews', 'my-reviews', 'Chất liệu nhẹ và phom dáng vừa vặn.'],
  ];
  for (const [width, device] of [[1280, 'desktop'], [390, 'mobile']] as const) {
    await page.setViewportSize({ width, height: 900 });
    for (const [path, screen, content] of screens) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByText(content, { exact: true })).toBeVisible();
      if (screen === 'orders') {
        const products = page.getByRole('list', { name: 'Sản phẩm trong đơn' });
        await expect(products.getByRole('listitem')).toHaveCount(3);
        await expect(products.getByText('Quần dài xếp ly')).toBeVisible();
        await expect(page.getByRole('link', { name: 'Xem thêm 1 dòng sản phẩm' })).toHaveAttribute('href', '/orders/' + orderId);
      }
      if (screen === 'detail') await expect(page.getByText('TXN-37', { exact: true })).toBeVisible();
      if (screen === 'tracking') {
        await expect(page.getByRole('heading', { name: 'Sản phẩm trong đơn (1)' })).toBeVisible();
        await expect(page.getByText('10 Sample Street', { exact: false })).toBeVisible();
      }
      if (screen === 'invoice') {
        const print = page.getByRole('button', { name: 'In hóa đơn' });
        await expect(print).toBeEnabled();
        await page.emulateMedia({ media: 'print' });
        await expect(page.getByRole('heading', { name: 'Hóa đơn INV-37' })).toBeVisible();
        await expect(page.getByText('Tổng thanh toán', { exact: true })).toBeVisible();
        await expect(print).toBeHidden();
        await page.emulateMedia({ media: 'screen' });
      }
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({ path: test.info().outputPath(screen + '-' + device + '.png'), fullPage: true });
    }
  }

  await page.getByRole('button', { name: '4 sao (0)' }).click();
  await expect(page.getByText('Chưa có đánh giá ở mức sao này', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '5 sao (1)' }).click();
  await expect(page.getByText(review.comment, { exact: true })).toBeVisible();

  await page.goto('/orders/' + orderId + '/review', { waitUntil: 'domcontentloaded' });
  const submit = page.getByRole('button', { name: 'Gửi đánh giá' });
  await submit.click();
  await expect(page.getByText('Select a rating before you submit.')).toBeVisible();
  expect(reviewRequests).toBe(0);
  await page.getByRole('button', { name: 'Rate 5 stars' }).click();
  await page.getByLabel('Nhận xét').fill(review.comment);
  await submit.click();
  await expect(page.getByText('Review submitted.', { exact: true })).toBeVisible();
  expect(reviewRequests).toBe(1);

  await page.route('**/api/v1/shipments/order/*', (route) =>
    route.fulfill({ status: 404, json: { success: false, code: 'SHIPMENT_NOT_FOUND' } }));
  await page.goto('/orders/' + orderId + '/tracking', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Chưa tạo vận đơn.', { exact: true })).toBeVisible();

  await page.route('**/api/v1/invoices/order/*', (route) =>
    route.fulfill({ status: 404, json: { success: false, code: 'INVOICE_NOT_FOUND' } }));
  await page.goto('/orders/' + orderId + '/invoice', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Hóa đơn chưa được phát hành')).toBeVisible();
  await expect(page.getByRole('button', { name: 'In hóa đơn' })).toBeDisabled();
});

test('applies server filters before pagination and preserves them on the next page', async ({ page }) => {
  await installAuthenticatedSession(page);
  const requests: URL[] = [];
  await page.route('**/api/v1/orders', (route) => route.fulfill({ json: apiEnvelope({
    ...paged([order]), totalItems: 21, totalPages: 2, hasNext: true,
  }) }));
  await page.route('**/api/v1/orders?*', (route) => {
    const url = new URL(route.request().url());
    requests.push(url);
    const isNextPage = url.searchParams.get('page') === '1';
    return route.fulfill({ json: apiEnvelope({
      ...paged([{ ...order, orderCode: isNextPage ? 'FS-37002' : order.orderCode }]),
      page: isNextPage ? 1 : 0, totalItems: 21, totalPages: 2, hasNext: !isNextPage, hasPrevious: isNextPage,
    }) });
  });

  await page.goto('/orders', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Đã giao thành công' }).click();
  await page.getByRole('searchbox', { name: 'Tìm theo mã đơn hoặc tên sản phẩm' }).fill('  Áo sơ mi  ');
  await page.getByLabel('Từ ngày').fill('2026-11-01');
  await page.getByRole('button', { name: 'Lọc', exact: true }).click();
  await expect(page.getByText('Trang 1 / 2', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Trang tiếp' }).click();
  await expect(page.getByRole('heading', { name: '#FS-37002' })).toBeVisible();
  await expect(page.getByText('Trang 2 / 2', { exact: true })).toBeVisible();
  const nextRequest = requests.at(-1)?.searchParams;
  expect(nextRequest?.get('page')).toBe('1');
  expect(nextRequest?.get('statuses')).toBe('DELIVERED,COMPLETED');
  expect(nextRequest?.get('keyword')).toBe('Áo sơ mi');
  expect(nextRequest?.get('createdFrom')).toBe('2026-11-01');
});

test('disables already reviewed order items using the order-specific lookup', async ({ page }) => {
  await installAuthenticatedSession(page);
  await page.route('**/api/v1/orders/' + orderId, (route) => route.fulfill({ json: apiEnvelope(order) }));
  await page.route('**/api/v1/reviews/my/order-items?*', (route) => route.fulfill({ json: apiEnvelope(['item-review']) }));

  await page.goto('/orders/' + orderId + '/review', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Review already submitted.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gửi đánh giá' })).toHaveCount(0);
});

for (const cancellationSucceeds of [true, false]) {
  test(cancellationSucceeds ? 'offers reorder after confirmed cancellation' : 'refreshes order after a cancellation conflict', async ({ page }) => {
    await installAuthenticatedSession(page);
    let currentOrder = { ...order, status: 'PENDING', paymentMethod: 'COD', paymentStatus: 'PENDING', canCancel: true };
    await page.route('**/api/v1/**', (route) => {
      const path = new URL(route.request().url()).pathname.slice('/api/v1'.length);
      if (path === '/auth/refresh-token' || path === '/me') return route.fallback();
      if (path === '/orders/' + orderId) return route.fulfill({ json: apiEnvelope(currentOrder) });
      if (path === '/orders/' + orderId + '/returns') {
        return route.fulfill({ json: apiEnvelope({ eligibleItems: [], requests: [] }) });
      }
      if (path === '/orders/my/' + orderId + '/cancel' && route.request().method() === 'POST') {
        currentOrder = { ...currentOrder, status: cancellationSucceeds ? 'CANCELLED' : 'CONFIRMED', canCancel: false };
        if (cancellationSucceeds) return route.fulfill({ json: apiEnvelope(currentOrder) });
        return route.fulfill({ status: 409, json: { success: false, code: 'ORDER_CANNOT_CANCEL' } });
      }
      if (path === '/payments/order/' + orderId) {
        return route.fulfill({ status: 404, json: { success: false, code: 'PAYMENT_NOT_FOUND' } });
      }
      return route.fulfill({ json: apiEnvelope(paged([])) });
    });

    await page.goto('/orders/' + orderId, { waitUntil: 'domcontentloaded' });
    const reorderLink = page.getByRole('link', { name: 'Chọn sản phẩm để đặt lại' });
    await expect(reorderLink).toHaveCount(0);
    await expect(page.getByText('Sửa địa chỉ trong tài khoản', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Hủy đơn hàng', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Hủy đơn hàng', exact: true }).click();

    if (cancellationSucceeds) {
      await expect(reorderLink).toBeVisible();
      await expect(reorderLink).toHaveAttribute('href', '/products');
    } else {
      await expect(page.getByText('Nếu cần thay đổi đơn này, hãy liên hệ bộ phận hỗ trợ.')).toBeVisible();
      await expect(reorderLink).toHaveCount(0);
    }
    await expect(page.getByRole('button', { name: 'Hủy đơn hàng', exact: true })).toHaveCount(0);
  });
}
