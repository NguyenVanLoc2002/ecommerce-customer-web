import { Copy, FileText, Info, Printer } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';

import { routePaths, routes } from '@/constants/routes';
import { useInvoiceByOrderId } from '@/features/invoice/hooks/useInvoice';
import { EmptyState } from '@/shared/components/feedback/EmptyState';
import { ErrorCard } from '@/shared/components/feedback/ErrorCard';
import { LoadingOverlay } from '@/shared/components/feedback/LoadingOverlay';
import { BreadcrumbNav } from '@/shared/components/layout/BreadcrumbNav';
import { Container } from '@/shared/components/layout/Container';
import { PageSEO } from '@/shared/components/seo/PageSEO';
import { Button } from '@/shared/components/ui/Button';
import { buttonStyles } from '@/shared/components/ui/buttonStyles';
import { getPaymentMethodLabel } from '@/shared/lib/commerceLabels';
import type { Invoice } from '@/shared/types/invoice.types';
import { useUiStore } from '@/shared/stores/uiStore';
import { formatAddress } from '@/shared/utils/formatAddress';
import { formatDate } from '@/shared/utils/formatDate';
import { formatVnd } from '@/shared/utils/formatVnd';

const invoiceStatusLabels: Record<Invoice['status'], string> = {
  ISSUED: 'Đã phát hành',
  PAID: 'Đã thanh toán',
  PARTIALLY_REFUNDED: 'Hoàn tiền một phần',
  REFUNDED: 'Đã hoàn tiền',
  VOIDED: 'Đã hủy',
};

