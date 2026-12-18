# Đặc Tả Nghiệp Vụ — CateringBox Order (Đề 05)

## 1. Quy ước nền của hệ thống
- **Ngày hiện tại (`TODAY`)**: `2026-12-16`, luôn đọc qua `MealOrderService.getToday()` (từ cấu hình `cateringbox.today` / `CATERINGBOX_TODAY`).
- **Đơn giữ suất**: các đơn có trạng thái `PENDING`, `CONFIRMED`, `DELIVERED` đều giữ suất trong giới hạn ngày; đơn `CANCELLED` **không** giữ suất.
- **Số suất còn lại (`remainingBoxes`)**:
  - `remainingBoxes(menuItem, deliveryDate) = menuItem.dailyLimit - SUM(quantity của các đơn giữ suất cùng menuItemId và deliveryDate)`.
  - Tính bằng biến cục bộ; tuyệt đối không thay đổi trực tiếp `menuItem.dailyLimit`.
- **Giá và tiền tệ**:
  - `unitPrice` lưu lại đơn giá của món tại thời điểm tạo đơn.
  - `baseAmount = initialQuantity * unitPrice`.
  - Mọi số tiền là **số nguyên VND** (`int`/`long`), không dùng `double`/`float`.
  - Mọi phản hồi lỗi đều có dạng JSON `{ "error": "<thông báo rõ ràng>" }` với mã `400`, `404` hoặc `409`.

## 2. Thiết kế bổ sung CSDL MySQL
Bảng mới được JPA/Hibernate tự động tạo và quản lý (`spring.jpa.hibernate.ddl-auto=update`, không sửa `cateringbox-order/database/init.sql`):

### Bảng `quantity_change_logs`
| Cột SQL | Kiểu MySQL | Ràng buộc | Trường JSON / Java | Ý nghĩa |
|---|---|---|---|---|
| `id` | `BIGINT` | `AUTO_INCREMENT PRIMARY KEY` | `id` (`Long`) | Khóa chính tự tăng |
| `order_id` | `BIGINT` | `NOT NULL` | `orderId` (`Long`) | ID đơn hàng (`meal_orders.id`) |
| `old_quantity` | `INT` | `NOT NULL` | `oldQuantity` (`int`) | Số suất trước khi tăng |
| `new_quantity` | `INT` | `NOT NULL` | `newQuantity` (`int`) | Số suất sau khi tăng |
| `added_quantity` | `INT` | `NOT NULL` | `addedQuantity` (`int`) | Số suất tăng thêm (`newQuantity - oldQuantity`) |
| `fee` | `INT` | `NOT NULL` | `fee` (`int`) | Phí tăng suất của lần điều chỉnh (VND) |
| `changed_date` | `DATE` | `NOT NULL` | `changedDate` (`LocalDate`) | Ngày thực hiện tăng suất (lưu bằng `TODAY`) |

> **Lưu ý**: Truy vấn lịch sử theo đơn luôn dùng `orderId` và sắp xếp `ORDER BY id ASC`.

## 3. Đặc tả API chi tiết (Mục 4.1, 4.2, 4.3)

### 3.1. Mục 4.1 — Kiểm tra suất còn lại khi tạo đơn, Lọc theo ngày giao & Xác nhận đơn

#### A. `POST /api/orders` (bổ sung kiểm tra suất còn lại)
- **Request JSON**:
  ```json
  {
    "menuItemId": 4,
    "companyName": "Cong ty Sao Mai",
    "deliveryDate": "2026-12-19",
    "quantity": 5
  }
  ```
- **Kiểm tra hợp lệ & Mã lỗi**:
  - `400 Bad Request`: `companyName` thiếu/rỗng; `menuItemId` thiếu; `deliveryDate` sai định dạng/không tồn tại trên lịch (`YYYY-MM-DD`) hoặc `deliveryDate <= TODAY`; `quantity` thiếu, không phải số nguyên, hoặc `< 5`.
  - `404 Not Found`: không tìm thấy `menuItemId`.
  - `409 Conflict`: `quantity > remainingBoxes(menuItem, deliveryDate)`. (Nếu `quantity == remainingBoxes` vẫn cho phép tạo đơn).
