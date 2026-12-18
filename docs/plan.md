# Kế Hoạch Thực Hiện — cateringbox-order

## Bước 1: Mục 4.1 — Kiểm tra suất còn lại, Lọc theo ngày giao & Xác nhận đơn
- **Tệp thay đổi / tạo mới**:
  - Backend:
    - `cateringbox-order/backend/src/main/java/com/cateringbox/repository/MealOrderRepository.java`
    - `cateringbox-order/backend/src/main/java/com/cateringbox/service/MealOrderService.java`
    - `cateringbox-order/backend/src/main/java/com/cateringbox/controller/MealOrderController.java`
  - Frontend:
    - `cateringbox-order/frontend/src/api/ordersApi.js`
    - `cateringbox-order/frontend/src/App.jsx`
    - `cateringbox-order/frontend/src/styles.css`
- **Công việc chi tiết**:
  1. Trong `MealOrderRepository`, bổ sung query đếm/lấy đơn giữ suất (`PENDING`, `CONFIRMED`, `DELIVERED`) theo `menuItemId` và `deliveryDate` (hoặc lọc theo `deliveryDate`/`status` giữ thứ tự `id` tăng dần).
  2. Trong `MealOrderService.createOrder`, tính `remainingBoxes` bằng biến cục bộ (không gọi `MenuItem.setDailyLimit(...)`), trả `409 Conflict` nếu `quantity > remainingBoxes`, cho phép tạo (`201`) khi `quantity == remainingBoxes`.
  3. Cập nhật `GET /api/orders` nhận thêm tham số tùy chọn `date`, validate strict qua `parseStrictDate`, kết hợp đồng thời với `status`, luôn sắp xếp `id` tăng dần.
  4. Cài đặt `POST /api/orders/{id}/confirm` (`404` nếu không tồn tại, `409` nếu trạng thái khác `PENDING` hoặc `deliveryDate < TODAY`, cho phép `deliveryDate == TODAY`).
  5. Cập nhật `ordersApi.js` và `App.jsx`: thêm bộ lọc ngày giao kết hợp với trạng thái, thêm nút "Xác nhận" cho đơn `PENDING`.
- **Lệnh & thao tác kiểm chứng**:
  - Backend compile & boot:
    - `.\gradlew.bat compileJava` và `.\gradlew.bat bootRun` (trong `cateringbox-order/backend/`).
  - Kiểm tra API bằng `curl.exe`:
    - `POST /api/orders` món `4`, ngày `2026-12-19`, `quantity: 6` (vượt 5 suất còn lại) → `409 Conflict`.
    - `POST /api/orders` món `4`, ngày `2026-12-19`, `quantity: 5` (bằng đúng suất còn lại) → `201 Created`.
    - `GET /api/orders?date=2026-12-18&status=PENDING` → `200 OK` chỉ gồm `#5`, `#7`.
    - `GET /api/orders?date=2026-13-01` → `400 Bad Request`.
    - `POST /api/orders/2/confirm` (`deliveryDate == 2026-12-16`) → `200 OK`, chuyển `CONFIRMED`.
    - `POST /api/orders/999/confirm` → `404 Not Found`; `POST /api/orders/1/confirm` (đã `CONFIRMED`) → `409 Conflict`.
  - Frontend:
    - `npm run build` (trong `cateringbox-order/frontend/`) không lỗi.
    - Mở `http://localhost:5173`, lọc ngày `2026-12-18` + `Chờ xác nhận`, bấm nút "Xác nhận", kiểm tra Console không có lỗi đỏ.

---

## Bước 2: Mục 4.2 — Tăng số suất có tính phí & Lưu lịch sử vào MySQL
- **Tệp thay đổi / tạo mới**:
  - Backend:
    - `cateringbox-order/backend/src/main/resources/application.properties` (thêm `spring.jackson.deserialization.accept-float-as-int=false`)
    - `cateringbox-order/backend/src/main/java/com/cateringbox/model/QuantityChangeLog.java` (mới)
    - `cateringbox-order/backend/src/main/java/com/cateringbox/repository/QuantityChangeLogRepository.java` (mới)
    - `cateringbox-order/backend/src/main/java/com/cateringbox/dto/ChangeQuantityRequest.java` (mới)
    - `cateringbox-order/backend/src/main/java/com/cateringbox/service/MealOrderService.java`
    - `cateringbox-order/backend/src/main/java/com/cateringbox/controller/MealOrderController.java`
  - Frontend:
    - `cateringbox-order/frontend/src/api/ordersApi.js`
    - `cateringbox-order/frontend/src/App.jsx`
    - `cateringbox-order/frontend/src/styles.css`
