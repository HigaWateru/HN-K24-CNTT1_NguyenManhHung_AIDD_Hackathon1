# Quy Ước Dự Án — cateringbox-order

## 1. Công nghệ & Cấu trúc thư mục
- **Backend**: Java 17, Spring Boot 3, Spring Data JPA, MySQL 8 (`cateringbox-order/backend/`, cổng `8080`, chạy bằng `.\gradlew.bat bootRun` hoặc `./gradlew bootRun`).
- **Frontend**: React + Vite (`cateringbox-order/frontend/`, cổng `5173`, chạy bằng `npm run dev`, kiểm tra build bằng `npm run build`).
- **CSDL mẫu**: `cateringbox-order/database/init.sql`. Hibernate dùng `spring.jpa.hibernate.ddl-auto=update`.

## 2. Tệp được bảo vệ & Quy tắc KHÔNG ĐƯỢC SỬA
- **TUYỆT ĐỐI KHÔNG** chỉnh sửa `cateringbox-order/database/init.sql`, `sample-agent.diff`, hoặc `cateringbox-order/.env`.
- **TUYỆT ĐỐI KHÔNG** thay đổi giá trị `CATERINGBOX_TODAY=2026-12-16` (`cateringbox.today`).
- **TUYỆT ĐỐI KHÔNG** viết cứng (hardcode) ID mẫu, ngày mẫu, đơn giá, số tiền hoặc tổng `dailyLimit = 250`; hệ thống được chấm trên bộ dữ liệu khác có cùng cấu trúc bảng.
- **TUYỆT ĐỐI KHÔNG** commit `.env`, `backend/build/`, `backend/.gradle/`, `frontend/node_modules/`, hoặc `frontend/dist/`.

## 3. Quy ước đặt tên & Ngôn ngữ mã nguồn
- Mọi tệp, lớp Java, phương thức, biến, đường dẫn API, DTO, component/hàm React, bảng MySQL và cột mới **BẮT BUỘC** đặt bằng tiếng Anh có nghĩa (`PascalCase` cho tên lớp, `camelCase` cho biến/hàm Java & JS, `snake_case` cho tên bảng/cột SQL).

## 4. Chuẩn API & Xử lý lỗi
- Mọi phản hồi lỗi **BẮT BUỘC** trả JSON dạng `{ "error": "<thông báo rõ ràng>" }` thông qua `ApiException` và `GlobalExceptionHandler`.
- Quy ước mã trạng thái HTTP (kiểm chứng được):
  - `400 Bad Request`: thiếu/rỗng trường bắt buộc, JSON sai cú pháp, giá trị số không phải số nguyên (`spring.jackson.deserialization.accept-float-as-int=false`), ngày sai định dạng hoặc không tồn tại trên lịch (`YYYY-MM-DD`), giá trị sai miền (`quantity < 5`, `newQuantity <= quantity`, `addedBoxes > 30`, `lateMinutes < 0`).
  - `404 Not Found`: không tìm thấy `menuItemId` hoặc `orderId`.
  - `409 Conflict`: vi phạm trạng thái hoặc quy tắc nghiệp vụ (vượt số suất còn lại, sai trạng thái chuyển đổi, tăng suất quá 2 lần, vi phạm ngày giao / giờ chốt bếp, thao tác xác nhận/tăng suất trên đơn `DELIVERED` hoặc `CANCELLED`).

## 5. Toàn vẹn dữ liệu & Quy tắc tính toán
- Tiền tệ là **số nguyên VND** (`int`/`long`). **KHÔNG** dùng `double` hoặc `float` để tính hoặc làm tròn tiền; chỉ dùng phép toán số nguyên `long` hoặc `BigDecimal`.
- Luôn lấy ngày hiện tại của hệ thống thông qua `MealOrderService.getToday()` (**KHÔNG** gọi `LocalDate.now()`).
- **KHÔNG** thay đổi trực tiếp thuộc tính của JPA entity đang được Hibernate quản lý (ví dụ không gọi `MenuItem.setDailyLimit(...)`) để lưu tạm số suất còn lại.
- Thao tác ghi nhiều bước (ví dụ cập nhật `MealOrder` và thêm bản ghi `QuantityChangeLog`) **BẮT BUỘC** đặt trong `@Transactional`.

## 6. Bảo toàn tính năng cũ & Tiêu chí kiểm chứng
- Giữ nguyên các API và hành vi sẵn có: `GET /api/health`, `GET /api/menu-items`, `GET /api/orders` (sắp xếp tăng dần theo `id`), `POST /api/orders` (tối thiểu 5 suất, `deliveryDate > TODAY`) và luồng giao diện React hiện tại.
- Sau mỗi bước triển khai, phải kiểm chứng:
  1. Backend biên dịch và khởi động không lỗi (`./gradlew test` hoặc `./gradlew bootRun`).
  2. Frontend build không lỗi (`npm run build` trong `frontend/`).
  3. Console trình duyệt không có lỗi đỏ và `git diff --stat` chỉ thay đổi trong phạm vi cho phép.