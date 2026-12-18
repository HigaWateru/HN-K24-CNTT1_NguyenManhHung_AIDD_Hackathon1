# PHIẾU NỘP BÀI – HACKATHON 01

- **Mã đề:** 05
- **Họ và tên:** Nguyễn Mạnh Hùng
- **Lớp:** HN-K24-CNTT1
- **Link repository GitHub:** https://github.com/HigaWateru/HN-K24-CNTT1_NguyenManhHung_AIDD_Hackathon1.git
- **Hệ điều hành:** Windows
- **Phiên bản Java, Node.js:** Java 21.0.11 (OpenJDK Temurin LTS; Gradle toolchain Java 17), Node.js v24.17.0 (npm 11.13.0)

---

## 1. Tài liệu chuẩn bị trước khi giao việc cho agent (mục 4.5)

Ghi đường dẫn các tệp quy ước dự án, đặc tả và kế hoạch trong repository (giảng viên chấm trực tiếp trên các tệp này). Ghi rõ tệp và mục chứa quyết định của bạn về trường hợp tăng suất sau giờ chốt bếp (mục 4.3):

```text
- Quy ước dự án: AGENTS.md
- Đặc tả nghiệp vụ: docs/spec.md
- Kế hoạch thực hiện: docs/plan.md
- Quyết định trường hợp tăng suất sau giờ chốt bếp (mục 4.3): docs/spec.md — Mục 4 "Quy tắc tự quyết (giờ chốt bếp — mục 4.3)" (chọn KHÔNG cho phép tăng suất khi deliveryDate == TODAY + 1, trả về HTTP 409 Conflict kèm thông báo "Kitchen cutoff has passed for tomorrow's delivery", ca kiểm cụ thể dùng đơn #3 có ngày giao 2026-12-17).
```

---

## 2. Bằng chứng chạy thật – mục 4.1 (Sửa lỗi tạo đơn, lọc theo ngày giao, xác nhận đơn)

Ghi đầu vào và kết quả chạy thật: ca thành công và ca lỗi (VD: tạo đơn vượt số suất còn lại, tạo đơn bằng đúng số suất còn lại, lọc ngày `2026-12-18` kèm trạng thái, ngày sai, xác nhận đơn đã qua ngày giao, xác nhận đơn không tồn tại).

```shell
# 1. Lọc kết hợp ngày 2026-12-18 và trạng thái PENDING
curl.exe -sS -i "http://localhost:8080/api/orders?date=2026-12-18&status=PENDING"

# 2. Lọc ngày sai định dạng / không tồn tại trên lịch
curl.exe -sS -i "http://localhost:8080/api/orders?date=2026-13-01"
curl.exe -sS -i "http://localhost:8080/api/orders?date=2026-02-30"

# 3. Tạo đơn vượt số suất còn lại (món 4 ngày 2026-12-19 còn 5 suất, đặt 6)
'{"menuItemId":4,"companyName":"Cong ty Vuot Suat","deliveryDate":"2026-12-19","quantity":6}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders" -H "Content-Type: application/json" --data-binary "@-"

# 4. Tạo đơn bằng đúng số suất còn lại (món 4 ngày 2026-12-19, đặt 5)
'{"menuItemId":4,"companyName":"Cong ty Dung Suat","deliveryDate":"2026-12-19","quantity":5}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders" -H "Content-Type: application/json" --data-binary "@-"

# 5. Đơn CANCELLED (#8) không chiếm suất (món 2 ngày 2026-12-18 đặt đủ 50 suất)
'{"menuItemId":2,"companyName":"Cong ty Full 50","deliveryDate":"2026-12-18","quantity":50}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders" -H "Content-Type: application/json" --data-binary "@-"

# 6. Xác nhận đơn PENDING đúng ngày TODAY (#2, 2026-12-16)
curl.exe -sS -i -X POST "http://localhost:8080/api/orders/2/confirm"

# 7. Xác nhận đơn đã CONFIRMED (#1), đơn PENDING đã qua ngày giao (#101, 2026-12-15), đơn không tồn tại (#999)
curl.exe -sS -i -X POST "http://localhost:8080/api/orders/1/confirm"
curl.exe -sS -i -X POST "http://localhost:8080/api/orders/101/confirm"
curl.exe -sS -i -X POST "http://localhost:8080/api/orders/999/confirm"
```

