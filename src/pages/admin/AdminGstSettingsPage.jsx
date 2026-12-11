import React, { useState, useEffect } from 'react';
import { Percent, Save, CheckCircle2, AlertCircle, ShoppingCart, Calculator, Sparkles } from 'lucide-react';
import { gstService } from '../../services/gstService';
import { useCart } from '../../context/CartContext';
import { formatCurrency } from '../../utils/formatters';

export const AdminGstSettingsPage = () => {
  const { updateLocalGstSettings } = useCart();

  const [formData, setFormData] = useState({
    enabled: true,
    gstPercentage: '5',
    gstLabel: 'GST',
    applyToAllProducts: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    gstService.getGstSettings()
      .then((data) => {
        if (data) {
          setFormData({
            enabled: data.enabled !== false,
            gstPercentage: String(data.gstPercentage ?? 5),
            gstLabel: data.gstLabel || 'GST',
            applyToAllProducts: data.applyToAllProducts !== false,
          });
        }
      })
      .catch((err) => {
        console.warn('Could not load GST settings:', err);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const pct = Number(formData.gstPercentage);
    if (Number.isNaN(pct) || pct < 0 || pct > 100) {
      setFeedback({ type: 'error', text: 'GST percentage must be between 0% and 100%.' });
      return;
    }

    setSaving(true);
    try {
      const saved = await gstService.updateGstSettings({
        enabled: formData.enabled,
        gstPercentage: pct,
        gstLabel: formData.gstLabel.trim() || 'GST',
        applyToAllProducts: formData.applyToAllProducts,
      });
      if (updateLocalGstSettings) {
        updateLocalGstSettings(saved);
      }
      setFormData({
        enabled: saved.enabled !== false,
        gstPercentage: String(saved.gstPercentage ?? pct),
        gstLabel: saved.gstLabel || 'GST',
        applyToAllProducts: saved.applyToAllProducts !== false,
      });
      setFeedback({
        type: 'success',
        text: `GST updated to ${saved.enabled ? `${saved.gstPercentage}%` : 'Disabled (0%)'}! Automatically applied to all products, Cart, and Checkout.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Failed to save GST settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const sampleBase = 1000;
  const effectivePct = formData.enabled ? Number(formData.gstPercentage || 0) : 0;
  const sampleGst = Math.round((sampleBase * effectivePct) / 100);
  const sampleTotal = sampleBase + sampleGst;

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  return (
    <div className="d-flex flex-column gap-4">
      {/* Header */}
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 bg-white p-4 rounded-4 border shadow-sm">
        <div>
          <div className="d-flex align-items-center gap-2 mb-1">
            <Percent size={22} className="text-primary" />
            <h1 className="h4 fw-bolder mb-0">GST &amp; Tax Settings</h1>
          </div>
          <p className="text-muted small mb-0">
            Configure store-wide GST percentage. Changes automatically reflect across all products, Cart, Checkout, and Reports.
          </p>
        </div>

        <span className={`badge rounded-pill px-3 py-2 ${formData.enabled ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary'}`}>
          {formData.enabled ? `Active: ${formData.gstPercentage || 0}% ${formData.gstLabel || 'GST'}` : 'GST Disabled'}
        </span>
      </div>

      {feedback && (
        <div
          className={`alert ${feedback.type === 'error' ? 'alert-danger' : 'alert-success'} py-3 px-4 rounded-4 d-flex align-items-center gap-2 mb-0`}
        >
          {feedback.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          <span className="small fw-semibold">{feedback.text}</span>
        </div>
      )}

      <div className="row g-4">
        {/* Left: Settings Form */}
        <div className="col-lg-8">
          <form onSubmit={handleSave} className="bg-white rounded-4 border shadow-sm p-4">
            {/* Enable Switch */}
            <div className="p-3 rounded-4 bg-light border mb-4 d-flex align-items-center justify-content-between gap-3">
              <div>
                <div className="fw-bold small text-dark">Enable Automatic GST Calculation</div>
                <div className="text-muted small">
                  Automatically compute and display GST on all products, shopping cart, and customer checkout totals.
                </div>
              </div>
              <div className="form-check form-switch fs-4 mb-0">
                <input
                  className="form-check-input"
                  type="checkbox"
                  role="switch"
                  id="gstEnabled"
                  checked={formData.enabled}
                  onChange={(e) => setFormData({ ...formData, enabled: e.target.checked })}
                />
              </div>
            </div>

            <div className="row g-3 mb-4">
              <div className="col-md-6">
                <label className="form-label small fw-bold text-dark">GST Rate (%) *</label>
                <div className="input-group">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    className="form-control rounded-start-pill"
                    placeholder="e.g. 18"
                    value={formData.gstPercentage}
                    onChange={(e) => setFormData({ ...formData, gstPercentage: e.target.value })}
                    required
                  />
                  <span className="input-group-text rounded-end-pill bg-light fw-bold">%</span>
                </div>
                <div className="d-flex flex-wrap gap-1 mt-2">
                  {[0, 5, 12, 18, 28].map((slab) => (
                    <button
                      key={slab}
                      type="button"
                      className={`btn btn-sm rounded-pill px-3 ${Number(formData.gstPercentage) === slab ? 'btn-primary' : 'btn-outline-secondary'}`}
                      onClick={() => setFormData({ ...formData, gstPercentage: String(slab) })}
                    >
                      {slab}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-bold text-dark">Tax Display Label</label>
                <input
                  type="text"
                  className="form-control rounded-pill"
                  placeholder="GST"
                  value={formData.gstLabel}
                  onChange={(e) => setFormData({ ...formData, gstLabel: e.target.value })}
                />
                <small className="text-muted d-block mt-1" style={{ fontSize: '0.75rem' }}>
                  Displayed on products and Cart summary (e.g. &ldquo;GST (18%)&rdquo;).
                </small>
              </div>

              <div className="col-12">
                <div className="form-check p-3 rounded-3 bg-light border ps-5">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="applyAllProducts"
                    checked={formData.applyToAllProducts}
                    onChange={(e) => setFormData({ ...formData, applyToAllProducts: e.target.checked })}
                  />
                  <label className="form-check-label small fw-semibold text-dark" htmlFor="applyAllProducts">
                    Automatically show GST badge &amp; breakdown on all storefront products and Cart page
                  </label>
                </div>
              </div>
            </div>

            <div className="d-flex justify-content-end pt-3 border-top">
              <button
                type="submit"
                disabled={saving}
                className="btn btn-tw-primary rounded-pill px-4 py-2 d-flex align-items-center gap-2 fw-bold"
              >
                <Save size={16} />
                <span>{saving ? 'Saving GST Settings...' : 'Save GST Settings'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right: Live Cart Calculation Preview */}
        <div className="col-lg-4">
          <div className="bg-white rounded-4 border shadow-sm p-4">
            <h6 className="fw-bold mb-3 d-flex align-items-center gap-2">
              <Calculator size={18} className="text-primary" />
              <span>Live Cart Preview</span>
            </h6>
            <p className="text-muted small mb-3">
              Example calculation for a toy priced at {formatCurrency(sampleBase)}:
            </p>

            <div className="p-3 rounded-4 bg-light border d-flex flex-column gap-2 small">
              <div className="d-flex justify-content-between text-muted">
                <span>Product Subtotal</span>
                <span>{formatCurrency(sampleBase)}</span>
              </div>
              <div className="d-flex justify-content-between text-dark fw-semibold">
                <span>{formData.gstLabel || 'GST'} ({effectivePct}%)</span>
                <span>+ {formatCurrency(sampleGst)}</span>
              </div>
              <div className="d-flex justify-content-between fw-bold fs-6 pt-2 border-top text-primary">
                <span>Cart Total</span>
                <span>{formatCurrency(sampleTotal)}</span>
              </div>
            </div>

            <div className="mt-3 p-3 rounded-3 bg-primary-subtle bg-opacity-10 small text-dark d-flex align-items-start gap-2">
              <ShoppingCart size={16} className="text-primary flex-shrink-0 mt-1" />
              <span>
                Saving here immediately updates all product cards, product detail pages, Shopping Cart, and Checkout orders.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminGstSettingsPage;
