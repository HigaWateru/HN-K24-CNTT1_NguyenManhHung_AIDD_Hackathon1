# Kế Hoạch Thực Hiện — cateringbox-order

## Bước 1: Mục 4.1 — Kiểm tra suất còn lại, Lọc theo ngày giao & Xác nhận đơn
- **Phạm vi tác động**:
  - Backend: `MealOrderRepository`, `MealOrderService`, `MealOrderController`.
  - Frontend: `frontend/src/api/ordersApi.js`, `frontend/src/App.jsx`, `frontend/src/styles.css` (nếu cần).
- **Công việc**:
  1. Tính `remainingBoxes` theo các đơn giữ suất (`PENDING`, `CONFIRMED`, `DELIVERED`) trong `createOrder`, không mutate `MenuItem`.
  2. Bổ sung tham số `date` cho `GET /api/orders`, kết hợp đồng thời với `status` và giữ thứ tự `id` tăng dần.
  3. Cài đặt `POST /api/orders/{id}/confirm`.
  4. Thêm ô chọn ngày giao và nút "Xác nhận" trên giao diện React.
- **Cách kiểm chứng**:
  - `curl.exe`: tạo đơn vượt suất còn lại (`409`), tạo bằng đúng suất còn lại (`201`), lọc `date=2026-12-18&status=PENDING`, lọc ngày sai (`400`), xác nhận `#2` (`200`), xác nhận sai trạng thái / không tồn tại (`409`/`404`).
  - Frontend: `npm run build` thành công; kiểm tra lọc và xác nhận trên `http://localhost:5173`.

## Bước 2: Mục 4.2 — Tăng số suất có tính phí & Lưu lịch sử vào MySQL
- **Phạm vi tác động**:
  - Backend: `application.properties`, `QuantityChangeLog`, `QuantityChangeLogRepository`, `ChangeQuantityRequest`, `MealOrderService`, `MealOrderController`.
  - Frontend: `frontend/src/api/ordersApi.js`, `frontend/src/App.jsx`.
- **Công việc**:
  1. Thêm cấu hình `spring.jackson.deserialization.accept-float-as-int=false`.
  2. Tạo entity `QuantityChangeLog` (`quantity_change_logs`) và repository tương ứng.
  3. Cài đặt `POST /api/orders/{id}/quantity` và `GET /api/orders/{id}/history` đáp ứng toàn bộ quy tắc `400/404/409` và quy tắc giờ chốt bếp trong `docs/spec.md`.
  4. Thêm nút "Tăng suất" và khu vực xem lịch sử tăng suất trên React UI.
- **Cách kiểm chứng**:
  - `curl.exe`: tăng 1–10 suất, tăng >= 11 suất, vượt suất còn lại (`409`, đơn giữ nguyên), tăng lần 3 (`409`), sai `newQuantity` (`400`), `deliveryDate <= TODAY` (`409`), gọi API lịch sử (`200`).
  - Frontend: thao tác tăng suất, bấm F5 tải lại trang, xác nhận lịch sử vẫn hiển thị; `npm run build` không lỗi.

## Bước 3: Mục 4.3 — Giao đơn, Phí dịch vụ, VAT, Giờ chốt bếp & Báo cáo ngày
- **Phạm vi tác động**:
  - Backend: `DeliverOrderRequest`, `DailyReportResponse` (hoặc Map), `ReportController` (hoặc trong `MealOrderController`), `MealOrderService`.
  - Frontend: `frontend/src/api/ordersApi.js`, `frontend/src/App.jsx`.
- **Công việc**:
  1. Cài đặt `POST /api/orders/{id}/deliver` dùng phép tính số nguyên `long` cho phí dịch vụ (5% làm tròn lên hàng nghìn, tối đa `150.000`, miễn phí nếu `lateMinutes >= 30`) và VAT (8% làm tròn hàng nghìn gần nhất).
  2. Cài đặt `GET /api/reports/daily?date=YYYY-MM-DD` tính tổng `dailyLimit` động từ bảng `menu_items`.
  3. Thêm nút "Giao đơn" (kèm ô nhập `lateMinutes`) và khung "Báo cáo theo ngày giao" trên giao diện React.
- **Cách kiểm chứng**:
  - `curl.exe`: giao đúng giờ, trễ 29 phút vs 30 phút, chạm trần `150.000`, `lateMinutes` âm (`400`), sai trạng thái/ngày giao (`409`), xác nhận/tăng suất sau `DELIVERED` (`409`), ca kiểm chốt bếp trên `#3` (`409`), báo cáo ngày `2026-12-15` (4 đơn, 100 suất, 40%, `5.338.000`), sai tham số báo cáo (`400`).
  - Frontend: `npm run build` không lỗi; chạy toàn bộ luồng trên UI không có lỗi đỏ trên Console.

## Bước 4: Kiểm thử ghép nối, Phản biện `sample-agent.diff` & Nộp bài
- **Công việc**:
  1. Dừng Backend, nạp lại `database/init.sql`, bật lại Backend, chạy các ca thực tế và ghi kết quả thật vào `submission.md`.
  2. Hoàn thiện bảng phân tích 3 lỗi trong `sample-agent.diff` ở Mục 5 của `submission.md`.
  3. Chạy `npm run build`, `git log --oneline`, `git diff --stat <commit-đầu> HEAD`, `git status`, kiểm tra không lọt tệp mật khẩu/build rồi commit và push lên GitHub.