import { z } from 'zod';

import { ADDRESS_TYPES } from '@/shared/types/enums';

export const addressSchema = z.object({
  receiverName: z.string().trim().min(2, 'Receiver name must be at least 2 characters.').max(100, 'Receiver name must be at most 100 characters.'),
  phoneNumber: z.string().trim().min(10, 'Phone number must be at least 10 digits.').max(20, 'Phone number must be at most 20 characters.'),
  streetAddress: z.string().trim().min(4, 'Street address must be at least 4 characters.').max(255, 'Street address must be at most 255 characters.'),
  provinceCode: z.string().regex(/^[0-9]{2}$/, 'Chọn tỉnh hoặc thành phố.'),
  wardCode: z.string().regex(/^[0-9]{5}$/, 'Chọn xã, phường hoặc đặc khu.'),
  postalCode: z.string().trim().max(20, 'Postal code must be at most 20 characters.'),
  addressType: z.enum([ADDRESS_TYPES.SHIPPING, ADDRESS_TYPES.BILLING, ADDRESS_TYPES.BOTH]),
  isDefault: z.boolean(),
  label: z.string().trim().max(50, 'Label must be at most 50 characters.'),
});

export type AddressSchemaInput = z.infer<typeof addressSchema>;
