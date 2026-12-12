import React, { useState, useEffect, useMemo } from 'react';
import {
  Ticket,
  Plus,
  Sparkles,
  Calendar,
  Copy,
  Check,
  Edit2,
  Trash2,
  Power,
  AlertCircle,
  CheckCircle2,
  Clock,
  Search,
  X,
  Download,
  RotateCcw
} from 'lucide-react';
import { couponService } from '../../services/couponService';
import { formatCurrency } from '../../utils/formatters';
import { DATE_PRESETS, matchesDatePreset, exportToCsv } from '../../utils/reportExport';

const toLocalDatetimeInput = (dateObj) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}T${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`;
};

const createInitialForm = () => {
  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  return {
    code: '',
    discountType: 'PERCENTAGE',
    discountValue: '15',
    minOrderAmount: '0',
    maxDiscountAmount: '',
    usageLimit: '',
    perUserLimit: '1',
    startDate: toLocalDatetimeInput(now),
    endDate: toLocalDatetimeInput(in30Days),
    active: true,
  };
};

const generateLocalCode = (prefix = 'OOTOY') => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `${prefix}-${suffix}`;
};

export const AdminCouponsPage = () => {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [formData, setFormData] = useState(createInitialForm);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [formError, setFormError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [copiedCode, setCopiedCode] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('all');
  const [datePreset, setDatePreset] = useState('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const loadCoupons = async () => {
    setLoading(true);
    try {
      const list = await couponService.getAdminCoupons();
      setCoupons(list);
    } catch (err) {
      console.error('Failed to load coupons:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCoupons();
  }, []);

  const showSuccessBanner = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const openCreateModal = async () => {
    setEditingCoupon(null);
    setFormError('');
    const initial = createInitialForm();
    setFormData(initial);
    setShowModal(true);
    try {
      const generated = await couponService.generateCouponCode('OOTOY');
      if (generated) {
        setFormData((prev) => ({ ...prev, code: prev.code || generated }));
      }
    } catch {
      setFormData((prev) => ({ ...prev, code: prev.code || generateLocalCode('OOTOY') }));
    }
  };

  const openEditModal = (coupon) => {
    setEditingCoupon(coupon);
    setFormError('');
    setFormData({
      code: coupon.code || '',
      discountType: coupon.discountType || 'PERCENTAGE',
      discountValue: String(coupon.discountValue ?? ''),
      minOrderAmount: String(coupon.minOrderAmount ?? 0),
      maxDiscountAmount: coupon.maxDiscountAmount != null ? String(coupon.maxDiscountAmount) : '',
      usageLimit: coupon.usageLimit != null ? String(coupon.usageLimit) : '',
      perUserLimit: String(coupon.perUserLimit ?? 1),
      startDate: coupon.startDate ? toLocalDatetimeInput(new Date(coupon.startDate)) : toLocalDatetimeInput(new Date()),
      endDate: coupon.endDate ? toLocalDatetimeInput(new Date(coupon.endDate)) : toLocalDatetimeInput(new Date()),
      active: coupon.active !== false,
    });
    setShowModal(true);
  };

  const handleGenerateCode = async () => {
    setGenerating(true);
    try {
      const generated = await couponService.generateCouponCode('OOTOY');
      setFormData((prev) => ({ ...prev, code: generated || generateLocalCode('OOTOY') }));
    } catch {
      setFormData((prev) => ({ ...prev, code: generateLocalCode('OOTOY') }));
    } finally {
      setGenerating(false);
    }
  };

  const applyDurationPreset = (days) => {
    const start = formData.startDate ? new Date(formData.startDate) : new Date();
    const end = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
    setFormData((prev) => ({
      ...prev,
      startDate: toLocalDatetimeInput(start),
      endDate: toLocalDatetimeInput(end),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const val = Number(formData.discountValue);
    if (!val || val <= 0) {
      setFormError('Discount value must be greater than 0.');
      return;
    }
    if (formData.discountType === 'PERCENTAGE' && val > 95) {
      setFormError('Percentage discount cannot exceed 95%.');
      return;
    }

    const start = new Date(formData.startDate);
    const end = new Date(formData.endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      setFormError('Please select valid start and end dates.');
      return;
    }
    if (end <= start) {
      setFormError('End date/time must be after the start date/time.');
      return;
    }

    const payload = {
      code: formData.code.trim().toUpperCase(),
      discountType: formData.discountType,
      discountValue: val,
      minOrderAmount: Number(formData.minOrderAmount || 0),
      maxDiscountAmount: formData.maxDiscountAmount !== '' ? Number(formData.maxDiscountAmount) : null,
      usageLimit: formData.usageLimit !== '' ? parseInt(formData.usageLimit, 10) : null,
      perUserLimit: Math.max(1, parseInt(formData.perUserLimit || '1', 10)),
      active: Boolean(formData.active),
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    };

    setSaving(true);
    try {
      if (editingCoupon) {
        await couponService.updateCoupon(editingCoupon.id, payload);
        showSuccessBanner(`Coupon "${payload.code}" updated successfully!`);
      } else {
        await couponService.createCoupon(payload);
        showSuccessBanner(`Coupon "${payload.code || 'New'}" created and activated!`);
      }
      setShowModal(false);
      await loadCoupons();
    } catch (err) {
      setFormError(err.response?.data?.message || err.message || 'Failed to save coupon.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (coupon) => {
    try {
      await couponService.toggleCouponStatus(coupon.id);
      await loadCoupons();
      showSuccessBanner(`Coupon "${coupon.code}" ${coupon.active ? 'paused' : 'activated'}.`);
    } catch (err) {
      alert(err.response?.data?.message || 'Could not update coupon status.');
    }
  };

  const handleDelete = async (coupon) => {
    if (!window.confirm(`Delete or deactivate coupon "${coupon.code}"?`)) return;
    try {
      await couponService.deleteCoupon(coupon.id);
      await loadCoupons();
      showSuccessBanner(`Coupon "${coupon.code}" removed.`);
    } catch (err) {
      alert(err.response?.data?.message || 'Could not delete coupon.');
    }
  };

  const handleCopy = (code) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 1800);
  };

  const getCouponStatusBadge = (c) => {
    const now = Date.now();
    const start = c.startDate ? new Date(c.startDate).getTime() : 0;
    const end = c.endDate ? new Date(c.endDate).getTime() : Infinity;

    if (!c.active) return { label: 'Paused', cls: 'bg-secondary' };
    if (c.usageLimit != null && c.timesUsed >= c.usageLimit) return { label: 'Exhausted', cls: 'bg-dark' };
    if (now < start) return { label: 'Scheduled', cls: 'bg-info text-dark' };
    if (now > end) return { label: 'Expired', cls: 'bg-danger' };
    return { label: 'Active', cls: 'bg-success' };
  };

  const formatPeriodDate = (iso) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const filteredCoupons = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return coupons.filter((c) => {
      const statusLabel = getCouponStatusBadge(c).label;
      if (statusFilter !== 'All' && statusLabel !== statusFilter) return false;
      if (typeFilter !== 'all' && c.discountType !== typeFilter) return false;
      if (datePreset !== 'all') {
        const refTs = c.createdAt || c.startDate;
        if (!matchesDatePreset(refTs, datePreset, customFrom, customTo)) return false;
      }
      if (term && !(c.code || '').toLowerCase().includes(term)) return false;
      return true;
    });
  }, [coupons, searchTerm, statusFilter, typeFilter, datePreset, customFrom, customTo]);

  const handleExportCouponsCsv = () => {
    const headers = ['Coupon Code', 'Type', 'Value', 'Min Order', 'Max Cap', 'Usage', 'Valid From', 'Valid Until', 'Status'];
    const rows = filteredCoupons.map((c) => [
      c.code,
      c.discountType,
      c.discountValue,
      c.minOrderAmount ?? 0,
      c.maxDiscountAmount ?? 'No Cap',
      `${c.timesUsed || 0} / ${c.usageLimit ?? 'Unlimited'}`,
      c.startDate || '',
      c.endDate || '',
      getCouponStatusBadge(c).label,
    ]);
    exportToCsv(`ootoys-coupons-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  const hasCouponFilters =
    searchTerm.trim() !== '' || statusFilter !== 'All' || typeFilter !== 'all' || datePreset !== 'all';

  return (
    <div className="d-flex flex-column gap-4 pb-4">
      {/* Header */}
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 bg-white p-4 rounded-4 border shadow-sm">
        <div>
          <h1 className="h4 fw-bolder mb-1 d-flex align-items-center gap-2">
            <Ticket size={22} className="text-primary" />
            <span>Coupon Code Generator &amp; Management</span>
          </h1>
          <p className="text-muted small mb-0">
            Generate promo codes, configure percentage or flat discounts, filter by Today or status, and export coupons.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-outline-primary btn-sm rounded-pill px-3 py-2 fw-semibold d-inline-flex align-items-center gap-2"
            onClick={handleExportCouponsCsv}
          >
            <Download size={15} />
            <span>Export CSV ({filteredCoupons.length})</span>
          </button>
          <button
            type="button"
            className="btn btn-tw-primary rounded-pill px-4 d-inline-flex align-items-center gap-2"
            onClick={openCreateModal}
          >
            <Plus size={18} />
            <span>Generate Coupon</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white p-3 rounded-4 border shadow-sm d-flex flex-column gap-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <Calendar size={15} className="text-primary" />
            <div className="admin-segment flex-wrap" role="group" aria-label="Coupon date filter">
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
          {hasCouponFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('All');
                setTypeFilter('all');
                setDatePreset('all');
                setCustomFrom('');
                setCustomTo('');
              }}
              className="btn btn-light btn-sm border rounded-pill px-3 fw-semibold text-danger d-inline-flex align-items-center gap-1"
            >
              <RotateCcw size={13} />
              <span>Reset All</span>
            </button>
          )}
        </div>

        <div className="d-flex flex-column flex-lg-row gap-2 justify-content-between align-items-lg-center">
          <div className="admin-search-box flex-grow-1" style={{ maxWidth: '340px' }}>
            <Search size={16} className="admin-search-icon" />
            <input
              type="text"
              className="form-control admin-search-input"
              placeholder="Search coupon code..."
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
                  style={{ width: '140px' }}
                />
                <input
                  type="date"
                  className="form-control form-control-sm rounded-pill"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  style={{ width: '140px' }}
                />
              </>
            )}

            <select
              className="form-select form-select-sm rounded-pill"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              style={{ width: '155px' }}
            >
              <option value="all">All Types</option>
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FLAT_AMOUNT">Flat Amount (₹)</option>
            </select>

            <div className="admin-segment" role="group" aria-label="Filter coupons by status">
              {['All', 'Active', 'Scheduled', 'Paused', 'Expired'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`admin-segment-btn ${statusFilter === st ? 'active' : ''}`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="alert alert-success py-2 px-3 small rounded-3 d-flex align-items-center gap-2 mb-0">
          <CheckCircle2 size={16} />
          <span>{feedback}</span>
        </div>
      )}

      {/* Coupons Table */}
      <div className="bg-white rounded-4 border shadow-sm p-4">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Loading coupons...</span>
            </div>
          </div>
        ) : coupons.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <Ticket size={44} className="mb-2 opacity-50" />
            <h6 className="fw-bold">No Coupons Created Yet</h6>
            <p className="small mb-3">Click &ldquo;Generate Coupon&rdquo; to create your first promo code with custom value and validity period.</p>
            <button type="button" className="btn btn-sm btn-tw-primary rounded-pill px-4" onClick={openCreateModal}>
              Create First Coupon
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light small text-muted text-uppercase">
                <tr>
                  <th>Coupon Code</th>
                  <th>Discount Value</th>
                  <th>Min Order / Cap</th>
                  <th>Validity Period</th>
                  <th>Usage</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody className="small">
                {filteredCoupons.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center py-4 text-muted">
                      No coupons matched your active filters.
                    </td>
                  </tr>
                ) : filteredCoupons.map((c) => {
                  const statusInfo = getCouponStatusBadge(c);
                  return (
                    <tr key={c.id}>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <span className="badge bg-primary-subtle text-primary border border-primary-subtle px-3 py-2 fw-bolder font-monospace fs-6">
                            {c.code}
                          </span>
                          <button
                            type="button"
                            className="btn btn-light btn-sm rounded-circle p-1 border"
                            onClick={() => handleCopy(c.code)}
                            title="Copy code"
                          >
                            {copiedCode === c.code ? <Check size={13} className="text-success" /> : <Copy size={13} />}
                          </button>
                        </div>
                      </td>
                      <td>
                        <div className="fw-bolder text-dark fs-6">
                          {c.discountType === 'PERCENTAGE'
                            ? `${Number(c.discountValue)}% OFF`
                            : `${formatCurrency(c.discountValue)} OFF`}
                        </div>
                        <span className="text-muted" style={{ fontSize: '0.72rem' }}>
                          {c.discountType === 'PERCENTAGE' ? 'Percentage' : 'Flat Amount'}
                        </span>
                      </td>
                      <td>
                        <div>Min: <strong>{formatCurrency(c.minOrderAmount || 0)}</strong></div>
                        {c.maxDiscountAmount != null && (
                          <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                            Max Cap: {formatCurrency(c.maxDiscountAmount)}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="d-flex flex-column gap-1" style={{ fontSize: '0.76rem' }}>
                          <span><strong>From:</strong> {formatPeriodDate(c.startDate)}</span>
                          <span><strong>To:</strong> {formatPeriodDate(c.endDate)}</span>
                        </div>
                      </td>
                      <td>
                        <span className="fw-bold">{c.timesUsed || 0}</span>
                        <span className="text-muted"> / {c.usageLimit ?? '∞'}</span>
                        <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                          {c.perUserLimit || 1} per user
                        </div>
                      </td>
                      <td>
                        <span className={`badge rounded-pill px-3 py-1 ${statusInfo.cls}`}>
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="text-end">
                        <div className="d-inline-flex gap-1">
                          <button
                            type="button"
                            className={`btn btn-sm rounded-circle p-2 ${c.active ? 'btn-light text-warning' : 'btn-light text-success'}`}
                            onClick={() => handleToggle(c)}
                            title={c.active ? 'Pause Coupon' : 'Activate Coupon'}
                          >
                            <Power size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-light btn-sm rounded-circle p-2 text-primary"
                            onClick={() => openEditModal(c)}
                            title="Edit Coupon"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-light btn-sm rounded-circle p-2 text-danger"
                            onClick={() => handleDelete(c)}
                            title="Delete Coupon"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Coupon Modal */}
      {showModal && (
        <>
          <div className="mobile-nav-overlay" onClick={() => !saving && setShowModal(false)}></div>
          <div
            className="position-fixed top-50 start-50 translate-middle bg-white rounded-5 p-4 shadow-lg border"
            style={{ width: '92%', maxWidth: '580px', maxHeight: '92vh', overflowY: 'auto', zIndex: 1100 }}
          >
            <div className="d-flex align-items-center justify-content-between pb-2 border-bottom mb-3">
              <h5 className="fw-bold mb-0 d-flex align-items-center gap-2">
                <Ticket size={20} className="text-primary" />
                <span>{editingCoupon ? `Edit Coupon: ${editingCoupon.code}` : 'Generate New Coupon Code'}</span>
              </h5>
              <button type="button" className="btn-close" onClick={() => !saving && setShowModal(false)}></button>
            </div>

            {formError && (
              <div className="alert alert-danger py-2 px-3 small rounded-3 d-flex align-items-center gap-2 mb-3">
                <AlertCircle size={16} />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {/* Coupon Code + Auto-Generate */}
              <div className="mb-3">
                <label className="form-label small fw-bold">Coupon Code *</label>
                <div className="input-group">
                  <input
                    type="text"
                    className="form-control rounded-start-pill text-uppercase fw-bold font-monospace"
                    placeholder="e.g. OOTOY-8X4K29 or FESTIVE20"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-outline-primary rounded-end-pill px-3 d-inline-flex align-items-center gap-1 fw-semibold"
                    onClick={handleGenerateCode}
                    disabled={generating}
                  >
                    <Sparkles size={15} />
                    <span>{generating ? 'Generating...' : 'Auto Generate'}</span>
                  </button>
                </div>
                <small className="text-muted" style={{ fontSize: '0.73rem' }}>
                  Enter a custom promo code or click Auto Generate for a unique code.
                </small>
              </div>

              {/* Discount Type & Value */}
              <div className="row g-3 mb-3">
                <div className="col-sm-6">
                  <label className="form-label small fw-bold">Discount Type *</label>
                  <select
                    className="form-select rounded-pill"
                    value={formData.discountType}
                    onChange={(e) => setFormData({ ...formData, discountType: e.target.value })}
                  >
                    <option value="PERCENTAGE">Percentage (% OFF)</option>
                    <option value="FIXED_AMOUNT">Fixed Flat Amount (₹ OFF)</option>
                  </select>
                </div>
                <div className="col-sm-6">
                  <label className="form-label small fw-bold">
                    {formData.discountType === 'PERCENTAGE' ? 'Discount Value (%) *' : 'Discount Amount (₹) *'}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={formData.discountType === 'PERCENTAGE' ? '95' : undefined}
                    className="form-control rounded-pill"
                    placeholder={formData.discountType === 'PERCENTAGE' ? 'e.g. 20' : 'e.g. 250'}
                    value={formData.discountValue}
                    onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
                    required
                  />
                </div>
              </div>

              {/* Min Order & Max Cap */}
              <div className="row g-3 mb-3">
                <div className="col-sm-6">
                  <label className="form-label small fw-bold">Minimum Order Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control rounded-pill"
                    placeholder="0"
                    value={formData.minOrderAmount}
                    onChange={(e) => setFormData({ ...formData, minOrderAmount: e.target.value })}
                  />
                </div>
                <div className="col-sm-6">
                  <label className="form-label small fw-bold">Max Discount Cap (₹, Optional)</label>
                  <input
                    type="number"
                    min="0"
                    className="form-control rounded-pill"
                    placeholder="No cap"
                    value={formData.maxDiscountAmount}
                    onChange={(e) => setFormData({ ...formData, maxDiscountAmount: e.target.value })}
                  />
                </div>
              </div>

              {/* Time Period (Start & End Date/Time) */}
              <div className="p-3 rounded-4 bg-light border mb-3">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                  <label className="form-label small fw-bold mb-0 d-flex align-items-center gap-1">
                    <Calendar size={15} className="text-primary" />
                    <span>Validity Time Period *</span>
                  </label>
                  <div className="d-flex gap-1">
                    {[
                      { label: '7 Days', days: 7 },
                      { label: '30 Days', days: 30 },
                      { label: '90 Days', days: 90 },
                    ].map((preset) => (
                      <button
                        key={preset.days}
                        type="button"
                        className="btn btn-xs btn-outline-secondary rounded-pill px-2 py-0"
                        style={{ fontSize: '0.72rem' }}
                        onClick={() => applyDurationPreset(preset.days)}
                      >
                        <Clock size={11} className="me-1" />
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="row g-2">
                  <div className="col-sm-6">
                    <label className="form-label text-muted mb-1" style={{ fontSize: '0.75rem' }}>
                      Start Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      className="form-control form-control-sm rounded-pill"
                      value={formData.startDate}
                      onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                      required
                    />
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label text-muted mb-1" style={{ fontSize: '0.75rem' }}>
                      End Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      className="form-control form-control-sm rounded-pill"
                      value={formData.endDate}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Usage Limits & Active Toggle */}
              <div className="row g-3 mb-4 align-items-end">
                <div className="col-sm-4">
                  <label className="form-label small fw-bold">Total Usage Limit</label>
                  <input
                    type="number"
                    min="1"
                    className="form-control rounded-pill"
                    placeholder="Unlimited"
                    value={formData.usageLimit}
                    onChange={(e) => setFormData({ ...formData, usageLimit: e.target.value })}
                  />
                </div>
                <div className="col-sm-4">
                  <label className="form-label small fw-bold">Per-User Limit *</label>
                  <input
                    type="number"
                    min="1"
                    className="form-control rounded-pill"
                    value={formData.perUserLimit}
                    onChange={(e) => setFormData({ ...formData, perUserLimit: e.target.value })}
                    required
                  />
                </div>
                <div className="col-sm-4">
                  <div className="form-check form-switch pb-2">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="couponActiveSwitch"
                      checked={formData.active}
                      onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                    />
                    <label className="form-check-label small fw-bold" htmlFor="couponActiveSwitch">
                      Active
                    </label>
                  </div>
                </div>
              </div>

              <div className="d-flex justify-content-end gap-2 pt-2 border-top">
                <button type="button" className="btn btn-light rounded-pill px-3" onClick={() => setShowModal(false)} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-tw-primary rounded-pill px-4" disabled={saving}>
                  {saving ? 'Saving...' : editingCoupon ? 'Update Coupon' : 'Create Coupon'}
                </button>
              </div>
            </form>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminCouponsPage;