- **Response `201 Created`**:
  ```json
  {
    "order": {
      "id": 23,
      "menuItem": { "id": 4, "name": "Com chay thap cam", "unitPrice": 40000, "dailyLimit": 30 },
      "companyName": "Cong ty Sao Mai",
      "deliveryDate": "2026-12-19",
      "quantity": 5,
      "unitPrice": 40000,
      "baseAmount": 200000,
      "status": "PENDING",
      "modifyCount": 0,
      "addedAmount": 0,
      "lateMinutes": 0,
      "serviceFee": 0,
      "vatAmount": 0,
      "totalAmount": 0,
      "deliveredDate": null
    }
  }
  ```

#### B. `GET /api/orders?status={STATUS}&date={YYYY-MM-DD}`
- **Query Params** (cả hai đều tùy chọn và **kết hợp được đồng thời**):
  - `status`: một trong `PENDING`, `CONFIRMED`, `DELIVERED`, `CANCELLED`.
  - `date`: ngày giao theo chuẩn `YYYY-MM-DD` (kiểm tra lịch chặt chẽ, ví dụ `2026-02-30` hay `2026-13-01` đều bị từ chối).
- **Mã lỗi**:
  - `400 Bad Request`: `status` không hợp lệ hoặc `date` sai định dạng / không tồn tại trên lịch.
- **Response `200 OK`**: Danh sách đơn khớp cả hai điều kiện (nếu truyền cả hai), luôn sắp xếp tăng dần theo `id`:
  ```json
  {
    "orders": [ ... ]
  }
  ```

#### C. `POST /api/orders/{id}/confirm`
- **Path Param**: `id` (ID đơn hàng). Request body không bắt buộc.
- **Kiểm tra hợp lệ & Mã lỗi**:
  - `404 Not Found`: không tìm thấy đơn `id`.
  - `409 Conflict`: `order.status != PENDING` (đã `CONFIRMED`, `DELIVERED`, hoặc `CANCELLED`), hoặc `order.deliveryDate < TODAY`.
  - Lưu ý: đơn có `order.deliveryDate == TODAY` (ví dụ `2026-12-16`) và trạng thái `PENDING` **vẫn xác nhận được**.
- **Hành vi & Response `200 OK`**: Cập nhật `status = CONFIRMED` và trả về:
  ```json
  {
    "order": { ... }
  }
  ```

---

### 3.2. Mục 4.2 — Tăng số suất có tính phí & Lưu lịch sử

#### A. `POST /api/orders/{id}/quantity`
- **Request JSON**:
  ```json
  {
    "newQuantity": 30
  }
  ```
- **Kiểm tra hợp lệ & Mã lỗi** (thứ tự đảm bảo đúng mã trạng thái):
  - `400 Bad Request`:
    - Body thiếu, JSON sai cú pháp, thiếu `newQuantity`, hoặc `newQuantity` không phải số nguyên (bật `spring.jackson.deserialization.accept-float-as-int=false`).
    - `newQuantity <= order.quantity` hiện tại.
    - `addedBoxes = newQuantity - order.quantity > 30`.
  - `404 Not Found`: không tìm thấy đơn `id`.
  - `409 Conflict`:
    - `order.status` không thuộc `{PENDING, CONFIRMED}` (tức `DELIVERED` hoặc `CANCELLED`).
    - `order.deliveryDate <= TODAY`.
    - `order.deliveryDate == TODAY + 1` (vi phạm giờ chốt bếp — xem Mục 4).
    - `order.modifyCount >= 2` (đã đạt tối đa 2 lần tăng suất).
    - `addedBoxes > remainingBoxes(order.menuItem, order.deliveryDate)` (nếu vượt suất còn lại, trả `409` và giữ nguyên hoàn toàn đơn hàng). Lưu ý: `addedBoxes == remainingBoxes` vẫn thành công.
- **Công thức tính phí tăng suất** (tính riêng cho từng lần bằng số nguyên `long`, không dùng `double`):
  - 10 suất thêm đầu tiên (`1..10`): `100% * order.unitPrice` mỗi suất.
  - Từ suất thêm thứ 11 trở đi (`11..30`): `90% * order.unitPrice` mỗi suất.
  - Công thức số nguyên:
    - `fullBoxes = Math.min(addedBoxes, 10)`
    - `discountBoxes = Math.max(addedBoxes - 10, 0)`
    - `fee = (long) fullBoxes * unitPrice + ((long) discountBoxes * unitPrice * 90L + 50L) / 100L`