- **Công việc chi tiết**:
  1. Bật `spring.jackson.deserialization.accept-float-as-int=false` để từ chối số thực (VD `25.5`) với `400 Bad Request`.
  2. Tạo entity `QuantityChangeLog` ánh xạ bảng `quantity_change_logs` (`id`, `order_id`, `old_quantity`, `new_quantity`, `added_quantity`, `fee`, `changed_date`) và `QuantityChangeLogRepository` (`findByOrderIdOrderByIdAsc`).
  3. Cài đặt `@Transactional` cho `POST /api/orders/{id}/quantity`:
     - Validate `400` (`newQuantity` thiếu/không nguyên/`<= quantity`/`addedBoxes > 30`), `404` (không thấy đơn), `409` (trạng thái khác `PENDING`/`CONFIRMED`, `deliveryDate <= TODAY`, `deliveryDate == TODAY + 1` theo quy tắc chốt bếp, `modifyCount >= 2`, `addedBoxes > remainingBoxes`).
     - Tính phí bằng số nguyên `long` (10 suất đầu 100%, từ suất thứ 11 tính 90%).
     - Cập nhật đơn (`quantity`, `modifyCount`, `addedAmount`), lưu `QuantityChangeLog`, trả `{ "order", "fee", "history" }`.
  4. Cài đặt `GET /api/orders/{id}/history` trả `{ "order", "history" }` (`404` nếu không tồn tại).
  5. Cập nhật React UI: thêm thao tác "Tăng suất" cho đơn hợp lệ và phần xem lịch sử tăng suất lấy từ backend.
- **Lệnh & thao tác kiểm chứng**:
  - Backend compile & boot:
    - `.\gradlew.bat compileJava` và khởi động lại `.\gradlew.bat bootRun` (để Hibernate tạo bảng `quantity_change_logs`).
  - Kiểm tra API bằng `curl.exe`:
    - Tăng `1..10` suất (VD `#4` từ `25` lên `30`, phí `200.000`) → `200 OK`.
    - Tăng `>= 11` suất (VD `#17` từ `30` lên `42` = thêm `12` vượt suất còn `10` → `409` kiểm tra không đổi đơn; hoặc `#21` từ `10` lên `22` = thêm `12`, 10 suất `40.000` + 2 suất `36.000` = `472.000`) → `200 OK`.
    - Tăng lần 3 trên `#9` (`modifyCount == 2`) → `409 Conflict`.
    - `newQuantity` là `25.5`, `<= quantity`, hoặc `addedBoxes = 31` → `400 Bad Request`.
    - Đơn có `deliveryDate <= TODAY` (`#1`, `#11`) → `409 Conflict`.
    - `GET /api/orders/21/history` → `200 OK` chứa lịch sử tăng suất.
  - Frontend:
    - `npm run build` không lỗi.
    - Thao tác tăng suất trên `http://localhost:5173`, bấm **F5** tải lại trang và mở lại lịch sử đơn để xác nhận dữ liệu bền vững trong MySQL; kiểm tra Console không lỗi đỏ.

---

## Bước 3: Mục 4.3 — Giao đơn, Phí dịch vụ, VAT, Giờ chốt bếp & Báo cáo theo ngày giao
- **Tệp thay đổi / tạo mới**:
  - Backend:
    - `cateringbox-order/backend/src/main/java/com/cateringbox/dto/DeliverOrderRequest.java` (mới)
    - `cateringbox-order/backend/src/main/java/com/cateringbox/dto/DailyReportResponse.java` (mới)
    - `cateringbox-order/backend/src/main/java/com/cateringbox/controller/ReportController.java` (mới)
    - `cateringbox-order/backend/src/main/java/com/cateringbox/service/MealOrderService.java`
    - `cateringbox-order/backend/src/main/java/com/cateringbox/controller/MealOrderController.java`
  - Frontend:
    - `cateringbox-order/frontend/src/api/ordersApi.js`
    - `cateringbox-order/frontend/src/App.jsx`
    - `cateringbox-order/frontend/src/styles.css`
