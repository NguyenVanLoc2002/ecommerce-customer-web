import { ArrowRight, Grid2X2, Home, Search, Truck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

import { routes } from '@/constants/routes';
import { catalogNavigation } from '@/shared/components/layout/catalogNavigation';
import { Container } from '@/shared/components/layout/Container';
import { PageSEO } from '@/shared/components/seo/PageSEO';
import { Button } from '@/shared/components/ui/Button';
import { buttonStyles } from '@/shared/components/ui/buttonStyles';
import { trimProductKeyword } from '@/shared/lib/productSearch';

const collections = {
  womenswear: { label: 'Thời trang Nữ', action: 'Xem trang phục nữ', description: 'Trang phục nữ với những phom dáng dễ kết hợp.' },
  menswear: { label: 'Thời trang Nam', action: 'Xem trang phục nam', description: 'Khám phá trang phục nam cho nhiều dịp.' },
  accessories: { label: 'Phụ kiện', action: 'Xem phụ kiện', description: 'Hoàn thiện trang phục với túi và phụ kiện.' },
};

const suggestedKeywords = ['Áo blazer', 'Quần xếp ly', 'Áo len'];
const productSearch = (keyword: string) => `${routes.products}?${new URLSearchParams({ q: keyword })}`;

export const NotFoundPage = () => {
  const navigate = useNavigate();

  return (
    <>
      <PageSEO description="Đường dẫn không còn khả dụng. Quay lại Fashion Shop hoặc tìm kiếm trong danh mục sản phẩm." noIndex path={routes.notFound} title="Không tìm thấy trang" />
      <Container className="space-y-10 pb-16 pt-[92px] lg:space-y-20 lg:pb-24 lg:pt-28">
        <div>
          <nav aria-label="Đường dẫn" className="mb-4 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
            <Link className="inline-flex items-center gap-1.5 hover:underline" to={routes.home}>
              <Home aria-hidden="true" className="size-4" />Trang chủ
            </Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="font-medium text-text-primary">404 · Không tìm thấy trang</span>
          </nav>
          <section className="relative isolate overflow-hidden bg-surface px-5 py-8 sm:px-8 lg:min-h-[612px] lg:px-20 lg:pb-14 lg:pt-32">
            <span aria-hidden="true" className="pointer-events-none absolute -right-5 -top-7 -z-10 select-none text-[150px] font-normal leading-none tracking-[-0.09em] text-surface-muted/80 lg:-right-6 lg:-top-12 lg:text-[400px]">
              404
            </span>
            <div className="max-w-3xl">
              <p aria-hidden="true" className="mb-4 text-6xl font-normal leading-none tracking-tight text-text-primary lg:text-[100px]">404</p>
              <h1 className="max-w-3xl text-[26px] font-medium leading-tight tracking-tight lg:text-4xl lg:leading-[1.12]">
                <span className="lg:hidden">Không tìm thấy trang</span>
                <span className="hidden lg:inline">Trang bạn tìm kiếm hiện không tồn tại hoặc đã được di chuyển.</span>
              </h1>
              <p className="mt-5 max-w-[38rem] text-sm leading-relaxed text-text-secondary lg:text-base">
                <span className="lg:hidden">Đường dẫn này không tồn tại.</span>
                <span className="hidden lg:inline">Đường dẫn có thể đã hết hạn, sản phẩm không còn trong danh mục hoặc địa chỉ web chưa chính xác. Bạn có thể quay về trang chủ hoặc tiếp tục khám phá sản phẩm.</span>
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:mt-16">
                <Link className={buttonStyles({ className: '!text-sm !tracking-normal', variant: 'dark' })} to={routes.home}>
                  Quay lại trang chủ<ArrowRight aria-hidden="true" className="size-4" />
                </Link>
                <Link className={buttonStyles({ className: '!text-sm !tracking-normal', variant: 'muted' })} to={routes.products}>
                  <Grid2X2 aria-hidden="true" className="size-4" />Khám phá sản phẩm
                </Link>
                <Link className={buttonStyles({ className: '!text-sm !tracking-normal', variant: 'ghost' })} to={routes.orders}>
                  <Truck aria-hidden="true" className="size-4" />Tra cứu đơn hàng
                </Link>
              </div>
            </div>
          </section>
        </div>

        <section aria-labelledby="not-found-search" className="rounded-card bg-surface-muted p-6 text-center lg:p-12">
          <span className="mx-auto mb-4 flex size-10 items-center justify-center rounded-full bg-surface-soft text-brand-primary">
            <Search aria-hidden="true" className="size-5" />
          </span>
          <h2 className="text-xl font-semibold tracking-tight md:text-2xl" id="not-found-search">Tìm kiếm sản phẩm</h2>
          <p className="mt-2 text-sm text-text-secondary">Nhập tên trang phục hoặc phụ kiện bạn đang tìm.</p>
          <form
            action={routes.products}
            className="mx-auto mt-6 flex max-w-3xl flex-col gap-3 sm:flex-row"
            method="get"
            onSubmit={(event) => {
              event.preventDefault();
              const query = trimProductKeyword(String(new FormData(event.currentTarget).get('q') ?? ''));
              navigate(query ? productSearch(query) : routes.products);
            }}
            role="search"
          >
            <label className="sr-only" htmlFor="not-found-keyword">Tên sản phẩm</label>
            <input className="min-h-12 min-w-0 flex-1 rounded-input border border-border bg-surface px-4 text-base placeholder:text-text-secondary sm:text-sm" id="not-found-keyword" name="q" placeholder="Ví dụ: áo blazer" type="search" />
            <Button className="!text-sm !tracking-normal" type="submit" variant="dark"><Search aria-hidden="true" className="size-4" />Tìm kiếm</Button>
          </form>
          <ul aria-label="Từ khóa gợi ý" className="mt-4 flex flex-wrap justify-center gap-2">
            {suggestedKeywords.map((keyword) => (
              <li key={keyword}>
                <Link className="inline-flex min-h-11 items-center rounded-button bg-surface px-3 text-xs text-text-secondary hover:bg-surface-soft hover:text-text-primary" to={productSearch(keyword)}>{keyword}</Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="not-found-categories">
          <div className="mb-6 space-y-3 lg:mb-12 lg:flex lg:items-end lg:justify-between lg:gap-8 lg:space-y-0">
            <h2 className="text-2xl font-semibold tracking-tight lg:text-3xl" id="not-found-categories">Khám phá danh mục</h2>
            <p className="max-w-sm text-sm leading-relaxed text-text-secondary">Tìm trang phục và phụ kiện trong các danh mục của Fashion Shop.</p>
          </div>
          <div className="grid gap-6 md:grid-cols-3 md:gap-8">
            {catalogNavigation.map(({ slug, to }) => {
              const { action, description, label } = collections[slug];
              return (
                <article className="flex flex-col overflow-hidden rounded-card bg-surface" key={slug}>
                  <img alt="" className="aspect-[3/4] w-full bg-surface-soft object-cover" height={640} loading="lazy" src={`/not-found/${slug}.jpg`} width={480} />
                  <div className="flex flex-1 flex-col p-5 lg:p-6">
                    <h3 className="text-base font-semibold">{label}</h3>
                    <p className="mb-5 mt-2 flex-1 text-sm leading-relaxed text-text-secondary">{description}</p>
                    <Link className="inline-flex min-h-11 items-center gap-2 rounded-button bg-surface-muted px-3 text-sm font-medium hover:bg-surface-soft" to={to}>
                      {action}<ArrowRight aria-hidden="true" className="size-4" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </Container>
    </>
  );
};

export default NotFoundPage;
