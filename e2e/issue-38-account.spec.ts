import { expect, test, type Page, type Route } from '@playwright/test';

const timestamp = '2026-11-25T00:00:00Z';
const profile = {
  id: 'review-customer', customerId: 'review-customer', firstName: 'Thị Mai', lastName: 'Trần',
  email: 'mai@example.test', phoneNumber: '0901234321', gender: 'FEMALE', birthDate: '1994-08-15',
  status: 'ACTIVE', roles: ['CUSTOMER'], avatarUrl: null, loyaltyPoints: 120, createdAt: timestamp,
};
const home = {
  id: 'review-home', receiverName: 'Trần Thị Mai', phoneNumber: profile.phoneNumber, label: 'Nhà riêng',
  streetAddress: '123 Phố Huế', ward: 'Phường Ba Đình', district: null, city: 'Thành phố Hà Nội', provinceCode: '01', wardCode: '00004',
  postalCode: '100000', addressType: 'SHIPPING', isDefault: true, fullAddress: null, createdAt: timestamp,
};
const office = {
  ...home, id: 'review-office', receiverName: 'Trần Thị Mai (Công tác)', label: 'Văn phòng',
  streetAddress: '45 Lê Thánh Tôn', ward: 'Phường Sài Gòn', district: null, city: 'Thành phố Hồ Chí Minh', provinceCode: '79', wardCode: '26740',
  addressType: 'BOTH', postalCode: '700000', isDefault: false,
};
const sessions = [
  { id: 'current', userAgent: 'Mozilla/5.0 (Macintosh) Chrome/130.0.0.0', lastRefreshedAt: timestamp, expiresAt: timestamp, current: true },
  { id: 'other', userAgent: 'Mozilla/5.0 (iPhone) Version/18.0 Safari/604.1', lastRefreshedAt: timestamp, expiresAt: timestamp, current: false },
];

const ok = (route: Route, data: unknown, status = 200) =>
  route.fulfill({ status, json: { success: true, code: 'SUCCESS', message: 'ok', data, timestamp } });

const fail = (route: Route, status: number, code: string, message: string, errors: { field: string; message: string }[] = []) =>
  route.fulfill({ status, json: { success: false, code, message, errors, timestamp } });

const evidence = (page: Page, name: string) => page.screenshot({
  path: test.info().outputPath(name + '.png'),
  fullPage: true,
  animations: 'disabled',
});

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/**', (route) => ok(route, []));
  await page.route('**/api/v1/auth/refresh-token', (route) => ok(route, { accessToken: 'review-session', tokenType: 'Bearer', expiresIn: 900 }));
  await page.route('**/api/v1/me', (route) => ok(route, profile));
  await page.route('**/api/v1/addresses', (route) => ok(route, [home, office]));
  await page.route('**/api/v1/addresses/review-home', (route) => ok(route, home));
  await page.route('**/api/v1/locations/provinces', (route) => ok(route, [home, office].map(({ provinceCode, city }) => ({ code: provinceCode, name: city }))));
  for (const address of [home, office]) {
    await page.route(`**/api/v1/locations/provinces/${address.provinceCode}/wards`, (route) =>
      ok(route, [{ code: address.wardCode, name: address.ward, provinceCode: address.provinceCode }]),
    );
  }
});