- **Cập nhật dữ liệu trong `@Transactional`**:
  - `order.quantity = newQuantity`
  - `order.modifyCount = order.modifyCount + 1`
  - `order.addedAmount = order.addedAmount + (int) fee`
  - Lưu 1 bản ghi mới vào `quantity_change_logs` với `changedDate = TODAY`.
- **Response `200 OK`**:
  ```json
  {
    "order": { ... },
    "fee": 500000,
    "history": [
      {
        "id": 1,
        "orderId": 4,
        "oldQuantity": 25,
        "newQuantity": 30,
        "addedQuantity": 5,
        "fee": 200000,
        "changedDate": "2026-12-16"
      }
    ]
  }
  ```

#### B. `GET /api/orders/{id}/history`
- **Mã lỗi**:
  - `404 Not Found`: không tìm thấy đơn `id`.
- **Response `200 OK`**: trả về thông tin đơn và toàn bộ lịch sử tăng suất sắp xếp tăng dần theo `id`:
  ```json
  {
    "order": { ... },
    "history": [ ... ]
  }
  ```

---

### 3.3. Mục 4.3 — Giao đơn, Tính phí dịch vụ + VAT & Báo cáo theo ngày giao

#### A. `POST /api/orders/{id}/deliver`
- **Request JSON** (body tùy chọn; nếu không truyền body hoặc `lateMinutes` là `null` thì mặc định `lateMinutes = 0`):
  ```json
  {
    "lateMinutes": 15
  }
  ```
- **Kiểm tra hợp lệ & Mã lỗi**:
  - `400 Bad Request`: `lateMinutes < 0` hoặc không phải số nguyên.
  - `404 Not Found`: không tìm thấy đơn `id`.
  - `409 Conflict`: `order.status != CONFIRMED` hoặc `!order.deliveryDate.equals(TODAY)`.
- **Công thức tính tiền bằng số nguyên `long` chính xác (không dùng `double`)**:
  - `subtotal = (long) order.baseAmount + order.addedAmount`
  - `serviceFee`:
    - Nếu `lateMinutes >= 30`: `serviceFee = 0`.
    - Ngược lại (`lateMinutes <= 29`): `5%` của `subtotal`, **làm tròn lên** đến hàng nghìn, **tối đa `150.000` VND**:
      ```text
      rawUp = ((subtotal * 5L + 99_999L) / 100_000L) * 1_000L
      serviceFee = Math.min(150_000L, rawUp)
      ```
  - `vatAmount`: `8%` của `(subtotal + serviceFee)`, **làm tròn đến hàng nghìn gần nhất** (phần lẻ từ `500` trở lên làm tròn lên):
    ```text
    vatAmount = (((subtotal + serviceFee) * 8L + 50_000L) / 100_000L) * 1_000L
    ```
  - `totalAmount = subtotal + serviceFee + vatAmount`
- **Cập nhật dữ liệu & Response `200 OK`**:
  - Gán `lateMinutes`, `serviceFee`, `vatAmount`, `totalAmount`, `status = DELIVERED`, `deliveredDate = TODAY`.
  - Trả về:
    ```json
    {
      "order": { ... }
    }
    ```

#### B. `GET /api/reports/daily?date={YYYY-MM-DD}`
- **Query Param**: `date` (bắt buộc, chuẩn `YYYY-MM-DD`).
- **Mã lỗi**:
  - `400 Bad Request`: thiếu `date`, `date` rỗng, sai định dạng hoặc không tồn tại trên lịch.
- **Logic tổng hợp**:
  - Lọc các đơn có `status == DELIVERED` và `deliveryDate == date`.
  - `deliveredOrders`: số lượng đơn thỏa điều kiện.
  - `deliveredBoxes`: tổng `quantity` của các đơn thỏa điều kiện.
  - `totalDailyLimit`: tổng `dailyLimit` tính **động** từ tất cả các món trong bảng `menu_items` (không hardcode `250`).
  - `fillRatePercent`:
    - Nếu `totalDailyLimit == 0` thì `0`.
    - Ngược lại: `((long) deliveredBoxes * 200L + totalDailyLimit) / (2L * totalDailyLimit)` (tức `(deliveredBoxes * 100) / totalDailyLimit` làm tròn đến số nguyên gần nhất, `>= 0.5` làm tròn lên).
  - `revenue`: tổng `totalAmount` của các đơn thỏa điều kiện.
