# Issue #40 · Đối chiếu `/notifications` và `/404`

Baseline là `dev` tại `672e0e2abe5700271b84f54f33631441616d0da7`. Nhánh triển khai là `fix/40-align-notifications-and-not-found-with-stitch`, tạo trong checkout hiện có sau `git fetch origin --prune`, cập nhật riêng ref `origin/dev` theo nhánh hẹp của môi trường và `git pull --ff-only origin dev`. Checkout Customer sạch trước khi bắt đầu. Issue #40 và PR #62 không có comment. [Issue #40](https://github.com/NguyenVanLoc2002/ecommerce-customer-web/issues/40) · [PR #62](https://github.com/NguyenVanLoc2002/ecommerce-customer-web/pull/62)

## Ảnh đối chiếu

Mỗi ảnh có ba cột Before, After và bản duyệt ở cùng viewport. Chromium chụp trực tiếp ứng dụng trước và sau, với cùng fixtures, đồng hồ và viewport. Fixtures chỉ dùng trong Playwright. Cột tham chiếu là ảnh bên trái của bộ đối chiếu gốc trong PR #62. Canvas Stitch không truy cập được từ Cloud do lỗi kết nối proxy. Hai màn Mobile được duyệt qua prototype responsive theo kiểm kê thiết kế. [Stitch](https://stitch.withgoogle.com/projects/15029798778414010901) · [Kiểm kê thiết kế](../../stitch-review/ROUTE-COVERAGE.md)

| Màn hình | Desktop 1280 × 900 | Mobile 390 × 900 |
| --- | --- | --- |
| Thông báo | [Khung Stitch 24](notifications-desktop.jpg) | [Prototype responsive](notifications-mobile.jpg) |
| Không tìm thấy trang | [Khung Stitch 30](not-found-desktop.jpg) · [Danh mục khi cuộn](not-found-catalog-desktop.jpg) | [Prototype responsive](not-found-mobile.jpg) |

## Nguyên nhân và thay đổi

| Khu vực | Nguyên nhân | Thay đổi |
| --- | --- | --- |
| Cả hai màn | Font phụ thuộc Google Fonts nên Chromium dùng font dự phòng khi mạng bên ngoài bị chặn. Các nút còn ghi đè biến thể bằng nhiều lớp cục bộ. Header chung thiếu lối vào đơn hàng trong hai màn này. | Dùng lại các subset Be Vietnam Pro Latin và Vietnamese đã có trong repo, cùng biến thể nút, token và header chung. Thêm liên kết đơn hàng trên Desktop. |
| Thông báo Desktop | Bố cục cũ để trống cột vận chuyển. Viền bao quanh và đổ bóng của từng thẻ làm mất điểm nhấn bên trái của thông báo chưa đọc. Dữ liệu cho mỗi dòng đã có trong API. | Dùng lưới hai cột, thẻ phẳng, vạch chưa đọc, nhãn rõ trạng thái và số lượng theo loại khi danh sách đã tải hết. Tóm tắt vận chuyển dùng một đơn từ thông báo có tham chiếu hợp lệ và hiển thị chính xác carrier, trạng thái, ETA hoặc mã vận đơn khi dữ liệu tồn tại. |
| Thông báo Mobile | Cột biểu tượng xếp phía trên nội dung làm thẻ cao. Bộ lọc và phần giới thiệu dùng cách trình bày Desktop. | Đặt biểu tượng cạnh nội dung, dùng tiêu đề và nhóm bộ lọc theo prototype, giữ vùng chạm tối thiểu 44 px, điều hướng mobile và thao tác đã đọc hiện có. |
| Danh sách thông báo | Service cũ gọi cố định `page=0` dù hợp đồng trả `hasNext`. | Tải thêm 20 bản ghi theo yêu cầu, giữ dữ liệu đang hiển thị nếu trang kế tiếp lỗi, thử lại cùng trang và lọc trên dữ liệu đã tải. Đánh dấu một hoặc tất cả cập nhật cache các trang, hoàn tác khi lỗi và đồng bộ lại bộ đếm. |
| 404 Desktop và Mobile | Hero dùng thẻ bo viền và shadow khác khung duyệt. Cỡ chữ, số nền 404, khoảng cách và CTA danh mục lệch. | Chỉnh bề mặt phẳng, bố cục hero, typography và lưới ảnh 3:4. Trên Mobile xếp dọc CTA khôi phục. Dùng lại danh mục và đường dẫn hiện có. Tìm kiếm giữ dấu tiếng Việt, và trang giữ `noindex`. |