test('profile validation, pending and success preserve the PATCH contract', async ({ page }) => {
  let patches = 0;
  let finishPatch = () => {};
  const pending = new Promise<void>((resolve) => { finishPatch = resolve; });
  await page.route('**/api/v1/me', async (route) => {
    if (route.request().method() === 'GET') return ok(route, profile);
    patches += 1;
    expect(route.request().method()).toBe('PATCH');
    expect(route.request().headers().authorization).toBe('Bearer review-session');
    expect(route.request().postDataJSON()).toEqual({
      firstName: 'Thị An', lastName: 'Trần', phoneNumber: profile.phoneNumber, gender: 'FEMALE', birthDate: '1994-08-15',
    });
    await pending;
    await ok(route, { ...profile, firstName: 'Thị An' });
  });

  await page.goto('/profile');
  await expect(page.getByLabel('Địa chỉ email')).toHaveAttribute('readonly', '');
  await page.getByLabel('Tên', { exact: true }).fill('A');
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.getByLabel('Tên', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  expect(patches).toBe(0);
  await page.getByLabel('Tên', { exact: true }).fill('Thị An');
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await expect(page.getByRole('button', { name: 'Lưu thay đổi' })).toBeDisabled();
  finishPatch();
  await expect(page.getByText('Đã cập nhật hồ sơ')).toBeVisible();
  expect(patches).toBe(1);
});

test('birthday uses desktop date parts and the same date contract on mobile', async ({ page }) => {
  let birthDate = profile.birthDate;
  const savedDates: string[] = [];
  await page.route('**/api/v1/me', (route) => {
    if (route.request().method() === 'PATCH') {
      birthDate = route.request().postDataJSON().birthDate;
      savedDates.push(birthDate);
    }
    return ok(route, { ...profile, birthDate, emailVerified: true });
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/profile');
  const birthday = page.getByRole('group', { name: 'Ngày sinh' });
  const day = birthday.getByRole('combobox', { name: 'Ngày', exact: true });
  const month = birthday.getByRole('combobox', { name: 'Tháng' });
  const year = birthday.getByRole('combobox', { name: 'Năm' });
  const save = page.getByRole('button', { name: 'Lưu thay đổi' });
  await expect(page.getByText('Email đã xác thực')).toBeVisible();
  await expect(day).toHaveValue('15');
  await expect(month).toHaveValue('08');
  await expect(year).toHaveValue('1994');

  await month.selectOption('');
  await save.click();
  await expect(birthday.getByRole('alert')).toBeVisible();
  await month.selectOption('02');
  await day.selectOption('29');
  await save.click();
  await expect(day).toHaveAttribute('aria-invalid', 'true');
  expect(savedDates).toEqual([]);
  await year.selectOption('2000');
  await save.click();
  await expect(day).not.toHaveAttribute('aria-invalid', 'true');
  await expect.poll(() => savedDates).toEqual(['2000-02-29']);

  await page.setViewportSize({ width: 390, height: 844 });
  const nativeDate = page.getByLabel('Ngày sinh', { exact: true });
  await expect(day).toBeHidden();
  await expect(nativeDate).toHaveValue('2000-02-29');
  await nativeDate.fill('2001-01-01');
  await save.click();
  await expect.poll(() => savedDates).toEqual(['2000-02-29', '2001-01-01']);
});

test('profile renders backend membership progress and the highest tier', async ({ page }) => {
  let membership: {
    tier: string;
    nextTier: string | null;
    availablePoints: number;
    qualifyingPoints: number;
    pointsToNextTier: number;
    progressPercent: number;
  } = {
    tier: 'SILVER', nextTier: 'GOLD', availablePoints: 120, qualifyingPoints: 650,
    pointsToNextTier: 850, progressPercent: 15,
  };
  await page.route('**/api/v1/me', (route) => ok(route, { ...profile, membership }));
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/profile');
    await expect(page.getByRole('progressbar', { name: 'Tiến độ lên hạng Vàng' })).toHaveAttribute('value', '15');
    await expect(page.getByText('Còn 850 điểm để lên hạng Vàng').filter({ visible: true })).toBeVisible();
  }

  membership = { ...membership, tier: 'DIAMOND', nextTier: null, qualifyingPoints: 3000,
    pointsToNextTier: 0, progressPercent: 100 };
  await page.reload();
  await expect(page.getByText('Bạn đã đạt hạng cao nhất.').filter({ visible: true })).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveCount(0);
});

test('password confirmation and server error, then existing sign-in redirect', async ({ page }) => {
  let changes = 0;
  await page.route('**/api/v1/account/password/change', (route) => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().headers().authorization).toBe('Bearer review-session');
    expect(route.request().postDataJSON()).toEqual({
      currentPassword: 'DemoOld123', newPassword: 'DemoNext123', confirmPassword: 'DemoNext123',
    });
    changes += 1;
    return changes === 1 ? fail(route, 422, 'TEST_PASSWORD_ERROR', 'Vui lòng thử lại mật khẩu.') : ok(route, null);
  });
  await page.goto('/profile/security');
  const current = page.getByLabel('Mật khẩu hiện tại', { exact: true });
  await current.fill('DemoOld123');
  await page.getByRole('button', { name: 'Hiện mật khẩu hiện tại' }).click();
  await expect(current).toHaveAttribute('type', 'text');
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill('DemoNext123');
  const confirm = page.getByLabel('Xác nhận mật khẩu mới', { exact: true });
  await confirm.fill('Different123');
  const submit = page.getByRole('button', { name: 'Cập nhật mật khẩu' });
  await submit.click();
  await expect(confirm).toHaveAttribute('aria-invalid', 'true');
  expect(changes).toBe(0);
  await confirm.fill('DemoNext123');
  await submit.click();
  await expect(page.getByRole('alert')).toContainText('Vui lòng thử lại mật khẩu.');
  await submit.click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText('Password updated')).toBeVisible();
  expect(changes).toBe(2);
});