- **Response `200 OK`**:
  ```json
  {
    "date": "2026-12-15",
    "deliveredOrders": 4,
    "deliveredBoxes": 100,
    "totalDailyLimit": 250,
    "fillRatePercent": 40,
    "revenue": 5338000
  }
  ```

## 4. Quy tắc tự quyết (giờ chốt bếp — mục 4.3)
- **Câu hỏi**: Có cho phép tăng số suất đối với đơn có ngày giao là ngày mai (`deliveryDate == TODAY + 1`, tức đã qua giờ chốt bếp 15:00 của ngày `TODAY`) hay không?
- **Quyết định**: **KHÔNG cho phép** tăng số suất khi `deliveryDate == TODAY + 1`. Hệ thống từ chối yêu cầu và trả về HTTP `409 Conflict` kèm thông báo JSON `{ "error": "Kitchen cutoff has passed for tomorrow's delivery" }`.
- **Lý do nghiệp vụ**: Bếp phải chốt nguyên liệu và kế hoạch chế biến cho ngày giao `D` từ 15:00 ngày `D - 1`. Vì mô hình dữ liệu hiện tại chỉ lưu ngày giao (`LocalDate`) mà không lưu giờ-phút đặt lệnh, mọi yêu cầu tăng số suất cho đơn giao ngày mai (`TODAY + 1`) đều được coi là đã qua mốc chốt bếp nên bị chặn để tránh thiếu nguyên liệu và chậm tiến độ giao hàng diện rộng.
- **Ca kiểm cụ thể (dùng đơn `#3`)**:
  - Với `TODAY = 2026-12-16`, đơn `#3` (`Cong ty Sao Viet`, món `#3 Bun bo Hue`, `deliveryDate = 2026-12-17`, `quantity = 25`, `status = CONFIRMED`, `modifyCount = 0`, `addedAmount = 0`):
  - Gửi `POST /api/orders/3/quantity` với body `{ "newQuantity": 30 }` **phải trả về HTTP `409 Conflict`** với `{ "error": "Kitchen cutoff has passed for tomorrow's delivery" }`.
  - Dữ liệu đơn `#3` trong DB giữ nguyên hoàn toàn (`quantity = 25`, `modifyCount = 0`, `addedAmount = 0`) và không phát sinh bản ghi nào trong bảng `quantity_change_logs`.