export const InvoicePage = () => {
  const { orderId = '' } = useParams();
  const addToast = useUiStore((state) => state.addToast);
  const invoiceQuery = useInvoiceByOrderId(orderId);
  const invoice = invoiceQuery.data;
  const errorCode =
    invoiceQuery.error instanceof Error && 'code' in invoiceQuery.error ? invoiceQuery.error.code : undefined;

  const copyInvoiceCode = async () => {
    if (!invoice) {
      return;
    }

    try {
      await navigator.clipboard.writeText(invoice.invoiceCode);
      addToast({
        tone: 'success',
        title: 'Copied',
        description: 'Invoice code copied to clipboard.',
      });
    } catch {
      addToast({
        tone: 'danger',
        title: 'Copy failed',
        description: 'Clipboard access is unavailable in this browser context.',
      });
    }
  };

  return (
    <>
      <PageSEO description="Review and print the customer invoice for this order." noIndex path={routePaths.orderInvoice(orderId || 'order')} title="Invoice" />
      <Container className="space-y-6 pb-16 pt-24 print:space-y-6 print:py-6 md:space-y-7 md:pb-20 md:pt-[104px]">
        <div className="print:hidden">
          <BreadcrumbNav items={[
            { label: 'Trang chủ', href: routes.home },
            { label: 'Tài khoản', href: routes.profile },
            { label: 'Đơn hàng', href: routes.orders },
            { label: invoice?.orderCode ?? 'Chi tiết đơn', href: routePaths.orderDetail(orderId) },
            { label: 'Hóa đơn' },
          ]} />
        </div>
        <header className="flex flex-wrap items-center justify-between gap-5 rounded-feature bg-surface p-5 shadow-subtle print:hidden md:p-8">
          <div>
            {invoice ? <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-text-secondary">{invoiceStatusLabels[invoice.status]}</p> : null}
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Hóa đơn</h1>
            <p className="mt-2 text-sm text-text-secondary">Xem và in hóa đơn đã phát hành cho đơn hàng.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button className="tracking-normal" disabled={!invoice} onClick={() => void copyInvoiceCode()} size="sm" variant="muted">
              <Copy aria-hidden="true" className="size-4" />
              Sao chép mã
            </Button>
            <Button className="tracking-normal" disabled={!invoice} onClick={() => window.print()} size="sm" variant="dark">
              <Printer aria-hidden="true" className="size-4" />
              In hóa đơn
            </Button>
          </div>
        </header>

        {invoiceQuery.isLoading ? <LoadingOverlay className="min-h-[320px] border-border bg-surface" inline label="Đang tải hóa đơn…" /> : null}
        {invoiceQuery.isError && errorCode === 'INVOICE_NOT_FOUND' ? (
          <EmptyState
            action={
              <Link className={buttonStyles({})} to={routePaths.orderDetail(orderId)}>
                Về chi tiết đơn hàng
              </Link>
            }
            className="border-border bg-surface px-6 py-16"
            description="Hóa đơn sẽ xuất hiện khi hệ thống phát hành cho đơn này."
            title="Hóa đơn chưa được phát hành"
          />
        ) : null}
        {invoiceQuery.isError && errorCode !== 'ORDER_NOT_FOUND' && errorCode !== 'INVOICE_NOT_FOUND' ? (
          <ErrorCard
            action={<Button onClick={() => void invoiceQuery.refetch()}>Thử lại</Button>}
            className="border-border bg-surface"
            description="Vui lòng thử tải lại hóa đơn."
            title="Chưa tải được hóa đơn"
          />
        ) : null}
        {invoiceQuery.isError && errorCode === 'ORDER_NOT_FOUND' ? (
          <EmptyState
            action={
              <Link className={buttonStyles({})} to={routes.orders}>
                Về danh sách đơn hàng
              </Link>
            }
            className="border-border bg-surface px-6 py-16"
            description="Hãy chọn một đơn từ danh sách đơn hàng của bạn."
            title="Không tìm thấy đơn hàng."
          />
        ) : null}

        {invoice ? (
          <>
            <p className="flex items-start gap-3 rounded-card bg-surface-soft px-5 py-4 text-sm text-text-secondary print:hidden">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />Bạn có thể in bản hiển thị từ trình duyệt.
            </p>
            <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8 print:block">
              <article className="min-w-0 space-y-7 rounded-feature bg-surface p-5 shadow-subtle md:p-8 lg:col-span-8 lg:p-12 print:p-0 print:shadow-none">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
                  <p className="text-base font-bold uppercase tracking-widest">Fashion Shop</p>
                  <p className="rounded bg-surface-muted px-3 py-1 text-xs font-medium">{invoiceStatusLabels[invoice.status]}</p>
                </div>
                <div className="space-y-2 py-4 text-center md:py-6">
                  <h2 className="break-words text-xl font-bold uppercase tracking-wide">Hóa đơn {invoice.invoiceCode}</h2>
                  <p className="text-sm text-text-secondary">Phát hành ngày {formatDate(invoice.issuedAt)}</p>
                </div>
                <dl className="grid grid-cols-2 gap-4 rounded-card bg-surface-muted p-4 text-xs sm:text-sm">
                  <div><dt className="text-text-secondary">Mã hóa đơn</dt><dd className="mt-1 break-words font-mono font-semibold">{invoice.invoiceCode}</dd></div>
                  <div><dt className="text-text-secondary">Mã đơn hàng</dt><dd className="mt-1 break-words font-mono font-semibold">{invoice.orderCode}</dd></div>
                  <div><dt className="text-text-secondary">Tiền tệ</dt><dd className="mt-1 font-semibold">VND</dd></div>
                  {invoice.dueDate ? <div><dt className="text-text-secondary">Hạn thanh toán</dt><dd className="mt-1 font-medium">{formatDate(invoice.dueDate)}</dd></div> : null}
                </dl>
                <div className="grid gap-4 sm:grid-cols-2">
                  <section className="rounded bg-surface-muted p-4 md:p-5">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-text-secondary">Thông tin người mua</h3>
                    <p className="mt-2 break-words font-semibold">{invoice.shippingAddress.receiverName}</p>
                    {invoice.shippingAddress.phoneNumber ? <p className="mt-2 text-xs text-text-secondary">{invoice.shippingAddress.phoneNumber}</p> : null}
                    {invoice.customerEmail ? <p className="mt-2 break-all text-xs text-text-secondary">{invoice.customerEmail}</p> : null}
                    <p className="mt-2 break-words text-xs text-text-secondary">{formatAddress(invoice.shippingAddress)}</p>
                  </section>
                  <section className="rounded bg-surface-muted p-4 md:p-5">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-text-secondary">Thanh toán</h3>
                    <p className="mt-2 font-semibold">{getPaymentMethodLabel(invoice.paymentMethod)}</p>
                    {invoice.paidAt ? <p className="mt-2 text-sm text-text-secondary">Thanh toán ngày {formatDate(invoice.paidAt)}</p> : null}
                  </section>
                </div>
                <table className="w-full table-fixed text-left text-sm">
                  <thead className="bg-surface-muted text-xs uppercase tracking-wide text-text-secondary">
                    <tr>
                      <th className="px-2 py-3 sm:px-3" scope="col">Sản phẩm</th>
                      <th className="w-10 py-3 text-center sm:w-12" scope="col">SL</th>
                      <th className="hidden w-[22%] px-3 py-3 text-right sm:table-cell print:table-cell" scope="col">Đơn giá</th>
                      <th className="w-[34%] px-2 py-3 text-right sm:w-[24%] sm:px-3" scope="col">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {invoice.items.map((item) => (
                      <tr key={item.id}>
                        <td className="break-words px-2 py-3 sm:px-3">
                          <span className="block font-semibold">{item.productName}</span>
                          <span className="block text-xs text-text-secondary">{item.variantName} · {item.sku}</span>
                        </td>
                        <td className="text-center">{item.quantity}</td>
                        <td className="hidden break-words px-3 text-right sm:table-cell print:table-cell">{formatVnd(item.effectivePrice ?? item.salePrice ?? item.unitPrice)}</td>
                        <td className="break-words px-2 text-right font-medium sm:px-3">{formatVnd(item.lineTotal ?? (item.effectivePrice ?? item.unitPrice) * item.quantity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <dl className="ml-auto max-w-sm space-y-3 rounded bg-surface-muted p-4 text-sm md:p-5">
                  <div className="flex justify-between gap-3"><dt>Tạm tính</dt><dd>{formatVnd(invoice.subTotal)}</dd></div>
                  <div className="flex justify-between gap-3"><dt>Vận chuyển</dt><dd>{formatVnd(invoice.shippingFee)}</dd></div>
                  <div className="flex justify-between gap-3"><dt>Giảm giá</dt><dd>{formatVnd(invoice.discountTotal ? -invoice.discountTotal : 0)}</dd></div>
                  <div className="flex justify-between gap-3 border-t border-border pt-3 font-bold"><dt>Tổng thanh toán</dt><dd>{formatVnd(invoice.grandTotal)}</dd></div>
                </dl>
                {invoice.notes.trim() ? <p className="whitespace-pre-wrap break-words rounded bg-surface-soft p-4 text-sm">{invoice.notes}</p> : null}
              </article>
              <aside className="min-w-0 rounded-lg bg-surface p-5 shadow-sm md:p-6 lg:col-span-4 print:hidden">
                <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
                  <FileText aria-hidden="true" className="size-4 shrink-0" />Thông tin tham chiếu
                </h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-3 rounded bg-surface-soft p-3"><dt>Mã đơn</dt><dd className="break-all font-medium">{invoice.orderCode}</dd></div>
                  <div className="flex justify-between gap-3 rounded bg-surface-soft p-3"><dt>Trạng thái hóa đơn</dt><dd className="font-medium">{invoiceStatusLabels[invoice.status]}</dd></div>
                  {invoice.voucherCode ? <div className="flex justify-between gap-3 rounded bg-surface-soft p-3"><dt>Mã ưu đãi</dt><dd className="break-all font-medium">{invoice.voucherCode}</dd></div> : null}
                </dl>
              </aside>
            </div>
          </>
        ) : null}
      </Container>
    </>
  );
};

export default InvoicePage;
