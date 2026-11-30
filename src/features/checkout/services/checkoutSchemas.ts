import { z } from 'zod';

export const voucherSchema = z.object({
  voucherCode: z
    .string()
    .trim()
    .min(1, 'Nhập mã ưu đãi hoặc tiếp tục không dùng mã.')
    .max(100, 'Mã ưu đãi có tối đa 100 ký tự.'),
});

export type VoucherSchemaInput = z.infer<typeof voucherSchema>;
