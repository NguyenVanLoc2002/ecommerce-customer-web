const checkoutPreviews = ['checkout', 'preview'] as const;

export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
    sessions: ['auth', 'sessions'] as const,
  },
  addresses: {
    list: ['addresses', 'list'] as const,
    detail: (addressId: string) => ['addresses', 'detail', addressId] as const,
  },
  addressCatalog: {
    provinces: ['address-catalog', 'provinces'] as const,
    wards: (provinceCode: string) => ['address-catalog', 'wards', provinceCode] as const,
  },
  home: {
    featured: ['home', 'featured'] as const,
    arrivals: ['home', 'arrivals'] as const,
    categories: ['home', 'categories'] as const,
  },
  products: {
    categories: ['products', 'categories'] as const,
    brands: ['products', 'brands'] as const,
    list: (params: string) => ['products', 'list', params] as const,
    detail: (slug: string) => ['products', 'detail', slug] as const,
    related: (slug: string) => ['products', 'related', slug] as const,
  },
  cart: {
    detail: ['cart', 'detail'] as const,
  },
  checkout: {
    carriers: ['checkout', 'carriers'] as const,
    previews: checkoutPreviews,
    preview: (payloadSignature: string) => [...checkoutPreviews, payloadSignature] as const,
    voucher: (code: string, amount: number) => ['checkout', 'voucher', code, amount] as const,
    confirmation: ['checkout', 'confirmation'] as const,
  },
  orders: {
    list: ['orders', 'list'] as const,
    detail: (orderId: string) => ['orders', 'detail', orderId] as const,
    lifecycle: (orderId: string) => ['orders', 'lifecycle', orderId] as const,
    returns: (orderId: string) => ['orders', 'returns', orderId] as const,
    returnDetail: (orderId: string, returnId: string) => ['orders', 'returns', orderId, returnId] as const,
  },
  reviews: {
    mine: ['reviews', 'mine'] as const,
    product: (productId: string) => ['reviews', 'product', productId] as const,
  },
  payments: {
    byOrder: (orderId: string) => ['payments', 'order', orderId] as const,
  },
  invoices: {
    byOrder: (orderId: string) => ['invoices', 'order', orderId] as const,
  },
  shipments: {
    byOrder: (orderId: string) => ['shipments', 'order', orderId] as const,
  },
  notifications: {
    list: ['notifications', 'list'] as const,
    unreadCount: ['notifications', 'unread-count'] as const,
  },
} as const;
