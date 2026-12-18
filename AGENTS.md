# Quy Ước Dự Án — cateringbox-order

## 1. Công nghệ & Cấu trúc mã nguồn hiện có
- **Backend**: Java 17, Spring Boot `3.3.5`, Spring Data JPA, MySQL 8 (`cateringbox-order/backend/`, cổng `8080`, chạy bằng `.\gradlew.bat bootRun` hoặc `./gradlew bootRun` từ `cateringbox-order/backend/`).
  - Package gốc `com.cateringbox` gồm:
    - `config` (`CorsConfig`)
    - `controller` (`HealthController`, `MenuItemController`, `MealOrderController`)
    - `dto` (`ApiErrorResponse`, `CreateOrderRequest`)
    - `exception` (`ApiException`, `GlobalExceptionHandler`)
    - `model` (`MenuItem`, `MealOrder`, `OrderStatus`)
    - `repository` (`MenuItemRepository`, `MealOrderRepository`)
    - `service` (`MealOrderService`)
- **Frontend**: React `18.3.1` + Vite `5.4.10` (`cateringbox-order/frontend/`, cổng `5173`, proxy `/api` → `http://localhost:8080` trong `vite.config.js`, chạy dev bằng `npm run dev`, kiểm tra build bằng `npm run build`).
  - Các tệp chính: `src/api/ordersApi.js`, `src/App.jsx`, `src/main.jsx`, `src/styles.css`.
- **Database**: `cateringbox-order/database/init.sql`, Hibernate dùng `spring.jpa.hibernate.ddl-auto=update`, đọc cấu hình từ `cateringbox-order/.env` thông qua `spring.config.import=optional:file:../.env[.properties]` trong `application.properties`.

## 2. Tệp được bảo vệ & Ràng buộc KHÔNG ĐƯỢC SỬA
- **TUYỆT ĐỐI KHÔNG** chỉnh sửa `cateringbox-order/database/init.sql`, `sample-agent.diff`, hoặc `cateringbox-order/.env`.
- **TUYỆT ĐỐI KHÔNG** thay đổi giá trị `CATERINGBOX_TODAY=2026-12-16` (`cateringbox.today`).
- **TUYỆT ĐỐI KHÔNG** viết cứng (hardcode) ID mẫu, ngày mẫu, đơn giá, số tiền, hoặc tổng `dailyLimit = 250`; mọi tính toán tổng giới hạn phải truy vấn động từ bảng `menu_items` để hệ thống chạy đúng trên bộ dữ liệu chấm khác có cùng cấu trúc bảng.
- **TUYỆT ĐỐI KHÔNG** commit `.env`, `backend/build/`, `backend/.gradle/`, `frontend/node_modules/`, hoặc `frontend/dist/`.

## 3. Quy ước đặt tên & Ngôn ngữ mã nguồn
- Toàn bộ tệp, lớp Java, phương thức, biến, đường dẫn API, DTO, component/hàm React, bảng và cột MySQL mới **BẮT BUỘC** đặt bằng tiếng Anh có nghĩa:
  - `PascalCase` cho tên lớp Java, enum và component React.
  - `camelCase` cho biến, hàm Java/JS và trường JSON.
  - `snake_case` cho tên bảng và tên cột SQL.

## 4. Chuẩn API & Mã lỗi HTTP
- Mọi phản hồi lỗi **BẮT BUỘC** trả JSON dạng `{ "error": "<thông báo rõ ràng>" }` thông qua `ApiException`, `ApiErrorResponse` và `GlobalExceptionHandler`.
- Quy ước mã trạng thái HTTP (kiểm chứng được):
  - `400 Bad Request`: thiếu/rỗng trường bắt buộc, JSON sai cú pháp, giá trị số thực gửi cho trường số nguyên (`spring.jackson.deserialization.accept-float-as-int=false`), ngày sai định dạng hoặc không tồn tại trên lịch (`YYYY-MM-DD`), giá trị sai miền (`quantity < 5`, `deliveryDate <= TODAY` khi tạo đơn, `newQuantity <= quantity`, `addedBoxes > 30`, `lateMinutes < 0`, `status` không hợp lệ).
  - `404 Not Found`: không tìm thấy `menuItemId` hoặc `orderId`.
  - `409 Conflict`: vi phạm trạng thái hoặc quy tắc nghiệp vụ (vượt số suất còn lại, sai trạng thái chuyển đổi, tăng suất quá 2 lần, vi phạm ngày giao / giờ chốt bếp, thao tác xác nhận hoặc tăng suất trên đơn `DELIVERED` hoặc `CANCELLED`).

## 5. Toàn vẹn dữ liệu & Tính toán tiền/ngày
- Tiền tệ là **số nguyên VND** (`int`/`long` hoặc `BigDecimal`). **TUYỆT ĐỐI KHÔNG** dùng `double` hoặc `float` để lưu, tính hoặc làm tròn tiền.
- Luôn lấy ngày hiện tại của hệ thống thông qua `MealOrderService.getToday()` (**CẤM** gọi `LocalDate.now()`).
- **KHÔNG** thay đổi trực tiếp thuộc tính của JPA entity đang được Hibernate quản lý (ví dụ không gọi `MenuItem.setDailyLimit(...)`) để lưu giá trị tính toán tạm.
- Mọi thao tác ghi nhiều bảng hoặc nhiều bước (ví dụ cập nhật `MealOrder` và thêm bản ghi `QuantityChangeLog`) **BẮT BUỘC** đặt trong `@Transactional`.

## 6. Bảo toàn tính năng cũ & Tiêu chí kiểm chứng sau mỗi bước
- Giữ nguyên các API và hành vi sẵn có: `GET /api/health`, `GET /api/menu-items`, `GET /api/orders` (sắp xếp tăng dần theo `id`), `POST /api/orders` (tối thiểu 5 suất, `deliveryDate > TODAY`) và luồng giao diện React hiện tại.
- Sau mỗi bước triển khai, **BẮT BUỘC** kiểm chứng đầy đủ:
  1. Backend biên dịch/kiểm thử và khởi động không lỗi (`.\gradlew.bat test` / `.\gradlew.bat compileJava` / `.\gradlew.bat bootRun`).
  2. Frontend build không lỗi (`npm run build` trong `cateringbox-order/frontend/`).
  3. Console trình duyệt không có lỗi đỏ và `git diff --stat` chỉ thay đổi trong phạm vi cho phép.
