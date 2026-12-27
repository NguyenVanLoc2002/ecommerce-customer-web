# Issue #39 · Đối chiếu giao diện xác thực

Ngày 01/12/2026. Nhánh `fix/39-align-auth-with-stitch` được tạo trong checkout chính sau khi đồng bộ `dev` tới `c1e24a24636188ad0efba3974d504e5674fd155b`. Issue #39 và issue cha #27 không có comment. PR #61 xác nhận các khung desktop 25–29 và nguồn tham chiếu mobile. [Issue #39](https://github.com/NguyenVanLoc2002/ecommerce-customer-web/issues/39) · [PR #61](https://github.com/NguyenVanLoc2002/ecommerce-customer-web/pull/61)

## Ảnh đối chiếu

Mỗi ảnh gồm **bản tham chiếu ở trái, Before ở giữa và After ở phải**. Desktop lấy cột Stitch đã xuất trong `../compare/`. Mobile lấy cột prototype responsive được PR #61 dùng khi duyệt, chụp toàn trang ở đúng viewport 390 × 900. Thanh điều khiển và dữ liệu minh họa của prototype thuộc môi trường duyệt thiết kế. Canvas trực tiếp trả lỗi `ERR_TUNNEL_CONNECTION_FAILED` trong Cloud nên chưa thể xác nhận ảnh lưu khớp với bản canvas hiện tại. [Stitch](https://stitch.withgoogle.com/projects/15029798778414010901) · [Kiểm kê màn hình](../../stitch-review/ROUTE-COVERAGE.md)

| Route | Desktop | Mobile |
| --- | --- | --- |
| `/login` | [1280 × 1140](desktop-login.webp) | [390 × 900](mobile-login.webp) |
| `/register` | [1280 × 1385](desktop-register.webp) | [390 × 900](mobile-register.webp) |
| `/forgot-password` | [1280 × 1212](desktop-forgot-password.webp) | [390 × 900](mobile-forgot-password.webp) |
| `/verify-otp` | [1280 × 1087](desktop-verify-otp.webp) | [390 × 900](mobile-verify-otp.webp) |
| `/reset-password` | [1280 × 1110](desktop-reset-password.webp) | [390 × 900](mobile-reset-password.webp) |

Before và After là ảnh từ app trên Chromium với cùng viewport và API test fixture. Form chạy trong môi trường kiểm thử, nhập email kiểm thử để vào bước OTP và mã kiểm thử để vào bước đổi mật khẩu. Ảnh chụp trạng thái form mặc định, còn bộ test kiểm tra toast, pending, lỗi và các chuyển tiếp.

## Nguyên nhân và kết quả

| Phạm vi | Nguyên nhân ở baseline | Điều chỉnh và sai lệch còn lại |
| --- | --- | --- |
| Dùng chung | Header thiếu dòng nhận diện phụ và tái sử dụng màu olive ở avatar. Card, input và CTA dùng nền, viền và bóng khác Stitch. Cloud chặn Google Fonts nên Be Vietnam Pro rơi về font dự phòng. | Chuẩn hóa token trong layout auth, card, field và nút dùng chung. Phục vụ font WOFF2 Latin và tiếng Việt cho các weight 400, 500 và 600. Footer giữ bản quyền hiện hành. Điều khoản, chính sách riêng tư và hotline trong mock chưa có nội dung hoặc đích điều hướng xác thực trong repo. |
| Đăng nhập | Panel ảnh thiếu nhãn bộ sưu tập và chú thích dưới ảnh. CTA có mũi tên và field chưa phân biệt yêu cầu bằng dấu sao. | Khôi phục cấu trúc panel, nhãn và CTA theo khung 25. Thông báo điều hướng đọc đích thực tế. Form khởi tạo trống. “Ghi nhớ đăng nhập” và kịch bản khóa sau năm lần sai đòi hỏi hành vi phiên hoặc chính sách khóa được xác nhận riêng. |
| Đăng ký | Form thiếu vạch phản hồi quy tắc mật khẩu, phần chuyển sang đăng nhập chưa có dải nền riêng và khoảng trống phía trên lệ thuộc bố cục cũ. | Thêm vạch phản hồi theo quy tắc hiện hành và giữ hai ô tên thẳng hàng trên desktop. Dấu sao theo trường thực sự bắt buộc. Họ đệm và số điện thoại vẫn tùy chọn. Ô xác nhận mật khẩu và checkbox điều khoản trong mock làm thay đổi bộ trường hoặc điều kiện đăng ký đã duyệt. |
| Quên mật khẩu | Header của card thiếu masthead hai đầu, icon và bộ nhãn dùng biến thể chung khác khung 27. | Khôi phục masthead và chỉnh icon, card, khoảng cách, nút quay lại. Ô blazer, giá và CTA trong mock là nội dung minh họa. Catalog hiện có thể trả sản phẩm nổi bật nói chung, nhưng không có cấu hình chỉ định sản phẩm cho trang khôi phục. |
| Xác minh OTP | Thiếu breadcrumb với ngữ cảnh tài khoản trên desktop, sắc độ và icon card khác khung 28. | Dùng breadcrumb có liên kết thật, nhãn hiện hành và icon theo khung. Desktop hiển thị sáu ô trên một input. Mobile giữ một ô như prototype. Bộ đếm 60 giây cho biết thời gian chờ gửi lại. Endpoint yêu cầu OTP trả `ApiResponse<Void>`, nên thời điểm hết hạn chỉ được xác định qua phản hồi xác minh. |
| Đặt lại mật khẩu | Panel ảnh thiếu cấu trúc nhãn và caption. Dải thao tác và checklist có thứ bậc chữ khác khung 29. | Khôi phục bố cục ảnh, caption, checklist và dải thao tác. Giữ phản hồi Backend cho mã hết hạn, mật khẩu trùng hoặc không khớp. Khung có tuyên bố mã hóa và trạng thái mô phỏng phục vụ review. Checklist UI giữ giới hạn Zod 8–64 ký tự hiện hành, trong khi DTO được tài liệu hóa hỗ trợ tối đa 128 ký tự. |

