import React, { useState, useEffect } from 'react';
import { Boxes, AlertTriangle, Plus, Minus, Search, CheckCircle2, Mail, Settings, Send, Save, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { productService } from '../../services/productService';
import { inventoryService } from '../../services/inventoryService';
import { emailAlertService } from '../../services/emailAlertService';
import { formatCurrency } from '../../utils/formatters';

export const AdminInventoryPage = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [thresholdDrafts, setThresholdDrafts] = useState({});
  const [savingThresholdId, setSavingThresholdId] = useState(null);
  const [sendingDigest, setSendingDigest] = useState(false);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const data = await productService.getProducts();
      setProducts(data);
      const drafts = {};
      data.forEach((p) => {
        drafts[p.id] = p.lowStockThreshold ?? 5;
      });
      setThresholdDrafts(drafts);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const showNotice = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleStockUpdate = async (productId, currentStock, delta) => {
    const newStock = Math.max(0, currentStock + delta);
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
        showNotice('success', `Updated stock for ID #${productId} to ${updatedAvail} units (Low Stock Alert email triggered if enabled).`);
      } else {
        showNotice('success', `Updated stock for ID #${productId} to ${updatedAvail} units`);
      }
    } catch (err) {
      try {
        await productService.updateProduct(productId, { stock: newStock });
        setProducts((prev) =>
          prev.map((p) => (p.id === productId ? { ...p, stock: newStock } : p))
        );
        showNotice('success', `Updated stock for ID #${productId} to ${newStock} units`);
      } catch (e2) {
        showNotice('error', 'Error updating stock');
      }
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
        showNotice('success', `Low stock alert set to ≤ ${updatedThreshold} units for ${prod.name}. Current stock (${prod.stock}) reached alert level — email alert triggered!`);
      } else {
        showNotice('success', `Low stock alert threshold updated to ≤ ${updatedThreshold} units`);
      }
    } catch (err) {
      showNotice('error', err.response?.data?.message || err.message || 'Failed to update low stock alert threshold');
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

  const filtered = products.filter((p) =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= (p.lowStockThreshold ?? 5)).length;
  const outOfStockCount = products.filter((p) => p.stock === 0).length;

  return (
    <div className="d-flex flex-column gap-4">
      {/* Top Header */}
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 bg-white p-4 rounded-4 border shadow-sm">
        <div>
          <h1 className="h4 fw-bolder mb-1">Inventory &amp; Stock Tracking</h1>
          <p className="text-muted small mb-0">
            Monitor warehouse counts, configure per-product low stock alert thresholds, and send automated emails.
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className="badge bg-warning-subtle text-dark border px-3 py-2 rounded-pill d-flex align-items-center gap-1">
            <AlertTriangle size={14} className="text-warning" />
            <span>{lowStockCount} Low Stock</span>
          </span>
          {outOfStockCount > 0 && (
            <span className="badge bg-danger rounded-pill px-3 py-2">
              {outOfStockCount} Out of Stock
            </span>
          )}
          <button
            type="button"
            disabled={sendingDigest}
            onClick={handleSendLowStockEmailNow}
            className="btn btn-sm btn-outline-primary rounded-pill px-3 py-2 d-flex align-items-center gap-1 fw-semibold"
          >
            <Send size={14} />
            <span>{sendingDigest ? 'Sending...' : 'Send Alert Mail'}</span>
          </button>
          <Link
            to="/admin/email-settings"
            className="btn btn-sm btn-tw-primary rounded-pill px-3 py-2 d-flex align-items-center gap-1"
          >
            <Mail size={14} />
            <span>Email Configure</span>
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className={`alert ${feedback.type === 'error' ? 'alert-danger' : 'alert-success'} py-2 px-3 small rounded-3 d-flex align-items-center gap-2`}
        >
          {feedback.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Search Input */}
      <div className="bg-white p-3 rounded-4 border shadow-sm d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
        <div className="input-group" style={{ maxWidth: '400px' }}>
          <span className="input-group-text bg-light border-end-0 rounded-start-pill">
            <Search size={16} className="text-muted" />
          </span>
          <input
            type="text"
            className="form-control form-control-sm rounded-end-pill border-start-0"
            placeholder="Search toy by name, category, or SKU..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="text-muted small d-flex align-items-center gap-1">
          <Settings size={14} />
          <span>When <strong>Current Stock &le; Low Stock Alert</strong>, an alert email is sent automatically.</span>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white rounded-4 border shadow-sm p-4">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Loading inventory...</span>
            </div>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light small text-muted text-uppercase">
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Price</th>
                  <th>Status</th>
                  <th>Current Stock</th>
                  <th>Low Stock Alert</th>
                  <th className="text-end">Quick Adjust</th>
                </tr>
              </thead>
              <tbody className="small">
                {filtered.map((prod) => {
                  const threshold = prod.lowStockThreshold ?? 5;
                  const draftVal = thresholdDrafts[prod.id] ?? threshold;
                  const isDirty = Number(draftVal) !== Number(threshold);
                  const isLow = prod.stock > 0 && prod.stock <= threshold;
                  return (
                    <tr key={prod.id}>
                      <td>
                        <div className="d-flex align-items-center gap-3">
                          <img
                            src={prod.image}
                            alt={prod.name}
                            className="rounded-3 object-fit-cover border"
                            style={{ width: '42px', height: '42px' }}
                          />
                          <div className="fw-semibold text-dark text-truncate" style={{ maxWidth: '220px' }}>
                            {prod.name}
                          </div>
                        </div>
                      </td>
                      <td className="text-muted">{prod.sku}</td>
                      <td className="fw-bold">{formatCurrency(prod.price)}</td>
                      <td>
                        {prod.stock === 0 ? (
                          <span className="badge bg-danger rounded-pill">Out of Stock</span>
                        ) : isLow ? (
                          <span className="badge bg-warning text-dark rounded-pill">Low Stock Alert</span>
                        ) : (
                          <span className="badge bg-success-subtle text-success rounded-pill">In Stock</span>
                        )}
                      </td>
                      <td>
                        <span className={`fs-6 fw-bold ${prod.stock === 0 ? 'text-danger' : isLow ? 'text-warning' : ''}`}>
                          {prod.stock}
                        </span>{' '}
                        units
                      </td>
                      <td>
                        <div className="d-inline-flex align-items-center gap-1">
                          <span className="text-muted">&le;</span>
                          <input
                            type="number"
                            min="0"
                            className="form-control form-control-sm text-center rounded-pill"
                            style={{ width: '68px' }}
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
                            className={`btn btn-sm rounded-pill px-2 ${isDirty ? 'btn-primary' : 'btn-outline-secondary'}`}
                            title="Save low stock threshold"
                          >
                            {savingThresholdId === prod.id ? '...' : <Save size={13} />}
                          </button>
                        </div>
                      </td>
                      <td className="text-end">
                        <div className="d-inline-flex align-items-center border rounded-pill bg-light p-1">
                          <button
                            type="button"
                            className="btn btn-sm btn-light rounded-circle p-1"
                            onClick={() => handleStockUpdate(prod.id, prod.stock, -5)}
                            title="Deduct 5"
                          >
                            <Minus size={14} />
                          </button>
                          <span className="px-2 fw-bold text-muted" style={{ fontSize: '0.75rem' }}>±5</span>
                          <button
                            type="button"
                            className="btn btn-sm btn-light rounded-circle p-1"
                            onClick={() => handleStockUpdate(prod.id, prod.stock, 5)}
                            title="Add 5"
                          >
                            <Plus size={14} />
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
