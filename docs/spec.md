# Đặc Tả Nghiệp Vụ — CateringBox Order (Đề 05)

## 1. Quy ước nền của hệ thống
- Ngày hiện tại (`TODAY`): `2026-12-16` (đọc từ `CATERINGBOX_TODAY` thông qua `MealOrderService.getToday()`).
- Đơn giữ suất: các đơn ở trạng thái `PENDING`, `CONFIRMED`, `DELIVERED` giữ suất; đơn `CANCELLED` **không** giữ suất.
- `remainingBoxes(menuItem, deliveryDate) = menuItem.dailyLimit - TỔNG(quantity của các đơn giữ suất cùng menuItemId và deliveryDate)`. Không được âm.
- `unitPrice` lưu lại đơn giá của món tại thời điểm tạo đơn; `baseAmount = số suất ban đầu * unitPrice`.
- Tiền là số nguyên VND. Lỗi trả về `{ "error": "..." }` với mã `400`, `404`, hoặc `409`.

## 2. Thiết kế bổ sung CSDL MySQL
Bảng mới được JPA tự động tạo và quản lý (`ddl-auto=update`, không sửa `init.sql`):
- Bảng `quantity_change_logs`:
  - `id` (`BIGINT AUTO_INCREMENT PRIMARY KEY`)
  - `order_id` (`BIGINT NOT NULL`)
  - `old_quantity` (`INT NOT NULL`)
  - `new_quantity` (`INT NOT NULL`)
  - `added_quantity` (`INT NOT NULL`)
  - `fee` (`INT NOT NULL`)
  - `changed_date` (`DATE NOT NULL`) — lưu bằng `TODAY`

## 3. Đặc tả API

### 3.1. Mục 4.1 — Sửa lỗi tạo đơn, lọc theo ngày giao & xác nhận đơn
- `POST /api/orders` (API có sẵn, bổ sung kiểm tra suất còn lại):
  - Giữ nguyên kiểm tra sẵn có (`companyName` không rỗng, `menuItemId` tồn tại -> `404`, `deliveryDate` đúng `YYYY-MM-DD` và `> TODAY` -> `400`, `quantity >= 5` -> `400`).
  - Kiểm tra số suất còn lại: `quantity > remainingBoxes` -> trả `409`; `quantity == remainingBoxes` -> vẫn tạo đơn thành công (`201`).
- `GET /api/orders?status={STATUS}&date={YYYY-MM-DD}`:
  - Cả `status` và `date` đều tùy chọn và **dùng được cùng lúc**.
  - Ngày `date` sai định dạng hoặc sai lịch (VD `2026-13-01`) -> `400`; `status` không hợp lệ -> `400`.
  - Kết quả luôn sắp xếp tăng dần theo `id`.
- `POST /api/orders/{id}/confirm`:
  - Không tìm thấy đơn -> `404`.
  - Trạng thái khác `PENDING` -> `409`.
  - `deliveryDate < TODAY` -> `409` (đơn có `deliveryDate == TODAY` vẫn xác nhận được).
  - Đổi trạng thái thành `CONFIRMED` và trả về `200` với `{ "order": ... }`.

### 3.2. Mục 4.2 — Tăng số suất có tính phí & Lưu lịch sử
- `POST /api/orders/{id}/quantity` với body `{ "newQuantity": <số nguyên> }`:
  - Thiếu `newQuantity`, không phải số nguyên, `newQuantity <= quantity` hiện tại, hoặc `addedBoxes > 30` -> `400`.
  - Không tìm thấy đơn -> `404`.
  - Trạng thái khác `PENDING` và `CONFIRMED` -> `409`.
  - `deliveryDate <= TODAY` -> `409`.
  - `deliveryDate == TODAY + 1` -> áp dụng quy tắc tự quyết ở Mục 4 bên dưới.
  - `modifyCount >= 2` -> `409`.
  - `addedBoxes > remainingBoxes` -> `409` (giữ nguyên đơn); `addedBoxes == remainingBoxes` vẫn thành công.
  - Phí tăng suất (tính riêng mỗi lần theo `order.unitPrice`):
    - Suất thêm thứ 1 đến thứ 10: `100% * unitPrice` mỗi suất.
    - Từ suất thêm thứ 11 trở đi: `90% * unitPrice` mỗi suất.
  - Cập nhật `quantity = newQuantity`, `modifyCount += 1`, `addedAmount += fee`, lưu bản ghi `QuantityChangeLog`, trả về `200` gồm `{ "order": ..., "fee": ..., "history": [...] }`.
- `GET /api/orders/{id}/history`:
  - Không tìm thấy đơn -> `404`.
  - Trả về `200` gồm `{ "order": ..., "history": [...] }` sắp xếp tăng dần theo `id`.

### 3.3. Mục 4.3 — Giao đơn & Báo cáo theo ngày giao
- `POST /api/orders/{id}/deliver` với body tùy chọn `{ "lateMinutes": <số nguyên> }`:
  - `lateMinutes` không truyền hoặc `null` -> mặc định `0`; `< 0` hoặc không phải số nguyên -> `400`.
  - Không tìm thấy đơn -> `404`.
  - Trạng thái khác `CONFIRMED` hoặc `deliveryDate != TODAY` -> `409`.
  - Công thức tính tiền (dùng số nguyên `long` chính xác):
    - `tạm tính (subtotal) = baseAmount + addedAmount`
    - `serviceFee`: nếu `lateMinutes >= 30` thì `0`; ngược lại (`<= 29`) = `5% * tạm tính`, **làm tròn lên** đến hàng nghìn, **tối đa `150.000`**.
    - `vatAmount`: `8% * (tạm tính + serviceFee)`, làm tròn đến hàng nghìn gần nhất (phần lẻ từ `500` trở lên làm tròn lên).
    - `totalAmount = tạm tính + serviceFee + vatAmount`.
  - Cập nhật `lateMinutes`, `serviceFee`, `vatAmount`, `totalAmount`, `status = DELIVERED`, `deliveredDate = TODAY`, trả về `200` với `{ "order": ... }`.