```text
# 1. GET /api/orders?date=2026-12-18&status=PENDING -> HTTP 200
{"orders":[{"id":5,"menuItem":{"id":1,"name":"Com ga xoi mo","unitPrice":45000,"dailyLimit":60},"companyName":"Cong ty Tan Tien","deliveryDate":"2026-12-18","quantity":40,"unitPrice":45000,"baseAmount":1800000,"status":"PENDING","modifyCount":0,"addedAmount":0,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null},{"id":7,"menuItem":{"id":5,"name":"Mi Quang tom thit","unitPrice":48000,"dailyLimit":40},"companyName":"Cong ty Nam Son","deliveryDate":"2026-12-18","quantity":20,"unitPrice":48000,"baseAmount":960000,"status":"PENDING","modifyCount":0,"addedAmount":0,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null}]}

# 2. GET /api/orders?date=2026-13-01 -> HTTP 400
{"error":"date is not a valid calendar date"}
#    GET /api/orders?date=2026-02-30 -> HTTP 400
{"error":"date is not a valid calendar date"}

# 3. POST /api/orders (qty 6 > 5 còn lại) -> HTTP 409
{"error":"Not enough boxes left for this menu item on that day"}

# 4. POST /api/orders (qty 5 == 5 còn lại) -> HTTP 201
{"order":{"id":23,"menuItem":{"id":4,"name":"Com chay thap cam","unitPrice":40000,"dailyLimit":30},"companyName":"Cong ty Dung Suat","deliveryDate":"2026-12-19","quantity":5,"unitPrice":40000,"baseAmount":200000,"status":"PENDING","modifyCount":0,"addedAmount":0,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null}}

# 5. POST /api/orders (món 2 ngày 2026-12-18 đặt 50, #8 CANCELLED không giữ suất) -> HTTP 201
{"order":{"id":24,"menuItem":{"id":2,"name":"Com suon nuong","unitPrice":50000,"dailyLimit":50},"companyName":"Cong ty Full 50","deliveryDate":"2026-12-18","quantity":50,"unitPrice":50000,"baseAmount":2500000,"status":"PENDING","modifyCount":0,"addedAmount":0,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null}}

# 6. POST /api/orders/2/confirm (đúng ngày TODAY) -> HTTP 200
{"order":{"id":2,"menuItem":{"id":2,"name":"Com suon nuong","unitPrice":50000,"dailyLimit":50},"companyName":"Cong ty Minh Long","deliveryDate":"2026-12-16","quantity":20,"unitPrice":50000,"baseAmount":1000000,"status":"CONFIRMED","modifyCount":0,"addedAmount":0,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null}}

# 7a. POST /api/orders/1/confirm (đã CONFIRMED) -> HTTP 409
{"error":"Only PENDING orders can be confirmed"}

# 7b. POST /api/orders/101/confirm (PENDING đã qua ngày giao 2026-12-15 < TODAY) -> HTTP 409
{"error":"Cannot confirm an order whose delivery date has passed"}

# 7c. POST /api/orders/999/confirm (không tồn tại) -> HTTP 404
{"error":"Order not found"}
```

---

## 3. Bằng chứng chạy thật – mục 4.2 (Tăng suất và lịch sử)

Ghi các ca: thêm 1–10 suất, thêm từ 11 suất, thêm vượt số suất còn lại, tăng suất lần 3, số suất mới sai, đơn đã tới ngày giao, xem lịch sử.