## Hợp đồng và tác động

Thay đổi runtime nằm trong Customer Web. Không đổi query, DB, payload hay nghiệp vụ Backend. Không thêm request catalog vào luồng khôi phục. Không cần đồng bộ thay đổi ứng dụng Admin vì không có thay đổi hợp đồng dùng chung. Session tiếp tục dùng access token trong bộ nhớ, refresh token trong cookie HttpOnly và request xác thực có credentials. Zod, vòng đời OTP, xử lý lỗi và chặn gửi trùng được kiểm tra qua bộ test hiện tại. [API.md](../../../API.md)

Nếu sau này cần hiển thị hạn OTP chính xác, Backend phải quyết định cách trả metadata nhất quán cho cả email đã đăng ký và chưa đăng ký, tránh tiết lộ tài khoản qua shape hoặc timing. Điều đó cũng cần kiểm tra các consumer của phản hồi `Void`, giới hạn gửi, ranh giới auth/verification và tài liệu hợp đồng. Tùy chọn ghi nhớ thiết bị liên quan đến tuổi thọ cookie, thu hồi phiên và chính sách phiên hiện hành. Hai thay đổi này cần quyết định nghiệp vụ trước khi triển khai.

Chi phí trực tiếp của font gồm 100.972 byte WOFF2 cho toàn bộ sáu tập con. Trình duyệt chọn tập con theo chữ và weight thực tế. Không có phép đo latency production trong lần kiểm tra này.

## Kiểm thử

| Kiểm tra | Bằng chứng |
| --- | --- |
| Lint, typecheck, E2E typecheck và production build | Đạt với Node 24.22.3 và npm 11.19.1 |
| Vitest Customer Web | 62/62 đạt |
| Chromium mock | 73/73 đạt, bao gồm xác thực và các luồng hồi quy storefront, tài khoản và checkout. Dùng Chromium hệ thống vì CDN trình duyệt Playwright bị Cloud chặn. |
| Chromium live | 1/1 luồng mua và thanh toán Mock đạt. MariaDB và Redis riêng, Backend `6e3c963`, Admin được kiểm tra SHA `533bb60`. Luồng gồm đăng ký tài khoản fixture, đăng nhập bằng trình duyệt và ghi nhận đơn đã thanh toán. |
| Backend auth | 31/31 test controller, service và OTP đạt trên checkout Backend hiện có. |
| Docker smoke | Đạt với CA của môi trường Cloud và retry khởi động Nginx. Kiểm tra điều hướng trực tiếp cho cả năm route xác thực, tài nguyên JS và lỗi 404 cho đường dẫn thiếu. |
| Phát email OTP thật | Chưa kiểm tra qua SMTP. Kịch bản ngăn lộ tài khoản, mã sai, hết hạn, gửi lại và đổi mật khẩu dùng API fixture trên trình duyệt và test Backend. |

Issue vẫn mở. Chưa đánh dấu Ready for Review vì xác nhận 1:1 với canvas Stitch hiện tại còn thiếu, mobile chỉ có bản prototype responsive và các khác biệt nghiệp vụ trong bảng cần được chấp nhận để nghiệm thu.