- `GET /api/reports/daily?date={YYYY-MM-DD}`:
  - Thiếu hoặc sai `date` -> `400`.
  - Tổng hợp các đơn `DELIVERED` có `deliveryDate == date`:
    - `deliveredOrders`: số đơn đã giao.
    - `deliveredBoxes`: tổng số suất đã giao.
    - `totalDailyLimit`: tổng `dailyLimit` tính động từ tất cả các món trong bảng `menu_items`.
    - `fillRatePercent`: `(deliveredBoxes * 100) / totalDailyLimit`, làm tròn đến số nguyên (`0,5` làm tròn lên).
    - `revenue`: tổng `totalAmount` của các đơn đó.

## 4. Quy tắc tự quyết: Tăng suất cho đơn giao ngày mai / đã qua giờ chốt bếp (Mục 4.3)
- **Câu hỏi**: Có cho phép tăng số suất đối với đơn có ngày giao là ngày mai (`deliveryDate == TODAY + 1`, tức đã qua giờ chốt bếp 15:00 của ngày `TODAY`) hay không?
- **Quyết định**: **Không cho phép** tăng số suất khi `deliveryDate == TODAY + 1`. Hệ thống từ chối và trả về mã `409 Conflict` kèm thông báo `"Kitchen cutoff has passed for tomorrow's delivery"`.
- **Lý do**: Bếp chốt số lượng nguyên liệu và kế hoạch nấu cho ngày giao D vào lúc 15:00 ngày hôm trước (D - 1). Vì hệ thống chỉ lưu ngày (`LocalDate`) mà không lưu giờ, mọi đơn giao ngày mai (`TODAY + 1`) đều coi như đã qua giờ chốt bếp nên không thể bổ sung thêm suất để đảm bảo năng lực phục vụ.
- **Ca kiểm**: Với `TODAY = 2026-12-16`, đơn `#3` (trạng thái `CONFIRMED`, ngày giao `2026-12-17`, số suất hiện tại `25`) khi gọi `POST /api/orders/3/quantity` với `{"newQuantity": 30}` **phải trả về HTTP `409`**, đồng thời giữ nguyên `quantity = 25`, `modifyCount = 0`, `addedAmount = 0`.

## 5. Bảng trường hợp biên (Edge Cases)
| Nhóm chức năng | Trường hợp biên | Kết quả mong đợi |
|---|---|---|
| Tạo đơn | `quantity == remainingBoxes` (VD món 4 ngày `2026-12-19` còn đúng 5 suất) | `201 Created` |
| Tạo đơn | `quantity == remainingBoxes + 1`; có đơn `CANCELLED` cùng món/ngày | `409 Conflict`; đơn `CANCELLED` không chiếm suất |
| Lọc đơn | Kết hợp `date=2026-12-18` và `status=PENDING` | Chỉ trả về `#5`, `#7` theo `id` tăng dần |
| Lọc đơn | `date=2026-13-01` hoặc `2026-02-30` | `400 Bad Request` |
| Xác nhận đơn | `deliveryDate == TODAY` (`2026-12-16`, VD đơn `#2`) | `200 OK`, chuyển sang `CONFIRMED` |
| Xác nhận đơn | `deliveryDate < TODAY` hoặc trạng thái là `CONFIRMED`/`DELIVERED`/`CANCELLED` | `409 Conflict` |
| Tăng suất | `addedBoxes = 10` vs `11..30` vs `31` | 100% / 10 suất 100% + phần dư 90% / `400 Bad Request` |
| Tăng suất | `newQuantity` bị thiếu, là số thực (`25.5`), chuỗi, hoặc `<= hiện tại` | `400 Bad Request` |
| Tăng suất | Tăng lần thứ 3 (`modifyCount == 2`) hoặc `deliveryDate <= TODAY` | `409 Conflict` |
| Giao đơn | `lateMinutes = 29` vs `lateMinutes = 30` | Trễ 29 phút vẫn tính phí dịch vụ; trễ 30 phút = `0` |
| Giao đơn | `tạm tính = 3.200.000` (5% = `160.000`) | `serviceFee` chạm trần `150.000` |
| Giao đơn | `tạm tính = 1.224.000` (5% = `61.200`) | `serviceFee` làm tròn LÊN thành `62.000` |
| Giao đơn | Xác nhận hoặc tăng suất sau khi đơn đã `DELIVERED` | `409 Conflict` |
| Báo cáo ngày | Giao `90` suất / tổng `240` suất (`37,5%`) | Làm tròn lên thành `38%` |
| Báo cáo ngày | Ngày không có đơn `DELIVERED` nào | `deliveredOrders=0, deliveredBoxes=0, fillRatePercent=0, revenue=0` |

## 6. Phạm vi không làm (Out of Scope)
- Không làm chức năng huỷ đơn, xoá đơn, đổi món (`menuItemId`), sửa đơn giá (`unitPrice`) hoặc giảm số suất (`newQuantity < quantity`).
- Không làm đăng nhập, xác thực hay phân quyền người dùng.
- Không sửa `CATERINGBOX_TODAY`, `database/init.sql` hoặc `sample-agent.diff`.