```shell
# 1. Thêm 1–10 suất (#17: 30 -> 40, +10 suất, chạm đúng suất còn lại)
'{"newQuantity":40}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/17/quantity" -H "Content-Type: application/json" --data-binary "@-"

# 2. Thêm từ 11 suất (#21: 10 -> 22, +12 suất: 10*100% + 2*90%)
'{"newQuantity":22}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/21/quantity" -H "Content-Type: application/json" --data-binary "@-"

# 3. Thêm vượt số suất còn lại (#21 còn 8 suất, thử tăng thêm 9 lên 31)
'{"newQuantity":31}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/21/quantity" -H "Content-Type: application/json" --data-binary "@-"

# 4. Tăng suất lần thứ 3 (#9 đã có modifyCount = 2)
'{"newQuantity":20}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/9/quantity" -H "Content-Type: application/json" --data-binary "@-"

# 5. Số suất mới sai (<= hiện tại, thêm > 30 suất, số thực, thiếu trường)
'{"newQuantity":22}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/21/quantity" -H "Content-Type: application/json" --data-binary "@-"
'{"newQuantity":53}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/21/quantity" -H "Content-Type: application/json" --data-binary "@-"
'{"newQuantity":25.5}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/21/quantity" -H "Content-Type: application/json" --data-binary "@-"
'{}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/21/quantity" -H "Content-Type: application/json" --data-binary "@-"

# 6. Đơn đã tới ngày giao (#1, 2026-12-16 == TODAY)
'{"newQuantity":35}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/1/quantity" -H "Content-Type: application/json" --data-binary "@-"

# 7. Xem lịch sử tăng suất (#21 và #999 không tồn tại)
curl.exe -sS -i "http://localhost:8080/api/orders/21/history"
curl.exe -sS -i "http://localhost:8080/api/orders/999/history"
```

```text
# 1. POST /api/orders/17/quantity (+10 suất) -> HTTP 200
{"history":[{"id":1,"orderId":17,"oldQuantity":30,"newQuantity":40,"addedQuantity":10,"fee":480000,"changedDate":"2026-12-16"}],"fee":480000,"order":{"id":17,"menuItem":{"id":5,"name":"Mi Quang tom thit","unitPrice":48000,"dailyLimit":40},"companyName":"Cong ty Quang Trung","deliveryDate":"2026-12-22","quantity":40,"unitPrice":48000,"baseAmount":1440000,"status":"PENDING","modifyCount":1,"addedAmount":480000,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null}}

# 2. POST /api/orders/21/quantity (+12 suất: 10*40000 + 2*36000 = 472000) -> HTTP 200
{"history":[{"id":2,"orderId":21,"oldQuantity":10,"newQuantity":22,"addedQuantity":12,"fee":472000,"changedDate":"2026-12-16"}],"fee":472000,"order":{"id":21,"menuItem":{"id":4,"name":"Com chay thap cam","unitPrice":40000,"dailyLimit":30},"companyName":"Cong ty Hong Phat","deliveryDate":"2026-12-23","quantity":22,"unitPrice":40000,"baseAmount":400000,"status":"PENDING","modifyCount":1,"addedAmount":472000,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null}}

# 3. POST /api/orders/21/quantity (22 -> 31, vượt 8 suất còn lại) -> HTTP 409
{"error":"Not enough boxes left for this menu item on that day"}

# 4. POST /api/orders/9/quantity (tăng lần 3) -> HTTP 409
{"error":"Maximum quantity increase limit (2) reached"}

# 5a. POST /api/orders/21/quantity (newQuantity=22 <= hiện tại) -> HTTP 400
{"error":"newQuantity must be greater than current quantity"}

# 5b. POST /api/orders/21/quantity (newQuantity=53, thêm 31 > 30) -> HTTP 400
{"error":"Cannot add more than 30 boxes in one change"}

# 5c. POST /api/orders/21/quantity (newQuantity=25.5 số thực) -> HTTP 400
{"error":"Invalid JSON payload"}

# 5d. POST /api/orders/21/quantity ({} thiếu newQuantity) -> HTTP 400
{"error":"newQuantity is required"}

# 6. POST /api/orders/1/quantity (deliveryDate == TODAY) -> HTTP 409
{"error":"Cannot increase quantity on or after the delivery date"}

# 7a. GET /api/orders/21/history -> HTTP 200
{"order":{"id":21,"menuItem":{"id":4,"name":"Com chay thap cam","unitPrice":40000,"dailyLimit":30},"companyName":"Cong ty Hong Phat","deliveryDate":"2026-12-23","quantity":22,"unitPrice":40000,"baseAmount":400000,"status":"PENDING","modifyCount":1,"addedAmount":472000,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null},"history":[{"id":2,"orderId":21,"oldQuantity":10,"newQuantity":22,"addedQuantity":12,"fee":472000,"changedDate":"2026-12-16"}]}

# 7b. GET /api/orders/999/history -> HTTP 404
{"error":"Order not found"}
```