- **Công việc chi tiết**:
  1. Cài đặt `POST /api/orders/{id}/deliver`:
     - Nhận `DeliverOrderRequest` (body tùy chọn, `lateMinutes` mặc định `0`; `< 0` hoặc số thực → `400`).
     - Kiểm tra `404` và `409` (`status != CONFIRMED` hoặc `deliveryDate != TODAY`).
     - Tính `serviceFee`, `vatAmount`, `totalAmount` hoàn toàn bằng số nguyên `long` theo công thức làm tròn trong `docs/spec.md`.
     - Cập nhật `status = DELIVERED`, `deliveredDate = TODAY`, trả `{ "order" }`.
  2. Cài đặt `GET /api/reports/daily?date=YYYY-MM-DD` trong `ReportController`:
     - Validate `date` bắt buộc & hợp lệ (`400`).
     - Tính `totalDailyLimit` động từ `menuItemRepository.findAll()` và `fillRatePercent` làm tròn nửa lên bằng số nguyên `long`.
  3. Cập nhật React UI: thêm thao tác "Giao đơn" (cho phép nhập `lateMinutes`), hiển thị chi tiết `serviceFee`/`vatAmount`/`totalAmount`, và thêm khung "Báo cáo theo ngày giao".
- **Lệnh & thao tác kiểm chứng**:
  - Backend compile & boot:
    - `.\gradlew.bat compileJava` và `.\gradlew.bat bootRun`.
  - Kiểm tra API bằng `curl.exe`:
    - Giao `#1` (`lateMinutes = 0`) → `serviceFee = 68.000`, `vatAmount = 113.000`, `totalAmount = 1.531.000`, `status = DELIVERED`.
    - Giao trễ `>= 30` phút (VD `lateMinutes = 30`) → `serviceFee = 0`.
    - `lateMinutes = -1` hoặc `10.5` → `400 Bad Request`.
    - Giao đơn chưa xác nhận hoặc `deliveryDate != TODAY` (VD `#3`, `#4`) → `409 Conflict`.
    - Sau khi giao `#1`, thử `POST /api/orders/1/confirm` và `POST /api/orders/1/quantity` → đều trả `409 Conflict`.
    - Ca kiểm chốt bếp: `POST /api/orders/3/quantity` với `{"newQuantity": 30}` → `409 Conflict`.
    - `GET /api/reports/daily?date=2026-12-15` → `200 OK` (`deliveredOrders=4, deliveredBoxes=100, totalDailyLimit=250, fillRatePercent=40, revenue=5338000`).
    - `GET /api/reports/daily` (thiếu `date`) hoặc `?date=2026-02-30` → `400 Bad Request`.
  - Frontend:
    - `npm run build` không lỗi; kiểm tra toàn bộ luồng UI và Console không có lỗi đỏ.

---

## Bước 4: Kiểm thử ghép nối, Hoàn thiện `submission.md` & Đối chiếu phạm vi
- **Công việc chi tiết**:
  1. Dừng Backend, nạp lại sạch CSDL từ `cateringbox-order/database/init.sql` (không sửa tệp này), khởi động lại Backend và Frontend.
  2. Chạy trọn bộ kịch bản kiểm thử tích hợp end-to-end cho cả 4.1, 4.2, 4.3 (bao gồm các ca thành công, ca lỗi, ca biên và ca kiểm chốt bếp trên `#3`); ghi lại đầu vào/đầu ra thật vào các Mục 2, 3, 4 của `submission.md`.
  3. Hoàn thiện Mục 1 (đường dẫn tài liệu & mục quyết định giờ chốt bếp) và Mục 5 (bảng phân tích 3 lỗi trong `sample-agent.diff`: mutation `menuItem.setDailyLimit(...)`, thiếu điều kiện lọc `status` khi có `date` trong `listOrders`, và dùng `Math.round(unitPrice * 0.9 * discountedBoxes)` / `deliveryDate.isBefore(today)` cho phép tăng suất đúng ngày giao `TODAY` & thiếu kiểm soát số thực) trong `submission.md`.
  4. Chạy kiểm tra cuối:
     - `.\gradlew.bat test` (trong `cateringbox-order/backend/`)
     - `npm run build` (trong `cateringbox-order/frontend/`)
     - `git status --short`
     - `git diff --stat <commit-đầu> HEAD`
     - Xác nhận tuyệt đối không chỉnh sửa `database/init.sql`, `sample-agent.diff`, `.env`, không lọt tệp build/secret, rồi dán kết quả vào Mục 6 của `submission.md`.
