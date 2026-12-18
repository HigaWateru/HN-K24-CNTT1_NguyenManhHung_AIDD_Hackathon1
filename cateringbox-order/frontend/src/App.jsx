import { useEffect, useState } from "react";
import {
  confirmOrder,
  createOrder,
  deliverOrder,
  fetchDailyReport,
  fetchHealth,
  fetchMenuItems,
  fetchOrderHistory,
  fetchOrders,
  increaseOrderQuantity,
} from "./api/ordersApi";

const INITIAL_FORM = {
  menuItemId: "1",
  companyName: "",
  deliveryDate: "2026-12-18",
  quantity: "10",
};

const STATUS_LABELS = {
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  DELIVERED: "Đã giao",
  CANCELLED: "Đã huỷ",
};

const money = (value) => `${Number(value || 0).toLocaleString("vi-VN")} VND`;

export default function App() {
  const [today, setToday] = useState("...");
  const [menuItems, setMenuItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [filters, setFilters] = useState({ status: "", date: "" });
  const [banner, setBanner] = useState(null);
  const [editingOrder, setEditingOrder] = useState(null);
  const [newQuantityInput, setNewQuantityInput] = useState("");
  const [historyData, setHistoryData] = useState(null);
  const [deliveringOrder, setDeliveringOrder] = useState(null);
  const [lateMinutesInput, setLateMinutesInput] = useState("0");
  const [reportDate, setReportDate] = useState("");
  const [dailyReport, setDailyReport] = useState(null);

  async function refreshList(nextFilters = filters) {
    try {
      const [healthData, ordersData] = await Promise.all([fetchHealth(), fetchOrders(nextFilters)]);
      setToday(healthData.today);
      setReportDate((prev) => prev || healthData.today);
      setOrders(ordersData.orders);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  useEffect(() => {
    refreshList();
    fetchMenuItems()
      .then((data) => setMenuItems(data.menuItems))
      .catch((err) => setBanner({ type: "err", text: err.message }));
  }, []);

  async function handleCreate(event) {
    event.preventDefault();
    try {
      const data = await createOrder({ ...form, menuItemId: Number(form.menuItemId), quantity: Number(form.quantity) });
      setBanner({ type: "ok", text: `Đã tạo đơn #${data.order.id}` });
      setForm(INITIAL_FORM);
      await refreshList();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  function changeFilter(field, value) {
    const next = { ...filters, [field]: value };
    setFilters(next);
    refreshList(next);
  }

  async function handleConfirm(orderId) {
    try {
      const data = await confirmOrder(orderId);
      setBanner({ type: "ok", text: `Đã xác nhận đơn #${data.order.id}` });
      await refreshList();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  function openIncreaseForm(order) {
    setEditingOrder(order);
    setNewQuantityInput(String(order.quantity + 1));
  }

  async function handleIncreaseQuantity(event) {
    event.preventDefault();
    if (!editingOrder) return;
    try {
      const payloadQuantity = newQuantityInput === "" ? null : Number(newQuantityInput);
      const data = await increaseOrderQuantity(editingOrder.id, payloadQuantity);
      setBanner({
        type: "ok",
        text: `Đã tăng suất đơn #${data.order.id} lên ${data.order.quantity} suất · Phí tăng suất: ${money(data.fee)}`,
      });
      setHistoryData({ order: data.order, history: data.history });
      setEditingOrder(null);
      setNewQuantityInput("");
      await refreshList();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  async function handleViewHistory(orderId) {
    try {
      const data = await fetchOrderHistory(orderId);
      setHistoryData(data);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  function openDeliverForm(order) {
    setDeliveringOrder(order);
    setLateMinutesInput("0");
  }

  async function handleDeliver(event) {
    event.preventDefault();
    if (!deliveringOrder) return;
    try {
      const payloadLateMinutes = lateMinutesInput === "" ? 0 : Number(lateMinutesInput);
      const data = await deliverOrder(deliveringOrder.id, payloadLateMinutes);
      const delivered = data.order;
      setBanner({
        type: "ok",
        text: `Đã giao đơn #${delivered.id} · Phí DV: ${money(delivered.serviceFee)} · VAT: ${money(delivered.vatAmount)} · Tổng thanh toán: ${money(delivered.totalAmount)}`,
      });
      setDeliveringOrder(null);
      setLateMinutesInput("0");
      await refreshList();
      if (dailyReport && dailyReport.date === delivered.deliveryDate) {
        const updatedReport = await fetchDailyReport(dailyReport.date);
        setDailyReport(updatedReport);
      }
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  async function handleLoadReport(event) {
    event.preventDefault();
    try {
      const data = await fetchDailyReport(reportDate);
      setDailyReport(data);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  return (
    <div>
      <h1>CateringBox</h1>
      <div className="meta">Đặt suất ăn cho công ty · Ngày hệ thống: {today}</div>

      {banner && <div className={`banner ${banner.type}`}>{banner.text}</div>}

      <div className="card">
        <h3>Tạo đơn suất ăn</h3>
        <form className="form-grid" onSubmit={handleCreate}>
          <select value={form.menuItemId} onChange={(e) => setForm({ ...form, menuItemId: e.target.value })}>
            {menuItems.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({money(item.unitPrice)}/suất, {item.dailyLimit} suất/ngày)
              </option>
            ))}
          </select>
          <input
            placeholder="Tên công ty"
            value={form.companyName}
            onChange={(e) => setForm({ ...form, companyName: e.target.value })}
          />
          <span />
          <label>
            Ngày giao <input type="date" value={form.deliveryDate} onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })} />
          </label>
          <label>
            Số suất <input type="number" min="5" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
          </label>
          <button type="submit">Tạo đơn</button>
        </form>
      </div>

      <div className="card">
        <div className="filter-row">
          <select value={filters.status} onChange={(e) => changeFilter("status", e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <label>
            Ngày giao{" "}
            <input
              type="date"
              value={filters.date}
              onChange={(e) => changeFilter("date", e.target.value)}
            />
          </label>
          <button
            type="button"
            className="secondary"
            onClick={() => changeFilter("date", "")}
            disabled={!filters.date}
          >
            Xoá lọc ngày
          </button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Món</th>
                <th>Công ty</th>
                <th>Ngày giao</th>
                <th>Số suất</th>
                <th>Tiền suất + tăng suất</th>
                <th>Phí DV</th>
                <th>VAT</th>
                <th>Tổng thanh toán</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>{order.id}</td>
                  <td>{order.menuItem?.name}</td>
                  <td>{order.companyName}</td>
                  <td>{order.deliveryDate}</td>
                  <td>{order.quantity}</td>
                  <td>{money(order.baseAmount + order.addedAmount)}</td>
                  <td>{order.status === "DELIVERED" ? money(order.serviceFee) : "—"}</td>
                  <td>{order.status === "DELIVERED" ? money(order.vatAmount) : "—"}</td>
                  <td>{order.status === "DELIVERED" ? money(order.totalAmount) : "—"}</td>
                  <td>{STATUS_LABELS[order.status] || order.status}</td>
                  <td>
                    <div className="action-group">
                      {order.status === "PENDING" && (
                        <button type="button" onClick={() => handleConfirm(order.id)}>
                          Xác nhận
                        </button>
                      )}
                      {(order.status === "PENDING" || order.status === "CONFIRMED") && (
                        <button type="button" onClick={() => openIncreaseForm(order)}>
                          Tăng suất
                        </button>
                      )}
                      {order.status === "CONFIRMED" && (
                        <button type="button" onClick={() => openDeliverForm(order)}>
                          Giao đơn
                        </button>
                      )}
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => handleViewHistory(order.id)}
                      >
                        Lịch sử
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {deliveringOrder && (
        <div className="card">
          <div className="card-header">
            <h3>
              Giao đơn #{deliveringOrder.id} ({deliveringOrder.companyName} · ngày giao{" "}
              {deliveringOrder.deliveryDate})
            </h3>
            <button type="button" className="secondary" onClick={() => setDeliveringOrder(null)}>
              Huỷ
            </button>
          </div>
          <form className="inline-form" onSubmit={handleDeliver}>
            <label>
              Số phút trễ (mặc định 0){" "}
              <input
                type="number"
                step="1"
                min="0"
                value={lateMinutesInput}
                onChange={(e) => setLateMinutesInput(e.target.value)}
              />
            </label>
            <button type="submit">Xác nhận giao đơn</button>
          </form>
        </div>
      )}

      {editingOrder && (
        <div className="card">
          <div className="card-header">
            <h3>
              Tăng số suất cho đơn #{editingOrder.id} ({editingOrder.companyName} · hiện tại{" "}
              {editingOrder.quantity} suất, đã tăng {editingOrder.modifyCount}/2 lần)
            </h3>
            <button type="button" className="secondary" onClick={() => setEditingOrder(null)}>
              Huỷ
            </button>
          </div>
          <form className="inline-form" onSubmit={handleIncreaseQuantity}>
            <label>
              Số suất mới{" "}
              <input
                type="number"
                step="1"
                min={editingOrder.quantity + 1}
                value={newQuantityInput}
                onChange={(e) => setNewQuantityInput(e.target.value)}
              />
            </label>
            <button type="submit">Lưu tăng suất</button>
          </form>
        </div>
      )}

      {historyData && (
        <div className="card">
          <div className="card-header">
            <h3>
              Lịch sử tăng suất — Đơn #{historyData.order.id} ({historyData.order.companyName})
            </h3>
            <button type="button" className="secondary" onClick={() => setHistoryData(null)}>
              Đóng
            </button>
          </div>
          <div className="meta">
            Số suất hiện tại: {historyData.order.quantity} · Số lần tăng:{" "}
            {historyData.order.modifyCount}/2 · Tổng phí tăng suất:{" "}
            {money(historyData.order.addedAmount)}
          </div>
          {historyData.history.length === 0 ? (
            <p>Đơn này chưa có lần tăng suất nào.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Lần</th>
                  <th>Ngày thay đổi</th>
                  <th>Số suất cũ</th>
                  <th>Số suất mới</th>
                  <th>Suất thêm</th>
                  <th>Phí tăng suất</th>
                </tr>
              </thead>
              <tbody>
                {historyData.history.map((log, index) => (
                  <tr key={log.id}>
                    <td>{index + 1}</td>
                    <td>{log.changedDate}</td>
                    <td>{log.oldQuantity}</td>
                    <td>{log.newQuantity}</td>
                    <td>{log.addedQuantity}</td>
                    <td>{money(log.fee)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div className="card">
        <h3>Báo cáo theo ngày giao</h3>
        <form className="inline-form" onSubmit={handleLoadReport}>
          <label>
            Ngày giao{" "}
            <input
              type="date"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
            />
          </label>
          <button type="submit">Xem báo cáo</button>
        </form>
        {dailyReport && (
          <div className="report-grid">
            <div className="report-stat">
              <span>Số đơn đã giao</span>
              <strong>{dailyReport.deliveredOrders}</strong>
            </div>
            <div className="report-stat">
              <span>Tổng số suất đã giao</span>
              <strong>
                {dailyReport.deliveredBoxes} / {dailyReport.totalDailyLimit}
              </strong>
            </div>
            <div className="report-stat">
              <span>Tỷ lệ lấp đầy</span>
              <strong>{dailyReport.fillRatePercent}%</strong>
            </div>
            <div className="report-stat">
              <span>Doanh thu</span>
              <strong>{money(dailyReport.revenue)}</strong>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