---

## 4. Bằng chứng chạy thật – mục 4.3 (Giao đơn và báo cáo)

Ghi các ca: giao đúng giờ, phí dịch vụ chạm trần, giao trễ từ 30 phút, số phút trễ sai, giao đơn chưa xác nhận hoặc chưa tới ngày giao, tăng suất sau giờ chốt bếp (theo quyết định của bạn), báo cáo một ngày, báo cáo sai tham số.

```shell
# 1. Tăng suất sau giờ chốt bếp theo quy tắc tự quyết (#3, deliveryDate = 2026-12-17 == TODAY + 1)
'{"newQuantity":30}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/3/quantity" -H "Content-Type: application/json" --data-binary "@-"
curl.exe -sS -i "http://localhost:8080/api/orders/3/history"

# 2. Giao đúng giờ không truyền body (#1, lateMinutes mặc định 0)
curl.exe -sS -i -X POST "http://localhost:8080/api/orders/1/deliver"

# 3. Giao trễ 29 phút (vẫn tính phí dịch vụ, #2)
'{"lateMinutes":29}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/2/deliver" -H "Content-Type: application/json" --data-binary "@-"

# 4. Giao trễ từ 30 phút (miễn phí dịch vụ, #20)
'{"lateMinutes":30}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/20/deliver" -H "Content-Type: application/json" --data-binary "@-"

# 5. Phí dịch vụ chạm trần 150.000 (#100 tạm với baseAmount=3.200.000, CONFIRMED, ngày 2026-12-16)
'{"lateMinutes":0}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/100/deliver" -H "Content-Type: application/json" --data-binary "@-"

# 6. Số phút trễ sai (âm, số thực)
'{"lateMinutes":-5}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/3/deliver" -H "Content-Type: application/json" --data-binary "@-"
'{"lateMinutes":10.5}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/3/deliver" -H "Content-Type: application/json" --data-binary "@-"

# 7. Giao đơn chưa tới ngày giao (#3), chưa xác nhận (#4), và thao tác trên đơn đã DELIVERED (#1)
'{"lateMinutes":0}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/3/deliver" -H "Content-Type: application/json" --data-binary "@-"
'{"lateMinutes":0}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/4/deliver" -H "Content-Type: application/json" --data-binary "@-"
curl.exe -sS -i -X POST "http://localhost:8080/api/orders/1/confirm"
'{"newQuantity":35}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/1/quantity" -H "Content-Type: application/json" --data-binary "@-"
'{"lateMinutes":0}' | curl.exe -sS -i -X POST "http://localhost:8080/api/orders/1/deliver" -H "Content-Type: application/json" --data-binary "@-"

# 8. Báo cáo theo ngày giao (2026-12-15, 2026-12-16, 2026-12-25) và báo cáo sai tham số
curl.exe -sS -i "http://localhost:8080/api/reports/daily?date=2026-12-15"
curl.exe -sS -i "http://localhost:8080/api/reports/daily?date=2026-12-16"
curl.exe -sS -i "http://localhost:8080/api/reports/daily?date=2026-12-25"
curl.exe -sS -i "http://localhost:8080/api/reports/daily"
curl.exe -sS -i "http://localhost:8080/api/reports/daily?date=2026-02-30"
```

