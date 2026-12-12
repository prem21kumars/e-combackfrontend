import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Boxes,
  AlertTriangle,
  Search,
  CheckCircle2,
  Mail,
  Settings,
  Send,
  Save,
  AlertCircle,
  RefreshCw,
  PackageCheck,
  X,
  PackageX,
  Download,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { productService } from '../../services/productService';
import { inventoryService } from '../../services/inventoryService';
import { emailAlertService } from '../../services/emailAlertService';
import { CATEGORIES } from '../../data/categories';
import { formatCurrency } from '../../utils/formatters';
import { exportToCsv } from '../../utils/reportExport';

export const AdminInventoryPage = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('All');
  const [feedback, setFeedback] = useState(null);
  const [thresholdDrafts, setThresholdDrafts] = useState({});
  const [savingThresholdId, setSavingThresholdId] = useState(null);
  const [adjustingId, setAdjustingId] = useState(null);
  const [sendingDigest, setSendingDigest] = useState(false);

  const fetchInventory = useCallback(async () => {
    const [data, cats] = await Promise.all([
      productService.getProducts(),
      productService.getAdminCategories().catch(() => CATEGORIES),
    ]);
    setProducts(data);
    if (Array.isArray(cats) && cats.length > 0) setCategories(cats);
    const drafts = {};
    data.forEach((p) => {
      drafts[p.id] = p.lowStockThreshold ?? 5;
    });
    setThresholdDrafts(drafts);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await fetchInventory();
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchInventory]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchInventory();
    } catch (err) {
      console.error(err);
    } finally {
      setRefreshing(false);
    }
  };

  const showNotice = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleStockUpdate = async (productId, currentStock, delta) => {
    const newStock = Math.max(0, currentStock + delta);
    setAdjustingId(productId);
    try {
      const updated = await inventoryService.adjustStock(productId, {
        quantityChange: delta,
        movementType: delta >= 0 ? 'RESTOCK' : 'MANUAL_ADJUSTMENT',
        notes: `Admin adjustment of ${delta} units`,
      });
      const updatedAvail = updated?.availableToSell ?? newStock;
      const threshold = updated?.lowStockThreshold ?? thresholdDrafts[productId] ?? 5;
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, stock: updatedAvail, lowStockThreshold: threshold } : p))
      );
      if (updatedAvail <= threshold) {
        showNotice(
          'success',
          `Updated stock for ID #${productId} to ${updatedAvail} units (Low Stock Alert email triggered if enabled).`
        );
      } else {
        showNotice('success', `Updated stock for ID #${productId} to ${updatedAvail} units`);
      }
    } catch {
      try {
        await productService.updateProduct(productId, { stock: newStock });
        setProducts((prev) =>
          prev.map((p) => (p.id === productId ? { ...p, stock: newStock } : p))
        );
        showNotice('success', `Updated stock for ID #${productId} to ${newStock} units`);
      } catch {
        showNotice('error', 'Error updating stock');
      }
    } finally {
      setAdjustingId(null);
    }
  };

  const handleSaveThreshold = async (productId) => {
    const threshold = Math.max(0, Number(thresholdDrafts[productId] ?? 5));
    setSavingThresholdId(productId);
    try {
      const updated = await inventoryService.updateLowStockThreshold(productId, threshold);
      const updatedThreshold = updated?.lowStockThreshold ?? threshold;
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, lowStockThreshold: updatedThreshold } : p))
      );
      setThresholdDrafts((prev) => ({ ...prev, [productId]: updatedThreshold }));
      const prod = products.find((p) => p.id === productId);
      if (prod && prod.stock <= updatedThreshold) {
        showNotice(
          'success',
          `Low stock alert set to ≤ ${updatedThreshold} units for ${prod.name}. Current stock (${prod.stock}) reached alert level — email alert triggered!`
        );
      } else {
        showNotice('success', `Low stock alert threshold updated to ≤ ${updatedThreshold} units`);
      }
    } catch (err) {
      showNotice(
        'error',
        err.response?.data?.message || err.message || 'Failed to update low stock alert threshold'
      );
    } finally {
      setSavingThresholdId(null);
    }
  };

  const handleSendLowStockEmailNow = async () => {
    setSendingDigest(true);
    try {
      const res = await emailAlertService.sendLowStockDigestNow();
      showNotice('success', res.message || 'Low stock alert email sent to configured admin address!');
    } catch (err) {
      showNotice(
        'error',
        err.response?.data?.message || err.message || 'Could not send email. Please check Email Alerts configuration.'
      );
    } finally {
      setSendingDigest(false);
    }
  };

  const stats = useMemo(() => {
    const totalUnits = products.reduce((sum, p) => sum + Number(p.stock ?? 0), 0);
    const lowStockCount = products.filter(
      (p) => p.stock > 0 && p.stock <= (p.lowStockThreshold ?? 5)
    ).length;
    const outOfStockCount = products.filter((p) => p.stock === 0).length;
    return {
      totalSkus: products.length,
      totalUnits,
      lowStockCount,
      outOfStockCount,
    };
  }, [products]);

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      const matchesSearch =
        !term ||
        (p.name || '').toLowerCase().includes(term) ||
        (p.sku || '').toLowerCase().includes(term) ||
        (p.category || '').toLowerCase().includes(term);

      const matchesCat =
        categoryFilter === 'all' ||
        (p.category || '').toLowerCase() === categoryFilter.toLowerCase();

      const threshold = Number(p.lowStockThreshold ?? 5);
      let matchesStatus = true;
      if (statusFilter === 'In Stock') matchesStatus = p.stock > threshold;
      else if (statusFilter === 'Low Stock') matchesStatus = p.stock > 0 && p.stock <= threshold;
      else if (statusFilter === 'Out of Stock') matchesStatus = p.stock === 0;

      return matchesSearch && matchesCat && matchesStatus;
    });
  }, [products, searchTerm, categoryFilter, statusFilter]);

  const handleExportInventoryCsv = () => {
    const headers = ['SKU', 'Product Name', 'Category', 'Price', 'Current Stock', 'Low Stock Alert', 'Status'];
    const rows = filtered.map((p) => {
      const thr = Number(p.lowStockThreshold ?? 5);
      const st = p.stock === 0 ? 'Out of Stock' : p.stock <= thr ? 'Low Stock' : 'In Stock';
      return [p.sku, p.name, p.category, p.price, p.stock, thr, st];
    });
    exportToCsv(`ootoys-inventory-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  return (
    <div className="d-flex flex-column gap-4 pb-4">
      {/* Executive Hero Banner */}
      <section className="admin-hero-banner p-4">
        <div className="row align-items-center g-3 position-relative" style={{ zIndex: 1 }}>
          <div className="col-lg-7">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <span className="admin-hero-chip">
                <Boxes size={12} />
                Warehouse &amp; Alerts
              </span>
              <span className="admin-hero-chip">
                <AlertTriangle size={12} />
                {stats.lowStockCount + stats.outOfStockCount} Active Alerts
              </span>
            </div>
            <h2 className="fw-bolder mb-1" style={{ fontSize: '1.55rem', letterSpacing: '-0.01em' }}>
              Inventory &amp; Stock Tracking
            </h2>
            <p className="mb-0 text-white-50 small" style={{ maxWidth: '610px' }}>
              Monitor warehouse quantities across <strong className="text-white">{stats.totalSkus} SKUs</strong>,
              configure per-product alert thresholds, and dispatch automated stock notifications.
            </p>
          </div>

          <div className="col-lg-5 d-flex flex-wrap justify-content-lg-end align-items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="btn btn-sm admin-glass-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2"
            >
              <RefreshCw size={15} className={refreshing ? 'admin-spin' : ''} />
              <span>{refreshing ? 'Syncing' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportInventoryCsv}
              className="btn btn-sm admin-glass-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              disabled={sendingDigest}
              onClick={handleSendLowStockEmailNow}
              className="btn btn-sm admin-glass-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2"
            >
              <Send size={14} />
              <span>{sendingDigest ? 'Sending...' : 'Send Alert Mail'}</span>
            </button>
            <Link
              to="/admin/email-settings"
              className="btn btn-sm admin-cta-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2"
            >
              <Mail size={14} />
              <span>Email Configure</span>
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <div className="row g-3">
        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-blue p-3 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.68rem', letterSpacing: '0.07em' }}>
                Tracked SKUs
              </div>
              <h4 className="fw-bolder mb-0 mt-1 admin-tabular">{stats.totalSkus}</h4>
            </div>
            <div className="admin-kpi-icon bg-primary-subtle text-primary">
              <Boxes size={20} />
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-emerald p-3 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.68rem', letterSpacing: '0.07em' }}>
                Total Warehouse Units
              </div>
              <h4 className="fw-bolder mb-0 mt-1 admin-tabular text-success">{stats.totalUnits}</h4>
            </div>
            <div className="admin-kpi-icon bg-success-subtle text-success">
              <PackageCheck size={20} />
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-amber p-3 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.68rem', letterSpacing: '0.07em' }}>
                Low Stock Alerts
              </div>
              <h4 className="fw-bolder mb-0 mt-1 admin-tabular text-warning">{stats.lowStockCount}</h4>
            </div>
            <div className="admin-kpi-icon bg-warning-subtle text-warning">
              <AlertTriangle size={20} />
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-rose p-3 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.68rem', letterSpacing: '0.07em' }}>
                Out of Stock
              </div>
              <h4 className="fw-bolder mb-0 mt-1 admin-tabular text-danger">{stats.outOfStockCount}</h4>
            </div>
            <div className="admin-kpi-icon bg-danger-subtle text-danger">
              <PackageX size={20} />
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`alert ${feedback.type === 'error' ? 'alert-danger' : 'alert-success'} py-2 px-3 small rounded-4 d-flex align-items-center gap-2 mb-0 shadow-xs`}
        >
          {feedback.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span className="fw-semibold">{feedback.text}</span>
        </div>
      )}

      {/* Search & Status Filter Toolbar */}
      <div className="admin-card p-3">
        <div className="d-flex flex-column flex-xl-row align-items-xl-center justify-content-between gap-3">
          <div className="admin-search-box flex-grow-1" style={{ maxWidth: '380px' }}>
            <Search size={16} className="admin-search-icon" />
            <input
              type="text"
              className="form-control admin-search-input"
              placeholder="Search toy by name, category, or SKU..."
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
                <X size={15} />
              </button>
            )}
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2 justify-content-between justify-content-xl-end">
            <div className="admin-segment" role="group" aria-label="Filter inventory status">
              {['All', 'In Stock', 'Low Stock', 'Out of Stock'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`admin-segment-btn ${statusFilter === tab ? 'active' : ''}`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <select
              className="form-select form-select-sm rounded-pill border"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              style={{ width: '185px', height: '38px', fontSize: '0.84rem', fontWeight: 600 }}
              aria-label="Filter inventory by category"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id || cat.backendId || cat.name} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>

            <div className="text-muted small d-flex align-items-center gap-1">
              <Settings size={14} className="text-primary flex-shrink-0" />
              <span>
                When <strong>Stock &le; Alert</strong>, email triggers automatically.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="admin-card p-3 p-xl-4">
        <div className="d-flex align-items-center justify-content-between pb-3 border-bottom mb-3">
          <div className="d-flex align-items-center gap-2">
            <h5 className="fw-bolder mb-0">Warehouse Stock Ledger</h5>
            <span className="badge bg-primary-subtle text-primary rounded-pill admin-tabular">
              {filtered.length} {filtered.length === 1 ? 'SKU' : 'SKUs'}
            </span>
          </div>
          {(searchTerm || categoryFilter !== 'all' || statusFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setCategoryFilter('all');
                setStatusFilter('All');
              }}
              className="btn btn-light btn-sm border rounded-pill px-3 fw-semibold"
            >
              Reset View
            </button>
          )}
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary mb-2" role="status">
              <span className="visually-hidden">Loading inventory...</span>
            </div>
            <p className="text-muted small mb-0">Loading warehouse stock levels...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-5 text-muted small">
            No inventory items match the selected filter criteria.
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table admin-table align-middle mb-0">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Price</th>
                  <th>Status</th>
                  <th>Current Stock</th>
                  <th>Low Stock Alert</th>
                  <th className="text-end">Quick Adjust</th>
                </tr>
              </thead>
              <tbody className="small">
                {filtered.map((prod) => {
                  const threshold = Number(prod.lowStockThreshold ?? 5);
                  const draftVal = thresholdDrafts[prod.id] ?? threshold;
                  const isDirty = Number(draftVal) !== Number(threshold);
                  const isOut = prod.stock === 0;
                  const isLow = prod.stock > 0 && prod.stock <= threshold;
                  const barPct = isOut
                    ? 0
                    : Math.min(Math.max(Math.round((prod.stock / Math.max(threshold * 3, 15)) * 100), 8), 100);
                  const isAdjusting = adjustingId === prod.id;

                  return (
                    <tr key={prod.id}>
                      <td>
                        <div className="d-flex align-items-center gap-3">
                          <img
                            src={prod.image}
                            alt={prod.name}
                            className="rounded-3 object-fit-cover border flex-shrink-0"
                            style={{ width: '44px', height: '44px' }}
                          />
                          <div className="min-w-0">
                            <div className="fw-bold text-dark text-truncate" style={{ maxWidth: '230px' }}>
                              {prod.name}
                            </div>
                            <div className="text-muted admin-tabular" style={{ fontSize: '0.72rem' }}>
                              {prod.sku} · {prod.category}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="fw-bold admin-tabular text-nowrap">{formatCurrency(prod.price)}</td>

                      <td className="text-nowrap">
                        {isOut ? (
                          <span className="admin-status-pill admin-status-cancelled">
                            <span className="admin-status-dot" />
                            Out of Stock
                          </span>
                        ) : isLow ? (
                          <span className="admin-status-pill admin-status-processing">
                            <span className="admin-status-dot" />
                            Low Stock
                          </span>
                        ) : (
                          <span className="admin-status-pill admin-status-delivered">
                            <span className="admin-status-dot" />
                            In Stock
                          </span>
                        )}
                      </td>

                      <td style={{ minWidth: '130px' }}>
                        <div className="d-flex align-items-baseline gap-1 mb-1 admin-tabular">
                          <span
                            className={`fs-6 fw-bolder ${
                              isOut ? 'text-danger' : isLow ? 'text-warning' : 'text-dark'
                            }`}
                          >
                            {prod.stock}
                          </span>
                          <span className="text-muted" style={{ fontSize: '0.72rem' }}>units</span>
                        </div>
                        <div className="progress rounded-pill" style={{ height: '5px', backgroundColor: '#e2e8f0' }}>
                          <div
                            className={`progress-bar ${
                              isOut ? 'bg-danger' : isLow ? 'bg-warning' : 'bg-success'
                            }`}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </td>

                      <td className="text-nowrap">
                        <div className="d-inline-flex align-items-center gap-1 bg-light border rounded-pill px-2 py-1">
                          <span className="text-muted fw-bold ps-1" style={{ fontSize: '0.76rem' }}>&le;</span>
                          <input
                            type="number"
                            min="0"
                            className="form-control form-control-sm text-center border-0 bg-transparent p-0 fw-bold admin-tabular"
                            style={{ width: '48px', fontSize: '0.82rem' }}
                            value={draftVal}
                            onChange={(e) =>
                              setThresholdDrafts((prev) => ({ ...prev, [prod.id]: e.target.value }))
                            }
                            aria-label={`Low stock alert threshold for ${prod.name}`}
                          />
                          <button
                            type="button"
                            disabled={savingThresholdId === prod.id}
                            onClick={() => handleSaveThreshold(prod.id)}
                            className={`btn btn-sm rounded-pill px-2 py-1 d-inline-flex align-items-center ${
                              isDirty ? 'btn-primary' : 'btn-light border text-muted'
                            }`}
                            title="Save low stock threshold"
                          >
                            {savingThresholdId === prod.id ? '...' : <Save size={12} />}
                          </button>
                        </div>
                      </td>

                      <td className="text-end text-nowrap">
                        <div className="admin-stepper">
                          <button
                            type="button"
                            disabled={isAdjusting || prod.stock === 0}
                            className="admin-stepper-btn"
                            onClick={() => handleStockUpdate(prod.id, prod.stock, -5)}
                            title="Deduct 5 units"
                          >
                            -5
                          </button>
                          <button
                            type="button"
                            disabled={isAdjusting || prod.stock === 0}
                            className="admin-stepper-btn"
                            onClick={() => handleStockUpdate(prod.id, prod.stock, -1)}
                            title="Deduct 1 unit"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            disabled={isAdjusting}
                            className="admin-stepper-btn"
                            onClick={() => handleStockUpdate(prod.id, prod.stock, 1)}
                            title="Add 1 unit"
                          >
                            +1
                          </button>
                          <button
                            type="button"
                            disabled={isAdjusting}
                            className="admin-stepper-btn"
                            onClick={() => handleStockUpdate(prod.id, prod.stock, 5)}
                            title="Add 5 units"
                          >
                            +5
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
    </div>
  );
};

export default AdminInventoryPage;