## 5. Danh sách trường hợp biên (Edge Cases)
| Nhóm | Trường hợp biên | Kết quả mong đợi |
|---|---|---|
| **4.1 Tạo đơn** | `quantity == remainingBoxes` (VD món `#4` ngày `2026-12-19` còn đúng 5 suất) | `201 Created`, tạo đơn thành công |
| **4.1 Tạo đơn** | `quantity == remainingBoxes + 1` | `409 Conflict`, không tạo đơn |
| **4.1 Tạo đơn** | Có đơn `CANCELLED` cùng `menuItemId` và `deliveryDate` (VD đơn `#8`, `#19`) | Đơn `CANCELLED` không chiếm suất trong `remainingBoxes` |
| **4.1 Tạo đơn** | `deliveryDate == TODAY` (`2026-12-16`) hoặc `< TODAY`, hoặc `quantity < 5`, hoặc số thực `10.5` | `400 Bad Request` |
| **4.1 Lọc đơn** | Kết hợp đồng thời `date=2026-12-18` và `status=PENDING` | Trả về đúng `#5`, `#7` sắp xếp tăng dần theo `id` |
| **4.1 Lọc đơn** | `date=2026-13-01` hoặc `2026-02-30`, hoặc `status=UNKNOWN` | `400 Bad Request` |
| **4.1 Xác nhận** | `deliveryDate == TODAY` (`2026-12-16`) với đơn `PENDING` (VD đơn `#2`) | `200 OK`, chuyển sang `CONFIRMED` |
| **4.1 Xác nhận** | `deliveryDate < TODAY` hoặc đơn đang là `CONFIRMED`/`DELIVERED`/`CANCELLED` | `409 Conflict` |
| **4.1 Xác nhận** | `orderId` không tồn tại | `404 Not Found` |
| **4.2 Tăng suất** | `addedBoxes = 10` vs `addedBoxes = 11..30` vs `addedBoxes = 31` | 10 suất 100% / 10 suất 100% + phần dư 90% / `400 Bad Request` |
| **4.2 Tăng suất** | `addedBoxes == remainingBoxes` vs `addedBoxes == remainingBoxes + 1` | `200 OK` / `409 Conflict` (giữ nguyên đơn và không ghi log) |
| **4.2 Tăng suất** | Thiếu `newQuantity`, truyền số thực (`25.5`), chuỗi, hoặc `newQuantity <= quantity` | `400 Bad Request` |
| **4.2 Tăng suất** | Tăng lần thứ 3 (`modifyCount == 2`, VD đơn `#9`) | `409 Conflict` |
| **4.2 Tăng suất** | `deliveryDate <= TODAY` hoặc trạng thái `DELIVERED` / `CANCELLED` | `409 Conflict` |
| **4.2 Tăng suất** | `deliveryDate == TODAY + 1` (`2026-12-17`, VD đơn `#3`) | `409 Conflict` (giờ chốt bếp) |
| **4.2 Lịch sử** | Gọi `GET /api/orders/{id}/history` cho đơn chưa từng tăng suất vs đã tăng suất | `200 OK` với `history: []` / danh sách log tăng dần theo `id` (`404` nếu đơn không tồn tại) |
| **4.3 Giao đơn** | Body rỗng / không truyền `lateMinutes` / `lateMinutes = null` | Coi `lateMinutes = 0`, tính phí dịch vụ bình thường |
| **4.3 Giao đơn** | `lateMinutes = 29` vs `lateMinutes = 30` | `29` vẫn tính phí dịch vụ; `30` có `serviceFee = 0` |
| **4.3 Giao đơn** | `subtotal = 3.200.000` (`5% = 160.000`) | `serviceFee` chạm trần `150.000` |
| **4.3 Giao đơn** | `subtotal = 1.224.000` (`5% = 61.200`) | `serviceFee` làm tròn LÊN hàng nghìn thành `62.000` |
| **4.3 Giao đơn** | `8%` của `(subtotal + serviceFee)` có phần lẻ đúng `500` VND vs `499` VND | `>= 500` làm tròn lên hàng nghìn, `< 500` làm tròn xuống |
| **4.3 Giao đơn** | `lateMinutes < 0` hoặc số thực `10.5` | `400 Bad Request` |
| **4.3 Giao đơn** | Đơn chưa `CONFIRMED` (`PENDING`/`DELIVERED`/`CANCELLED`) hoặc `deliveryDate != TODAY` | `409 Conflict` |
| **4.3 Giao đơn** | Xác nhận hoặc tăng suất sau khi đơn đã `DELIVERED` | `409 Conflict` |
| **4.3 Báo cáo** | Ngày giao `90` suất / `totalDailyLimit = 240` (`37.5%`) | Làm tròn nửa lên thành `38%` |
| **4.3 Báo cáo** | `totalDailyLimit == 0` hoặc ngày không có đơn `DELIVERED` nào | `deliveredOrders=0, deliveredBoxes=0, fillRatePercent=0, revenue=0` |
| **4.3 Báo cáo** | Thiếu tham số `date` hoặc `date` sai định dạng / sai lịch | `400 Bad Request` |

## 6. Phạm vi không làm (Out of Scope)
- Không làm chức năng huỷ đơn, xoá đơn, sửa món (`menuItemId`), sửa đơn giá (`unitPrice`), sửa tên công ty hoặc ngày giao, và không cho giảm số suất (`newQuantity < quantity`).
- Không làm đăng nhập, xác thực, phân quyền người dùng hay phân trang dữ liệu.
- Không sửa `cateringbox-order/database/init.sql`, `sample-agent.diff`, `cateringbox-order/.env`, hoặc thay đổi `CATERINGBOX_TODAY`.