```text
# 1a. POST /api/orders/3/quantity (giờ chốt bếp: deliveryDate == TODAY + 1) -> HTTP 409
{"error":"Kitchen cutoff has passed for tomorrow's delivery"}

# 1b. GET /api/orders/3/history (đơn #3 giữ nguyên quantity=25, history=[]) -> HTTP 200
{"order":{"id":3,"menuItem":{"id":3,"name":"Bun bo Hue","unitPrice":55000,"dailyLimit":40},"companyName":"Cong ty Sao Viet","deliveryDate":"2026-12-17","quantity":25,"unitPrice":55000,"baseAmount":1375000,"status":"CONFIRMED","modifyCount":0,"addedAmount":0,"lateMinutes":0,"serviceFee":0,"vatAmount":0,"totalAmount":0,"deliveredDate":null},"history":[]}

# 2. POST /api/orders/1/deliver (đúng giờ, mặc định lateMinutes=0) -> HTTP 200
{"order":{"id":1,"menuItem":{"id":1,"name":"Com ga xoi mo","unitPrice":45000,"dailyLimit":60},"companyName":"Cong ty An Phat","deliveryDate":"2026-12-16","quantity":30,"unitPrice":45000,"baseAmount":1350000,"status":"DELIVERED","modifyCount":0,"addedAmount":0,"lateMinutes":0,"serviceFee":68000,"vatAmount":113000,"totalAmount":1531000,"deliveredDate":"2026-12-16"}}

# 3. POST /api/orders/2/deliver (trễ 29 phút -> vẫn tính phí dịch vụ) -> HTTP 200
{"order":{"id":2,"menuItem":{"id":2,"name":"Com suon nuong","unitPrice":50000,"dailyLimit":50},"companyName":"Cong ty Minh Long","deliveryDate":"2026-12-16","quantity":20,"unitPrice":50000,"baseAmount":1000000,"status":"DELIVERED","modifyCount":0,"addedAmount":0,"lateMinutes":29,"serviceFee":50000,"vatAmount":84000,"totalAmount":1134000,"deliveredDate":"2026-12-16"}}

# 4. POST /api/orders/20/deliver (trễ 30 phút -> miễn phí dịch vụ) -> HTTP 200
{"order":{"id":20,"menuItem":{"id":3,"name":"Bun bo Hue","unitPrice":55000,"dailyLimit":40},"companyName":"Cong ty Duc Thanh","deliveryDate":"2026-12-16","quantity":20,"unitPrice":55000,"baseAmount":1100000,"status":"DELIVERED","modifyCount":0,"addedAmount":0,"lateMinutes":30,"serviceFee":0,"vatAmount":88000,"totalAmount":1188000,"deliveredDate":"2026-12-16"}}

# 5. POST /api/orders/100/deliver (baseAmount=3200000 -> 5%=160000 chạm trần 150000) -> HTTP 200
{"order":{"id":100,"menuItem":{"id":2,"name":"Com suon nuong","unitPrice":50000,"dailyLimit":50},"companyName":"Cong ty Cham Tran","deliveryDate":"2026-12-16","quantity":64,"unitPrice":50000,"baseAmount":3200000,"status":"DELIVERED","modifyCount":0,"addedAmount":0,"lateMinutes":0,"serviceFee":150000,"vatAmount":268000,"totalAmount":3618000,"deliveredDate":"2026-12-16"}}

# 6a. POST /api/orders/3/deliver (lateMinutes=-5) -> HTTP 400
{"error":"lateMinutes must be a non-negative integer"}

# 6b. POST /api/orders/3/deliver (lateMinutes=10.5) -> HTTP 400
{"error":"Invalid JSON payload"}

# 7a. POST /api/orders/3/deliver (chưa tới ngày giao) -> HTTP 409
{"error":"Order can only be delivered on its delivery date (today)"}

# 7b. POST /api/orders/4/deliver (chưa xác nhận) -> HTTP 409
{"error":"Only CONFIRMED orders can be delivered"}

# 7c. POST /api/orders/1/confirm (sau khi đã DELIVERED) -> HTTP 409
{"error":"Only PENDING orders can be confirmed"}

# 7d. POST /api/orders/1/quantity (sau khi đã DELIVERED) -> HTTP 409
{"error":"Only PENDING or CONFIRMED orders can increase quantity"}

# 7e. POST /api/orders/1/deliver (giao lại đơn đã DELIVERED) -> HTTP 409
{"error":"Only CONFIRMED orders can be delivered"}

# 8a. GET /api/reports/daily?date=2026-12-15 -> HTTP 200
{"date":"2026-12-15","deliveredOrders":4,"deliveredBoxes":100,"totalDailyLimit":250,"fillRatePercent":40,"revenue":5338000}

# 8b. GET /api/reports/daily?date=2026-12-16 -> HTTP 200
{"date":"2026-12-16","deliveredOrders":3,"deliveredBoxes":70,"totalDailyLimit":250,"fillRatePercent":28,"revenue":3853000}

# 8c. GET /api/reports/daily?date=2026-12-25 -> HTTP 200
{"date":"2026-12-25","deliveredOrders":0,"deliveredBoxes":0,"totalDailyLimit":250,"fillRatePercent":0,"revenue":0}

# 8d. GET /api/reports/daily (thiếu date) -> HTTP 400
{"error":"date must be a valid YYYY-MM-DD date"}

# 8e. GET /api/reports/daily?date=2026-02-30 (sai lịch) -> HTTP 400
{"error":"date is not a valid calendar date"}
```

