import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { routes } from '@/constants/routes';
import { AuthHeading } from '@/features/auth/components/AuthHeading';
import { ResetPasswordForm } from '@/features/auth/components/ResetPasswordForm';
import type { ResetPasswordRouteState } from '@/features/auth/lib/authFlowState';
import { resolveAuthRedirect } from '@/features/auth/lib/resolveAuthRedirect';
import { PageSEO } from '@/shared/components/seo/PageSEO';
import { useAuthStore } from '@/shared/stores/authStore';
import { useUiStore } from '@/shared/stores/uiStore';

export const ResetPasswordPage = () => {
  const accessToken = useAuthStore((state) => state.accessToken);
  const addToast = useUiStore((state) => state.addToast);
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const routeState = location.state as ResetPasswordRouteState | null;

  if (user && accessToken) {
    return <Navigate replace to={resolveAuthRedirect(null)} />;
  }

  if (!routeState?.resetToken) {
    return <Navigate replace to={routes.forgotPassword} />;
  }

  return (
    <div className="grid w-full max-w-[480px] items-start gap-12 lg:max-w-6xl lg:grid-cols-12 lg:px-8">
      <PageSEO description="Tạo mật khẩu mới cho tài khoản Fashion Shop." noIndex path={routes.resetPassword} title="Đặt lại mật khẩu" />
      <div className="hidden rounded-feature bg-surface-muted p-8 lg:col-span-5 lg:block">
        <div className="mb-8 flex justify-between gap-3 text-[11px] font-medium uppercase tracking-[0.18em] text-text-secondary">
          <p>Bảo mật tài khoản</p>
          <p>BST 2025</p>
        </div>
        <div className="relative">
          <img alt="" className="aspect-[4/5] w-full rounded-card object-cover" height={286} src="/auth/reset.jpg" width={512} />
          <div className="absolute inset-x-0 bottom-0 space-y-1.5 rounded-b-card bg-gradient-to-t from-text-primary/90 to-transparent px-4 pb-4 pt-12 text-surface">
            <p className="text-xs font-medium uppercase tracking-[0.2em]">Maison Aure · Fashion Shop</p>
            <p className="text-sm leading-snug">Đồng hành cùng gu thẩm mỹ chuẩn mực và an tâm trải nghiệm.</p>
          </div>
        </div>
        <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-text-secondary">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Sau khi cập nhật, hãy đăng nhập lại bằng mật khẩu mới.
        </p>
      </div>
      <div className="lg:col-span-7 lg:flex lg:justify-center">
        <section className="auth-card w-full max-w-[480px] overflow-hidden">
          <div className="p-6 sm:p-10 [&_h1]:sm:text-[28px]">
            <AuthHeading description="Mã xác thực hợp lệ. Hãy tạo mật khẩu mới cho tài khoản Fashion Shop của bạn." eyebrow="Khôi phục quyền truy cập" eyebrowMarker title="Đặt lại mật khẩu mới" />
            <ResetPasswordForm
              resetToken={routeState.resetToken}
              onSuccess={() => {
                addToast({
                  tone: 'success',
                  title: 'Đã đặt lại mật khẩu',
                  description: 'Đăng nhập bằng mật khẩu mới để tiếp tục mua sắm.',
                });
                navigate(routes.login, { replace: true });
              }}
            />
          </div>
          <div className="mx-4 mb-4 flex flex-wrap items-center justify-between gap-x-3 rounded-card bg-surface-muted px-3 py-2 text-xs text-text-secondary sm:px-6">
            <Link className="inline-flex min-h-11 items-center gap-1.5 underline-offset-4 hover:underline" to={routes.forgotPassword}>
              <ArrowLeft aria-hidden="true" className="size-4" />
              Yêu cầu mã mới
            </Link>
            <Link className="inline-flex min-h-11 items-center font-medium text-text-primary underline-offset-4 hover:underline" to={routes.login}>Quay lại đăng nhập</Link>
          </div>
        </section>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