test('security keeps the current session when another device is revoked', async ({ page }) => {
  let remaining = sessions;
  let revocations = 0;
  await page.route('**/api/v1/auth/sessions', (route) => ok(route, remaining));
  await page.route('**/api/v1/auth/sessions/other', (route) => {
    expect(route.request().method()).toBe('DELETE');
    expect(route.request().headers().authorization).toBe('Bearer review-session');
    revocations += 1;
    remaining = remaining.filter((session) => session.current);
    return ok(route, null);
  });
  await page.goto('/profile/security');
  await expect(page.getByText('Chrome · macOS', { exact: true })).toBeVisible();
  const lastRefresh = page.locator(`time[datetime="${timestamp}"]`);
  await expect(lastRefresh).toHaveCount(2);
  await expect(lastRefresh.first()).toBeVisible();
  const revoke = page.getByRole('button', { name: 'Thu hồi phiên Safari · iOS' });
  await revoke.click();
  const dialog = page.getByRole('dialog', { name: 'Thu hồi phiên đăng nhập?' });
  await dialog.getByRole('button', { name: 'Hủy' }).click();
  expect(revocations).toBe(0);
  await revoke.click();
  await dialog.getByRole('button', { name: 'Thu hồi' }).click();
  await expect(revoke).toBeHidden();
  await expect(page.getByText('Thiết bị này', { exact: true })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Đã thu hồi phiên đăng nhập.' })).toBeVisible();
  expect(revocations).toBe(1);
});

test('password settings remain available when an older backend has no sessions endpoint', async ({ page }) => {
  await page.route('**/api/v1/auth/sessions', (route) => fail(route, 404, 'NOT_FOUND', 'Not found'));
  await page.goto('/profile/security');
  await expect(page.getByRole('button', { name: 'Cập nhật mật khẩu' })).toBeEnabled();
  await expect(page.getByRole('region', { name: 'Phiên đăng nhập đang hoạt động' })).toBeHidden();
});

test('address book uses server default, confirms deletion and handles an empty result', async ({ page }) => {
  let addresses = [home, office];
  let deletes = 0;
  await page.route('**/api/v1/addresses', (route) => ok(route, addresses));
  await page.route('**/api/v1/addresses/review-office', (route) => {
    expect(route.request().method()).toBe('PATCH');
    expect(route.request().postDataJSON()).toEqual({ isDefault: true });
    addresses = [{ ...office, isDefault: true }, { ...home, isDefault: false }];
    return ok(route, addresses[0]);
  });
  await page.route('**/api/v1/addresses/review-home', (route) => {
    expect(route.request().method()).toBe('DELETE');
    deletes += 1;
    if (deletes === 1) return fail(route, 500, 'TEST_DELETE_ERROR', 'Chưa thể xóa địa chỉ.');
    addresses = [];
    return ok(route, null);
  });
  await page.goto('/profile/addresses');
  await expect(page.getByRole('article').first()).toContainText('Nhà riêng');
  await page.getByRole('button', { name: 'Đặt làm mặc định' }).click();
  await expect(page.getByRole('article').first()).toContainText('Văn phòng');
  await expect(page.getByRole('article').first()).toContainText('Mặc định');
  const remove = page.getByRole('button', { name: 'Xóa địa chỉ của Trần Thị Mai', exact: true });
  await remove.click();
  const dialog = page.getByRole('dialog', { name: 'Xóa địa chỉ nhận hàng?' });
  await expect(dialog).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(remove).toBeFocused();
  expect(deletes).toBe(0);
  await remove.click();
  await dialog.getByRole('button', { name: 'Xóa địa chỉ' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Chưa thể xóa địa chỉ.');
  await dialog.getByRole('button', { name: 'Xóa địa chỉ' }).click();
  await expect(page.getByText('Bạn chưa lưu địa chỉ nào')).toBeVisible();
  expect(deletes).toBe(2);
});

test('address create validates fields and returns the saved id to checkout', async ({ page }) => {
  let writes = 0;
  await page.route('**/api/v1/addresses', (route) => {
    if (route.request().method() === 'GET') return ok(route, [home, office]);
    writes += 1;
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toEqual({
      receiverName: home.receiverName, phoneNumber: home.phoneNumber, streetAddress: home.streetAddress,
      provinceCode: home.provinceCode, wardCode: home.wardCode, postalCode: '', label: office.label, addressType: 'BOTH', isDefault: true,
    });
    return ok(route, { ...home, id: 'review-created', addressType: 'BOTH', label: office.label }, 201);
  });
  await page.goto('/profile/addresses/new?returnTo=checkout');
  const save = page.getByRole('button', { name: 'Lưu địa chỉ' });
  await save.click();
  await expect(page.getByLabel('Họ và tên người nhận')).toHaveAttribute('aria-invalid', 'true');
  expect(writes).toBe(0);
  await page.getByLabel('Họ và tên người nhận').fill(home.receiverName);
  await page.getByLabel('Số điện thoại liên hệ').fill(home.phoneNumber);
  const province = page.getByLabel('Tỉnh / Thành phố');
  const ward = page.getByLabel('Xã / Phường / Đặc khu');
  await expect(ward).toBeDisabled();
  await province.selectOption(office.provinceCode);
  await ward.selectOption(office.wardCode);
  await province.selectOption(home.provinceCode);
  await expect(ward).toHaveValue('');
  await ward.selectOption(home.wardCode);
  await page.getByLabel('Số nhà, tòa nhà, tên đường').fill(home.streetAddress);
  await page.getByText('Giao hàng và hóa đơn', { exact: true }).click();
  const quickLabels = page.getByRole('group', { name: 'Chọn nhanh nhãn địa chỉ' });
  await quickLabels.getByRole('button', { name: home.label }).click();
  await expect(page.getByLabel('Nhãn địa chỉ (tùy chọn)')).toHaveValue(home.label);
  await quickLabels.getByRole('button', { name: office.label }).click();
  await expect(quickLabels.getByRole('button', { name: office.label })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Nhãn địa chỉ (tùy chọn)')).toHaveValue(office.label);
  await expect(page.getByRole('radio', { name: 'Giao hàng và hóa đơn' })).toBeChecked();
  await page.getByRole('checkbox', { name: /Đặt làm địa chỉ mặc định/ }).check();
  await save.click();
  await expect(page).toHaveURL(/\/checkout\/address\?selectedAddressId=review-created$/);
  expect(writes).toBe(1);
});

test('address edit applies server field errors, saves, and distinguishes a missing address', async ({ page }) => {
  let writes = 0;
  await page.route('**/api/v1/addresses/review-home', (route) => {
    if (route.request().method() === 'GET') return ok(route, home);
    writes += 1;
    expect(route.request().method()).toBe('PATCH');
    expect(route.request().postDataJSON()).toMatchObject({ addressType: 'SHIPPING', label: 'Nhà mới' });
    return writes === 1
      ? fail(route, 400, 'TEST_FIELD_ERROR', 'Địa chỉ cần kiểm tra lại.', [{ field: 'label', message: 'Kiểm tra nhãn địa chỉ.' }])
      : ok(route, { ...home, label: 'Nhà mới' });
  });
  await page.route('**/api/v1/addresses/review-missing', (route) => fail(route, 404, 'ADDRESS_NOT_FOUND', 'Not found'));
  await page.goto('/profile/addresses/review-home/edit');
  const label = page.getByLabel('Nhãn địa chỉ (tùy chọn)');
  await expect(label).toHaveValue(home.label);
  const preset = page.getByRole('button', { name: home.label, exact: true });
  await expect(preset).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Tỉnh / Thành phố')).toHaveValue(home.provinceCode);
  await expect(page.getByLabel('Xã / Phường / Đặc khu')).toHaveValue(home.wardCode);
  await label.fill('Nhà mới');
  await expect(preset).toHaveAttribute('aria-pressed', 'false');
  const save = page.getByRole('button', { name: 'Cập nhật thay đổi' });
  await save.click();
  await expect(label).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('Kiểm tra nhãn địa chỉ.')).toBeVisible();
  await save.click();
  await expect(page).toHaveURL(/\/profile\/addresses$/);
  await page.goto('/profile/addresses/review-missing/edit');
  await expect(page.getByText('Không tìm thấy địa chỉ')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Xóa địa chỉ' })).toHaveCount(0);
});

test('editing an old address asks for both new codes while displaying its saved location', async ({ page }) => {
  await page.route('**/api/v1/addresses/review-home', (route) => {
    if (route.request().method() === 'GET') {
      return ok(route, { ...home, provinceCode: null, wardCode: null, district: 'Quận Hoàn Kiếm' });
    }
    expect(route.request().method()).toBe('PATCH');
    expect(route.request().postDataJSON()).toMatchObject({ provinceCode: home.provinceCode, wardCode: home.wardCode });
    expect(route.request().postDataJSON()).not.toHaveProperty('district');
    return ok(route, home);
  });
  await page.goto('/profile/addresses/review-home/edit');
  await expect(page.getByText(/đã lưu theo danh mục cũ/)).toContainText('Quận Hoàn Kiếm');
  await expect(page.getByLabel('Quận / Huyện')).toHaveCount(0);
  await page.getByRole('button', { name: 'Cập nhật thay đổi' }).click();
  await expect(page.getByLabel('Tỉnh / Thành phố')).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Tỉnh / Thành phố').selectOption(home.provinceCode);
  await page.getByLabel('Xã / Phường / Đặc khu').selectOption(home.wardCode);
  await page.getByRole('button', { name: 'Cập nhật thay đổi' }).click();
  await expect(page).toHaveURL(/\/profile\/addresses$/);
});

test('address book announces loading, retries and renders recovered data', async ({ page }) => {
  let requests = 0;
  let finishRequest = () => {};
  const pending = new Promise<void>((resolve) => { finishRequest = resolve; });
  await page.route('**/api/v1/addresses', async (route) => {
    requests += 1;
    if (requests === 1) await pending;
    if (requests <= 2) return fail(route, 500, 'TEST_LOAD_ERROR', 'Chưa thể tải địa chỉ.');
    return ok(route, [home]);
  });

  await page.goto('/profile/addresses');
  await expect(page.getByRole('status').filter({ hasText: 'Đang tải sổ địa chỉ' })).toBeVisible();
  finishRequest();
  await expect(page.getByText('Không thể tải sổ địa chỉ')).toBeVisible();
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByRole('article')).toContainText(home.streetAddress);
  expect(requests).toBe(3);
});

for (const [name, path] of [
  ['profile', '/profile'], ['security', '/profile/security'], ['addresses', '/profile/addresses'],
  ['new', '/profile/addresses/new'], ['edit', '/profile/addresses/review-home/edit'],
]) {
  test(`responsive account screen ${name}`, async ({ page }) => {
    await page.route('**/api/v1/me', (route) => ok(route, {
      ...profile, emailVerified: true,
      membership: { availablePoints: 120, qualifyingPoints: 650, tier: 'SILVER',
        nextTier: 'GOLD', pointsToNextTier: 850, progressPercent: 15 },
    }));
    await page.route('**/api/v1/auth/sessions', (route) => ok(route, sessions));
    for (const [device, width, height] of [['desktop', 1280, 900], ['mobile', 390, 844]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await expect(page.getByRole('main').locator('h1')).toBeVisible();
      if (name === 'security') await expect(page.getByText('Thiết bị này', { exact: true })).toBeVisible();
      if (name === 'edit') await expect(page.getByLabel('Nhãn địa chỉ (tùy chọn)')).toHaveValue(home.label);
      if (name === 'profile') await expect(page.getByLabel('Địa chỉ email')).toHaveValue(profile.email);
      if (name === 'addresses') await expect(page.getByRole('article')).toHaveCount(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await expect(page.getByRole('main').getByRole('navigation', { name: 'Tài khoản' }).locator('[aria-current="page"]')).toHaveCount(1);
      if (process.env.E2E_CAPTURE_ACCOUNT_EVIDENCE) {
        await page.evaluate(() => document.fonts.ready);
        await evidence(page, name + '-' + device);
      }
    }
  });
}