---

## 5. Phản biện mã agent – mục 4.4 (`sample-agent.diff`)

| STT | Đoạn mã lỗi | Hậu quả khi chạy thật (ví dụ bằng dữ liệu mẫu) | Cách sửa đúng |
| --- | --- | --- | --- |
| 1 | `MealOrderService.listOrders(...)` (sample-agent.diff, dòng 234–244): đặt khối lọc `if (status != null)` bên trong nhánh `else` của `if (date != null)`. | Khi truyền đồng thời cả `date` và `status`, bộ lọc `status` bị bỏ qua hoàn toàn. Ví dụ: gọi `GET /api/orders?date=2026-12-18&status=PENDING` lẽ ra chỉ trả về 2 đơn `PENDING` là `#5` và `#7`, nhưng lại trả cả 4 đơn của ngày `2026-12-18` gồm cả `#6` (`CONFIRMED`) và `#8` (`CANCELLED`). | Đưa khối `if (status != null)` ra ngoài khối `if/else` của `date` (chạy sau khi lấy danh sách theo `date` hoặc tất cả đơn) để áp dụng đồng thời cả 2 điều kiện và giữ nguyên thứ tự `id` tăng dần. |
| 2 | `MealOrderService.remainingBoxes(...)` (sample-agent.diff, dòng 264): gọi `menuItem.setDailyLimit(menuItem.getDailyLimit() - usedBoxes)` trực tiếp trên entity `MenuItem` đang được Hibernate quản lý. | Trong `@Transactional changeQuantity(...)` (dòng 298), Hibernate dirty-checking sẽ tự động `UPDATE menu_items SET daily_limit = ...` xuống MySQL, làm hỏng vĩnh viễn giới hạn ngày của món. Ví dụ: tăng suất cho đơn `#17` (món `#5 Mi Quang tom thit`, `dailyLimit=40`, ngày `2026-12-22`, `usedBoxes=30`) từ `30` lên `35` sẽ ghi đè `daily_limit` của món `#5` trong DB từ `40` xuống còn `10`, làm sai giới hạn đặt món `#5` ở mọi ngày khác và làm sai `totalDailyLimit` (tụt từ `250` xuống `220`) ở báo cáo ngày; ngoài ra JSON trả về của `createOrder` cũng hiển thị sai `menuItem.dailyLimit`. | Không bao giờ gọi `menuItem.setDailyLimit(...)`; tính và trả về bằng biến cục bộ: `return Math.max(0, menuItem.getDailyLimit() - usedBoxes);`. |
| 3 | `MealOrderService.changeQuantity(...)` (sample-agent.diff, dòng 316): kiểm tra ngày giao bằng `if (order.getDeliveryDate().isBefore(today))` (`< TODAY`) thay vì `<= TODAY`. | Cho phép tăng số suất ngay trong đúng ngày giao hàng (`deliveryDate == TODAY`). Ví dụ: với `TODAY = 2026-12-16`, gọi `POST /api/orders/1/quantity` với `{"newQuantity": 35}` cho đơn `#1` (`Cong ty An Phat`, `deliveryDate = 2026-12-16`, `CONFIRMED`, `quantity = 30`) hoặc đơn `#2` (`2026-12-16`, `PENDING`), điều kiện `2026-12-16.isBefore(2026-12-16)` là `false` nên hệ thống trả `200 OK` và tăng suất thành công thay vì từ chối `409 Conflict`. | Đổi thành `if (!order.getDeliveryDate().isAfter(today))` để từ chối `409 Conflict` cho mọi đơn có `deliveryDate <= TODAY` (và bổ sung chặn `deliveryDate.equals(today.plusDays(1))` trả `409 Conflict` theo quy tắc giờ chốt bếp ở Mục 4 của spec.md). |

