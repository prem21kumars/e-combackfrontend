import React, { useState, useEffect, useMemo } from 'react';
import {
  ShoppingBag,
  Search,
  Eye,
  Truck,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Link2,
  Send,
  Download,
  RotateCcw,
  X,
  Calendar
} from 'lucide-react';
import { orderService } from '../../services/orderService';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { DATE_PRESETS, matchesDatePreset, exportToCsv } from '../../utils/reportExport';

const CARRIERS = ['Delhivery', 'BlueDart', 'DTDC', 'India Post', 'Ekart', 'Ecom Express', 'FedEx', 'DHL', 'Other'];

const normalizeUrl = (url) => {
  if (!url || !url.trim()) return '';
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

export const AdminOrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [datePreset, setDatePreset] = useState('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);

  // Delivery tracking editor state inside modal
  const [trackingForm, setTrackingForm] = useState({
    carrier: 'Delhivery',
    customCarrier: '',
    trackingNumber: '',
    trackingUrl: '',
    status: 'SHIPPED',
    notes: '',
  });
  const [savingTracking, setSavingTracking] = useState(false);
  const [trackingFeedback, setTrackingFeedback] = useState(null);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const data = await orderService.getAdminOrders({ size: 200 });
      setOrders(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const syncTrackingFormFromOrder = (ord) => {
    const rawCarrier = ord?.carrier || 'Delhivery';
    const isKnown = CARRIERS.includes(rawCarrier);
    const upperStatus = (ord?.orderStatus || 'ORDERED').toUpperCase();
    const defaultNextStatus =
      upperStatus === 'DELIVERED'
        ? 'DELIVERED'
        : upperStatus === 'CANCELLED'
        ? 'CANCELLED'
        : 'SHIPPED';

    setTrackingForm({
      carrier: isKnown ? rawCarrier : 'Other',
      customCarrier: isKnown ? '' : rawCarrier,
      trackingNumber: ord?.trackingNumber || '',
      trackingUrl: ord?.trackingUrl || '',
      status: defaultNextStatus,
      notes: '',
    });
    setTrackingFeedback(null);
  };

  const handleStatusChange = async (orderId, newStatus) => {
    try {
      await orderService.updateAdminOrderStatus(orderId, newStatus, `Status updated by Admin to ${newStatus}`);
      await loadOrders();
      if (selectedOrder && (selectedOrder.id === orderId || selectedOrder.orderNumber === orderId)) {
        setSelectedOrder((prev) => ({ ...prev, orderStatus: newStatus }));
      }
    } catch (err) {
      alert('Failed to update status');
    }
  };

  const handleViewOrder = async (ord) => {
    setSelectedOrder(ord);
    syncTrackingFormFromOrder(ord);
    try {
      const fullDetail = await orderService.getOrderById(ord.orderNumber || ord.id);
      if (fullDetail && fullDetail.items && fullDetail.items.length > 0) {
        setSelectedOrder(fullDetail);
        syncTrackingFormFromOrder(fullDetail);
      }
    } catch (err) {
      console.warn('Could not fetch full order details:', err);
    }
  };

  const handleSaveTracking = async (e) => {
    e.preventDefault();
    if (!selectedOrder) return;

    const finalCarrier =
      trackingForm.carrier === 'Other'
        ? trackingForm.customCarrier.trim() || 'Courier'
        : trackingForm.carrier;

    if (!trackingForm.trackingNumber.trim() && !trackingForm.trackingUrl.trim()) {
      setTrackingFeedback({ type: 'error', text: 'Please enter a Tracking ID or Tracking URL.' });
      return;
    }

    setSavingTracking(true);
    setTrackingFeedback(null);
    try {
      const updated = await orderService.updateAdminOrderTracking(
        selectedOrder.orderNumber || selectedOrder.id,
        {
          carrier: finalCarrier,
          trackingNumber: trackingForm.trackingNumber.trim(),
          trackingUrl: trackingForm.trackingUrl.trim(),
          status: trackingForm.status,
          notes: trackingForm.notes.trim(),
        }
      );

      if (updated) {
        setSelectedOrder((prev) => ({
          ...prev,
          ...updated,
          items: updated.items && updated.items.length > 0 ? updated.items : prev.items,
        }));
      }
      await loadOrders();
      setTrackingFeedback({
        type: 'success',
        text: 'Delivery tracking saved! Customer can now view the Tracking ID and URL in their Orders page.',
      });
    } catch (err) {
      setTrackingFeedback({
        type: 'error',
        text: err.message || 'Failed to save delivery tracking details.',
      });
    } finally {
      setSavingTracking(false);
    }
  };

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return orders.filter((o) => {
      if (!matchesDatePreset(o.createdAt || o.date, datePreset, customFrom, customTo)) return false;
      if (statusFilter !== 'all' && o.orderStatus !== statusFilter) return false;
      if (paymentFilter !== 'all') {
        const isCod =
          (o.paymentMethod || '').toLowerCase().includes('cash') ||
          (o.paymentMethod || '').toLowerCase().includes('cod');
        if (paymentFilter === 'COD' && !isCod) return false;
        if (paymentFilter === 'Razorpay' && isCod) return false;
      }
      if (term) {
        const hay = [
          o.id,
          o.customer?.name,
          o.customer?.email,
          o.customer?.phone,
          o.trackingNumber,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [orders, searchTerm, statusFilter, paymentFilter, datePreset, customFrom, customTo]);

  const hasFilters =
    searchTerm.trim() !== '' ||
    statusFilter !== 'all' ||
    paymentFilter !== 'all' ||
    datePreset !== 'all';

  const resetOrderFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setPaymentFilter('all');
    setDatePreset('all');
    setCustomFrom('');
    setCustomTo('');
  };

  const handleExportOrdersCsv = () => {
    const headers = ['Order ID', 'Date', 'Customer Name', 'Email', 'Phone', 'Total', 'Payment Method', 'Order Status', 'Tracking ID'];
    const rows = filtered.map((o) => [
      o.id,
      formatDate(o.createdAt || o.date),
      o.customer?.name || '',
      o.customer?.email || '',
      o.customer?.phone || '',
      o.total ?? 0,
      o.paymentMethod || '',
      o.orderStatus || '',
      o.trackingNumber || '',
    ]);
    exportToCsv(`ootoys-orders-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  return (
    <div className="d-flex flex-column gap-4 pb-4">
      {/* Top Header */}
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 bg-white p-4 rounded-4 border shadow-sm">
        <div>
          <h1 className="h4 fw-bolder mb-1">Customer Orders Management</h1>
          <p className="text-muted small mb-0">
            Review pending orders, filter by Today or custom dates, update fulfillment stages, and export order logs.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportOrdersCsv}
          className="btn btn-outline-primary btn-sm rounded-pill px-3 py-2 fw-semibold d-inline-flex align-items-center gap-2"
        >
          <Download size={15} />
          <span>Export CSV ({filtered.length})</span>
        </button>
      </div>

      {/* Date Presets, Search, Status & Payment Filters */}
      <div className="bg-white p-3 rounded-4 border shadow-sm d-flex flex-column gap-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <Calendar size={15} className="text-primary" />
            <div className="admin-segment flex-wrap" role="group" aria-label="Order date filter">
              {DATE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setDatePreset(preset.id)}
                  className={`admin-segment-btn ${datePreset === preset.id ? 'active' : ''}`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={resetOrderFilters}
              className="btn btn-light btn-sm border rounded-pill px-3 fw-semibold text-danger d-inline-flex align-items-center gap-1"
            >
              <RotateCcw size={13} />
              <span>Reset All</span>
            </button>
          )}
        </div>

        <div className="d-flex flex-column flex-lg-row gap-2 justify-content-between align-items-lg-center">
          <div className="admin-search-box flex-grow-1" style={{ maxWidth: '380px' }}>
            <Search size={16} className="admin-search-icon" />
            <input
              type="text"
              className="form-control admin-search-input"
              placeholder="Search Order ID, customer, phone, or tracking ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="btn btn-link p-0 position-absolute end-0 me-3 text-muted"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            {datePreset === 'custom' && (
              <>
                <input
                  type="date"
                  className="form-control form-control-sm rounded-pill"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  style={{ width: '145px' }}
                  aria-label="From date"
                />
                <input
                  type="date"
                  className="form-control form-control-sm rounded-pill"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  style={{ width: '145px' }}
                  aria-label="To date"
                />
              </>
            )}

            <select
              className="form-select form-select-sm rounded-pill"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              style={{ width: '155px' }}
              aria-label="Filter payment method"
            >
              <option value="all">All Payments</option>
              <option value="Razorpay">Razorpay / UPI</option>
              <option value="COD">Cash on Delivery</option>
            </select>

            <select
              className="form-select form-select-sm rounded-pill"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ width: '165px' }}
              aria-label="Filter order status"
            >
              <option value="all">All Statuses</option>
              <option value="Ordered">Ordered</option>
              <option value="Processing">Processing</option>
              <option value="Shipped">Shipped</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-4 border shadow-sm p-4">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Loading orders...</span>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <ShoppingBag size={40} className="mb-2" />
            <h6>No orders found</h6>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light small text-muted text-uppercase">
                <tr>
                  <th>Order ID</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Order Status</th>
                  <th>Delivery Tracking</th>
                  <th className="text-end">Details</th>
                </tr>
              </thead>
              <tbody className="small">
                {filtered.map((ord) => {
                  const hasTracking = Boolean(ord.trackingNumber || ord.trackingUrl);
                  return (
                    <tr key={ord.id}>
                      <td className="fw-bold text-primary">{ord.id}</td>
                      <td className="text-muted">{formatDate(ord.date)}</td>
                      <td>
                        <div className="fw-bold text-dark">{ord.customer?.name}</div>
                        <div className="text-muted" style={{ fontSize: '0.75rem' }}>{ord.customer?.email}</div>
                      </td>
                      <td className="fw-bolder">{formatCurrency(ord.total)}</td>
                      <td>
                        <span
                          className={`badge ${
                            (ord.paymentMethod || '').toLowerCase().includes('cash') ||
                            (ord.paymentMethod || '').toLowerCase().includes('cod')
                              ? 'bg-success-subtle text-success border border-success'
                              : 'bg-primary-subtle text-primary border border-primary'
                          } rounded-pill px-2 py-1`}
                        >
                          {(ord.paymentMethod || '').toLowerCase().includes('cash') ||
                          (ord.paymentMethod || '').toLowerCase().includes('cod')
                            ? 'COD'
                            : 'Razorpay'}
                        </span>
                      </td>
                      <td>
                        {ord.orderStatus === 'Cancelled' ? (
                          <span className="badge bg-danger-subtle text-danger border border-danger rounded-pill px-3 py-2 fw-bold d-inline-flex align-items-center gap-1">
                            <span className="rounded-circle bg-danger" style={{ width: '6px', height: '6px' }}></span>
                            Cancelled
                          </span>
                        ) : (
                          <select
                            className={`form-select form-select-sm rounded-pill fw-bold ${
                              ord.orderStatus === 'Delivered'
                                ? 'border-success text-success'
                                : ord.orderStatus === 'Shipped'
                                ? 'border-info text-info'
                                : ord.orderStatus === 'Processing'
                                ? 'border-warning text-warning'
                                : 'border-primary text-primary'
                            }`}
                            value={ord.orderStatus}
                            onChange={(e) => handleStatusChange(ord.id || ord.orderNumber, e.target.value)}
                            style={{ width: '140px' }}
                          >
                            <option value="Ordered">Ordered</option>
                            <option value="Processing">Processing</option>
                            <option value="Shipped">Shipped</option>
                            <option value="Delivered">Delivered</option>
                            <option value="Cancelled">Cancelled</option>
                          </select>
                        )}
                      </td>
                      <td>
                        {ord.orderStatus === 'Cancelled' ? (
                          <span className="text-muted">N/A</span>
                        ) : hasTracking ? (
                          <div className="d-flex flex-column gap-1">
                            <button
                              type="button"
                              onClick={() => handleViewOrder(ord)}
                              className="btn btn-sm btn-outline-success rounded-pill px-2 py-1 d-inline-flex align-items-center gap-1 text-start"
                              style={{ fontSize: '0.75rem' }}
                              title="Edit Delivery Tracking"
                            >
                              <Truck size={12} />
                              <span className="text-truncate" style={{ maxWidth: '125px' }}>
                                {ord.trackingNumber || ord.carrier || 'Tracking Set'}
                              </span>
                            </button>
                            {ord.trackingUrl && (
                              <a
                                href={normalizeUrl(ord.trackingUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="small text-primary text-decoration-none d-inline-flex align-items-center gap-1 ps-1"
                                style={{ fontSize: '0.72rem' }}
                              >
                                <span>Open Link</span>
                                <ExternalLink size={11} />
                              </a>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleViewOrder(ord)}
                            className="btn btn-sm btn-outline-primary rounded-pill px-2 py-1 d-inline-flex align-items-center gap-1"
                            style={{ fontSize: '0.75rem' }}
                          >
                            <Truck size={12} />
                            <span>+ Add Tracking</span>
                          </button>
                        )}
                      </td>
                      <td className="text-end">
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm rounded-circle p-2"
                          onClick={() => handleViewOrder(ord)}
                          title="View Order & Delivery Tracking"
                        >
                          <Eye size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Detail & Delivery Tracking Modal */}
      {selectedOrder && (
        <>
          <div className="mobile-nav-overlay" onClick={() => setSelectedOrder(null)}></div>
          <div
            className="position-fixed top-50 start-50 translate-middle bg-white rounded-5 p-4 shadow-lg border"
            style={{ width: '94%', maxWidth: '660px', maxHeight: '92vh', overflowY: 'auto', zIndex: 1100 }}
          >
            <div className="d-flex align-items-center justify-content-between pb-3 border-bottom mb-3">
              <div>
                <h5 className="fw-bold mb-0">Order: {selectedOrder.id}</h5>
                <small className="text-muted">{formatDate(selectedOrder.date)}</small>
              </div>
              <span
                className={`badge ${
                  selectedOrder.orderStatus === 'Cancelled' ? 'bg-danger text-white' : 'bg-primary text-white'
                } rounded-pill px-3 py-2 fw-bold`}
              >
                {selectedOrder.orderStatus}
              </span>
            </div>

            {selectedOrder.orderStatus === 'Cancelled' && (
              <div className="alert alert-danger py-2 px-3 rounded-4 small mb-3 d-flex align-items-center gap-2">
                <AlertCircle size={16} className="flex-shrink-0" />
                <span>This order has been cancelled and cannot be modified.</span>
              </div>
            )}

            {/* Customer Details */}
            <div className="p-3 rounded-4 bg-light mb-3 small">
              <div className="fw-bold text-dark mb-1">Customer Delivery Information:</div>
              <div><strong>Name:</strong> {selectedOrder.customer?.name || 'Customer'}</div>
              <div><strong>Phone:</strong> {selectedOrder.customer?.phone || 'Not Provided'}</div>
              <div><strong>Email:</strong> {selectedOrder.customer?.email || 'Not Provided'}</div>
              <div>
                <strong>Address:</strong>{' '}
                {selectedOrder.customer?.address?.street || selectedOrder.customer?.address?.city
                  ? [
                      selectedOrder.customer.address.street,
                      selectedOrder.customer.address.city,
                      selectedOrder.customer.address.state
                        ? `${selectedOrder.customer.address.state} - ${selectedOrder.customer.address.pincode}`
                        : selectedOrder.customer.address.pincode,
                    ]
                      .filter(Boolean)
                      .join(', ')
                  : 'Not Provided'}
              </div>
              <div className="mt-1 d-flex align-items-center gap-2">
                <strong>Payment Method:</strong>
                <span
                  className={`badge ${
                    (selectedOrder.paymentMethod || '').toLowerCase().includes('cash') ||
                    (selectedOrder.paymentMethod || '').toLowerCase().includes('cod')
                      ? 'bg-success-subtle text-success border border-success'
                      : 'bg-primary-subtle text-primary border border-primary'
                  } rounded-pill px-2 py-1`}
                >
                  {selectedOrder.paymentMethod || 'Cash on Delivery (COD)'}
                </span>
                {selectedOrder.paymentStatus && (
                  <span className="badge bg-light text-muted border rounded-pill px-2 py-1">
                    {selectedOrder.paymentStatus}
                  </span>
                )}
              </div>
            </div>

            {/* Admin -> Customer Delivery Tracking Configuration */}
            {selectedOrder.orderStatus !== 'Cancelled' && (
              <form onSubmit={handleSaveTracking} className="p-3 rounded-4 border bg-white mb-3 shadow-sm">
                <div className="d-flex align-items-center justify-content-between pb-2 border-bottom mb-3">
                  <div className="fw-bold small d-flex align-items-center gap-2 text-primary">
                    <Truck size={17} />
                    <span>Delivery Tracking (Visible to Customer)</span>
                  </div>
                  {(selectedOrder.trackingNumber || selectedOrder.trackingUrl) && (
                    <span className="badge bg-success-subtle text-success border border-success-subtle rounded-pill">
                      Tracking Active
                    </span>
                  )}
                </div>

                {trackingFeedback && (
                  <div
                    className={`alert ${
                      trackingFeedback.type === 'error' ? 'alert-danger' : 'alert-success'
                    } py-2 px-3 small rounded-3 mb-3 d-flex align-items-center gap-2`}
                  >
                    {trackingFeedback.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
                    <span>{trackingFeedback.text}</span>
                  </div>
                )}

                <div className="row g-2 mb-2">
                  <div className="col-md-4">
                    <label className="form-label small fw-bold text-muted mb-1">Courier Partner</label>
                    <select
                      className="form-select form-select-sm rounded-pill"
                      value={trackingForm.carrier}
                      onChange={(e) => setTrackingForm({ ...trackingForm, carrier: e.target.value })}
                    >
                      {CARRIERS.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  {trackingForm.carrier === 'Other' && (
                    <div className="col-md-4">
                      <label className="form-label small fw-bold text-muted mb-1">Custom Courier Name</label>
                      <input
                        type="text"
                        className="form-control form-control-sm rounded-pill"
                        placeholder="e.g. XpressBees"
                        value={trackingForm.customCarrier}
                        onChange={(e) => setTrackingForm({ ...trackingForm, customCarrier: e.target.value })}
                      />
                    </div>
                  )}

                  <div className={trackingForm.carrier === 'Other' ? 'col-md-4' : 'col-md-4'}>
                    <label className="form-label small fw-bold text-muted mb-1">Tracking ID / AWB</label>
                    <input
                      type="text"
                      className="form-control form-control-sm rounded-pill"
                      placeholder="e.g. DLV98213477"
                      value={trackingForm.trackingNumber}
                      onChange={(e) => setTrackingForm({ ...trackingForm, trackingNumber: e.target.value })}
                    />
                  </div>

                  <div className={trackingForm.carrier === 'Other' ? 'col-md-12' : 'col-md-4'}>
                    <label className="form-label small fw-bold text-muted mb-1">Order Status</label>
                    <select
                      className="form-select form-select-sm rounded-pill"
                      value={trackingForm.status}
                      onChange={(e) => setTrackingForm({ ...trackingForm, status: e.target.value })}
                    >
                      <option value="PROCESSING">Processing</option>
                      <option value="SHIPPED">Shipped</option>
                      <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                      <option value="DELIVERED">Delivered</option>
                    </select>
                  </div>

                  <div className="col-12">
                    <label className="form-label small fw-bold text-muted mb-1">
                      Tracking URL (Direct Link for Customer)
                    </label>
                    <div className="input-group input-group-sm">
                      <span className="input-group-text bg-light rounded-start-pill border-end-0 text-muted">
                        <Link2 size={14} />
                      </span>
                      <input
                        type="text"
                        className="form-control rounded-end-pill border-start-0"
                        placeholder="https://www.delhivery.com/track/package/..."
                        value={trackingForm.trackingUrl}
                        onChange={(e) => setTrackingForm({ ...trackingForm, trackingUrl: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="col-12">
                    <input
                      type="text"
                      className="form-control form-control-sm rounded-pill"
                      placeholder="Optional note to customer (e.g. Dispatched from Bengaluru hub)"
                      value={trackingForm.notes}
                      onChange={(e) => setTrackingForm({ ...trackingForm, notes: e.target.value })}
                    />
                  </div>
                </div>

                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pt-2">
                  {trackingForm.trackingUrl.trim() ? (
                    <a
                      href={normalizeUrl(trackingForm.trackingUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="small text-primary text-decoration-none d-inline-flex align-items-center gap-1"
                    >
                      <span>Test Tracking Link</span>
                      <ExternalLink size={13} />
                    </a>
                  ) : (
                    <span className="small text-muted">Enter Tracking ID, Tracking URL, or both.</span>
                  )}

                  <button
                    type="submit"
                    disabled={savingTracking}
                    className="btn btn-tw-primary btn-sm rounded-pill px-3 d-inline-flex align-items-center gap-1"
                  >
                    <Send size={13} />
                    <span>{savingTracking ? 'Saving...' : 'Save & Share with Customer'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Items */}
            <h6 className="fw-bold small text-muted text-uppercase mb-2">Ordered Toys:</h6>
            <div className="d-flex flex-column gap-2 mb-3">
              {selectedOrder.items && selectedOrder.items.length > 0 ? (
                selectedOrder.items.map((item, idx) => (
                  <div key={idx} className="d-flex align-items-center justify-content-between py-2 border-bottom small">
                    <div className="d-flex align-items-center gap-2">
                      <img
                        src={item.image || 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1'}
                        alt={item.name}
                        className="rounded object-fit-cover"
                        style={{ width: '36px', height: '36px' }}
                        onError={(e) => {
                          e.target.src = 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1';
                        }}
                      />
                      <div>
                        <div className="fw-semibold">{item.name}</div>
                        {item.sku && <div className="text-muted" style={{ fontSize: '0.75rem' }}>SKU: {item.sku}</div>}
                      </div>
                    </div>
                    <div>
                      <span className="text-muted me-2">x{item.quantity}</span>
                      <strong>{formatCurrency((item.discountedPrice || item.price || 0) * (item.quantity || 1))}</strong>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-muted small py-2">No items found for this order.</div>
              )}
            </div>

            <div className="d-flex justify-content-between fw-bolder fs-5 pt-2 border-top mb-4">
              <span>Total:</span>
              <span className="text-primary">{formatCurrency(selectedOrder.total)}</span>
            </div>

            <div className="d-flex justify-content-between align-items-center">
              {!['CANCELLED', 'DELIVERED'].includes((selectedOrder.orderStatus || '').toUpperCase()) && (
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm rounded-pill px-3"
                  onClick={() => {
                    if (window.confirm(`Are you sure you want to cancel order ${selectedOrder.id}?`)) {
                      handleStatusChange(selectedOrder.backendId || selectedOrder.id, 'Cancelled');
                    }
                  }}
                >
                  Cancel Order (Admin Override)
                </button>
              )}
              <button
                type="button"
                className="btn btn-tw-primary rounded-pill btn-sm px-4 ms-auto"
                onClick={() => setSelectedOrder(null)}
              >
                Close
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminOrdersPage;