## API, kiến trúc và hiệu suất

Customer Web dùng `GET /notifications` với `page`, `size=20` và `sort=createdAt,desc`. Trang kế tiếp chỉ phát sinh request khi người dùng chọn tải thêm. Cache dùng chung số chưa đọc với header. Sau PATCH một mục, API trả lại bản ghi đã cập nhật và ứng dụng đồng bộ bộ đếm. PATCH tất cả cập nhật cache các trang đã tải, đồng bộ lại bộ đếm và giữ khả năng hoàn tác khi lỗi. Các PATCH không phát sinh lượt tải lại toàn bộ trang đã tích lũy.

Sidebar gọi tối đa một truy vấn cho đơn được chọn khi có tham chiếu vận chuyển trên Desktop, dùng cache của màn theo dõi và kiểm tra quyền sở hữu ở endpoint sẵn có. Mobile không gọi endpoint này. Khi bản ghi vận đơn hoặc trường tùy chọn không có, màn thông báo vẫn dùng được và link theo dõi đi qua trạng thái lỗi sẵn có của route đích. Không có fan-out theo từng thông báo, thay đổi schema, query Backend, payload, API Contract hoặc ranh giới module. Kiểm thử tích hợp chạy Backend ở revision CI đã pin. Runner xác nhận revision Admin Web theo cấu hình CI. Source Backend và Admin Web giữ nguyên. Chưa đo response time hay p95 trên môi trường triển khai. [API Customer](../../../API.md)

## Sai lệch còn lại

- **Hai màn Desktop.** Header dùng logo và điều hướng storefront đang hỗ trợ. Khung Stitch có nhãn thương hiệu phụ, Lookbook và cách sắp xếp nhóm tiện ích khác.
- **Thông báo Desktop.** Khung mẫu có cài đặt kênh thông báo, trạng thái WebSocket, lookbook, phần trăm tiến độ và chi tiết sản phẩm trong sidebar. Contract hiện tại không cung cấp các luồng cài đặt kênh, WebSocket, chiến dịch hoặc phần trăm tiến độ. Sidebar dùng trạng thái và các mốc vận chuyển thực từ endpoint hiện có. Nội dung và số đếm đến từ API, vì vậy khác số liệu minh họa. Sidebar xuất hiện khi có tham chiếu vận chuyển phù hợp và API trả về vận đơn.
- **404 Desktop.** Khung có dòng chẩn đoán, trạng thái phiên, chat và nhãn chiến dịch trên ảnh. Bản triển khai giữ CTA có route hỗ trợ, ảnh danh mục đã lưu và nội dung hướng dẫn có thể kiểm chứng. Nginx phục vụ shell SPA với HTTP 200 tại `/404`. Chuyển hướng phía client và `noindex` vẫn được kiểm thử.
- **Mobile.** Prototype có thanh duyệt, dữ liệu mẫu, và gợi ý giỏ hàng cho 404. Bản chạy thật dùng header và thanh điều hướng của storefront, giữ danh sách có trạng thái đọc, tìm kiếm và các CTA khôi phục. Hai màn chưa có khung Stitch Mobile riêng để xác nhận 1:1.

## Kiểm thử

| Phạm vi | Kết quả |
| --- | --- |
| Lint, TypeScript, type check E2E và build Customer | Đạt |
| Vitest | 62 test qua |
| Chromium mocked | 74 test qua, gồm 7 kịch bản Issue #40 |
| Chromium live | Luồng mua hàng và thanh toán Mock qua trên Backend, MariaDB và Redis đã pin |
| API thông báo live | 21 bản ghi lên hai trang, đọc lại cùng ID không giảm bộ đếm hai lần, đánh dấu tất cả được lưu và bộ đếm về 0 |
| Docker image smoke | Build và kiểm tra điều hướng trực tiếp, tài nguyên tĩnh và API path qua |
| Diff | `git diff --check` qua |

Node 24.22.3 và npm 11.19.1 theo repo. CDN tải trình duyệt bị chặn, nên các bộ E2E chạy Playwright của repo với Chromium 156.0.8078.79 và FFmpeg có sẵn trong Cloud. Docker smoke dùng CA của môi trường qua tùy chọn BuildKit có sẵn. Báo cáo máy đọc của hai bộ E2E nằm trong `ci-results/mocked/` và `ci-results/live/`. [Customer CI](../../../docs/customer-ci.md)

**Trạng thái.** Chưa đánh dấu Ready for Review do chưa xác minh canvas Stitch trực tiếp và các sai lệch thị giác được ghi ở trên.