---

## 6. Git, phạm vi sửa và build (mục 4.5)

Dán kết quả `git log --oneline`, `git diff --stat <commit đầu> HEAD`, `git status` và `npm run build` (trong `frontend/`). Ghi 1–2 câu nhận xét: có tệp nào bị sửa ngoài phạm vi không.

```text
=== git log --oneline ===
adad830 feat: implement meal order validation, confirm, quantity history, delivery and daily report
bf1048e docs: finalize AGENTS.md, spec.md and plan.md
7069f20 Add agents.md and plan, spec
391654d chore: initial stater-kit baseline

=== git diff --stat 391654d HEAD ===
 AGENTS.md                                          |  47 +++
 .../controller/MealOrderController.java            |  34 ++-
 .../cateringbox/controller/ReportController.java   |  23 ++
 .../com/cateringbox/dto/ChangeQuantityRequest.java |   8 +
 .../com/cateringbox/dto/DailyReportResponse.java   |  32 ++
 .../com/cateringbox/dto/DeliverOrderRequest.java   |   8 +
 .../exception/GlobalExceptionHandler.java          |   6 +
 .../com/cateringbox/model/QuantityChangeLog.java   |  51 ++++
 .../repository/MealOrderRepository.java            |   9 +
 .../repository/QuantityChangeLogRepository.java    |   9 +
 .../com/cateringbox/service/MealOrderService.java  | 215 ++++++++++++-
 .../src/main/resources/application.properties      |   1 +
 .../service/MealOrderCalculationTest.java          |  42 +++
 cateringbox-order/frontend/src/App.jsx             | 335 +++++++++++++++++++--
 cateringbox-order/frontend/src/api/ordersApi.js    |  42 ++-
 cateringbox-order/frontend/src/styles.css          |  52 +++-
 docs/plan.md                                       | 122 ++++++++
 docs/spec.md                                       | 269 +++++++++++++++++
 18 files changed, 1278 insertions(+), 27 deletions(-)

=== git status ===
On branch main
Changes not staged for commit:
  (use "git add <file>..." to update what will be committed)
  (use "git restore <file>..." to discard changes in working directory)
	modified:   submission.md

no changes added to commit (use "git add" and/or "git commit -a")

=== npm run build (frontend/) ===
> cateringbox-frontend@1.0.0 build
> vite build

vite v5.4.21 building for production...
transforming...
✓ 32 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.42 kB │ gzip:  0.29 kB
dist/assets/index-D_kM6t5p.css    1.66 kB │ gzip:  0.69 kB
dist/assets/index-BsUA0wEQ.js   152.45 kB │ gzip: 48.67 kB
✓ built in 482ms

Nhận xét phạm vi sửa:
- Không có tệp nào bị sửa ngoài phạm vi cho phép (`cateringbox-order/database/init.sql`, `sample-agent.diff` và `cateringbox-order/.env` đều nguyên vẹn).
- Các thư mục/tệp nhạy cảm và sản phẩm build (`.env`, `backend/build/`, `backend/.gradle/`, `frontend/node_modules/`, `frontend/dist/`) hoàn toàn không bị đưa vào Git.
```
