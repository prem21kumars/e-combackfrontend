import React, { useState, useEffect, useMemo } from 'react';
import {
  Images,
  Plus,
  Search,
  X,
  CheckCircle2,
  AlertCircle,
  Power,
  PowerOff,
  Edit3,
  Trash2,
  Sparkles,
  Tag,
  CalendarClock,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { bannerService, BANNER_THEMES, getBannerTheme } from '../../services/bannerService';
import { couponService } from '../../services/couponService';
import { productService } from '../../services/productService';
import ImageUploadField from '../../components/common/ImageUploadField';

const DEFAULT_FORM = {
  placementType: 'HERO_SLIDE',
  title: '',
  subtitle: '',
  badgeText: '',
  discountLabel: '',
  couponCode: '',
  imageUrl: 'https://images.unsplash.com/photo-1587654780291-39c9404d746b?auto=format&fit=crop&w=1000&q=80',
  ctaLabel: 'Explore Deals',
  targetUrl: '/products?specialOffer=true',
  themeColor: 'sunrise-orange',
  displayOrder: 1,
  startsAt: '',
  endsAt: '',
  active: true,
};

const FESTIVAL_PRESETS = [
  {
    label: 'Pongal Offer',
    placementType: 'SEASONAL_OFFER',
    badgeText: 'Pongal Special',
    title: 'Pongal Harvest Toy & Family Game Fest',
    subtitle: 'Celebrate harvest joy with eco-friendly wooden toys, puzzles, and family games.',
    discountLabel: 'FLAT 20% OFF',
    ctaLabel: 'Claim Pongal Deal',
    targetUrl: '/products?specialOffer=true',
    themeColor: 'sunrise-orange',
  },
  {
    label: 'New Year Sale',
    placementType: 'HERO_SLIDE',
    badgeText: 'New Year Celebration',
    title: 'Happy New Year Mega Toy Carnival',
    subtitle: 'Ring in the new year with robotics, STEM builders, and best-selling playsets.',
    discountLabel: 'Up to 25% OFF',
    ctaLabel: 'Shop New Year Deals',
    targetUrl: '/products?featured=true',
    themeColor: 'festive-purple',
  },
  {
    label: 'Weekend Flash Deal',
    placementType: 'SEASONAL_OFFER',
    badgeText: 'Flash Deal',
    title: 'Super Weekend Toy Rush',
    subtitle: 'Limited-hours price drop across building blocks, RC cars, and plush toys.',
    discountLabel: 'Save ₹300+',
    ctaLabel: 'Grab Offer',
    targetUrl: '/products?specialOffer=true',
    themeColor: 'crimson-rose',
  },
];

const toLocalDatetimeInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const toIsoOrNull = (val) => {
  if (!val || !val.trim()) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

export const AdminBannersPage = () => {
  const [banners, setBanners] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTab, setFilterTab] = useState('All');
  const [togglingId, setTogglingId] = useState(null);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(DEFAULT_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const notify = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 3500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [bannerList, couponList, catList] = await Promise.all([
        bannerService.getAllAdminBanners(),
        couponService.getAdminCoupons().catch(() => []),
        productService.getAdminCategories().catch(() => []),
      ]);
      setBanners(bannerList);
      setCoupons(couponList);
      setCategories(catList);
    } catch (err) {
      notify('error', err.response?.data?.message || err.message || 'Failed to load home banners.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const metrics = useMemo(() => {
    const total = banners.length;
    const liveHero = banners.filter((b) => b.placementType === 'HERO_SLIDE' && b.liveNow).length;
    const liveOffers = banners.filter((b) => b.placementType === 'SEASONAL_OFFER' && b.liveNow).length;
    const inactiveOrScheduled = banners.filter((b) => !b.active || !b.liveNow).length;
    return { total, liveHero, liveOffers, inactiveOrScheduled };
  }, [banners]);

  const filteredBanners = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return banners.filter((b) => {
      const matchesTab =
        filterTab === 'All' ||
        (filterTab === 'Hero Slider' && b.placementType === 'HERO_SLIDE') ||
        (filterTab === 'Seasonal Offers' && b.placementType === 'SEASONAL_OFFER') ||
        (filterTab === 'Active' && b.active) ||
        (filterTab === 'Inactive' && !b.active);
      if (!matchesTab) return false;
      if (!q) return true;
      return (
        b.title?.toLowerCase().includes(q) ||
        b.badgeText?.toLowerCase().includes(q) ||
        b.couponCode?.toLowerCase().includes(q) ||
        b.subtitle?.toLowerCase().includes(q)
      );
    });
  }, [banners, filterTab, searchTerm]);

  const openCreateModal = (placementType = 'HERO_SLIDE') => {
    setEditingId(null);
    setFormError('');
    setFormData({
      ...DEFAULT_FORM,
      placementType,
      displayOrder: banners.filter((b) => b.placementType === placementType).length + 1,
    });
    setShowModal(true);
  };

  const openEditModal = (b) => {
    setEditingId(b.id);
    setFormError('');
    setFormData({
      placementType: b.placementType || 'HERO_SLIDE',
      title: b.title || '',
      subtitle: b.subtitle || '',
      badgeText: b.badgeText || '',
      discountLabel: b.discountLabel || '',
      couponCode: b.couponCode || '',
      imageUrl: b.imageUrl || '',
      ctaLabel: b.ctaLabel || 'Shop Now',
      targetUrl: b.targetUrl || '/products',
      themeColor: b.themeColor || 'ocean-blue',
      displayOrder: b.displayOrder ?? 1,
      startsAt: toLocalDatetimeInput(b.startsAt),
      endsAt: toLocalDatetimeInput(b.endsAt),
      active: b.active !== false,
    });
    setShowModal(true);
  };

  const applyPreset = (preset) => {
    setFormData((prev) => ({
      ...prev,
      placementType: preset.placementType,
      badgeText: preset.badgeText,
      title: preset.title,
      subtitle: preset.subtitle,
      discountLabel: preset.discountLabel,
      ctaLabel: preset.ctaLabel,
      targetUrl: preset.targetUrl,
      themeColor: preset.themeColor,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setFormError('Headline title is required.');
      return;
    }
    if (!formData.imageUrl.trim()) {
      setFormError('Please upload an image or paste a valid image URL.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const payload = {
        placementType: formData.placementType,
        title: formData.title.trim(),
        subtitle: formData.subtitle.trim() || null,
        badgeText: formData.badgeText.trim() || null,
        discountLabel: formData.discountLabel.trim() || null,
        couponCode: formData.couponCode.trim() ? formData.couponCode.trim().toUpperCase() : null,
        imageUrl: formData.imageUrl.trim(),
        ctaLabel: formData.ctaLabel.trim() || 'Shop Now',
        targetUrl: formData.targetUrl.trim() || '/products',
        themeColor: formData.themeColor || 'ocean-blue',
        displayOrder: Number(formData.displayOrder) || 0,
        startsAt: toIsoOrNull(formData.startsAt),
        endsAt: toIsoOrNull(formData.endsAt),
        active: Boolean(formData.active),
      };

      if (editingId) {
        const updated = await bannerService.updateBanner(editingId, payload);
        setBanners((prev) => prev.map((b) => (b.id === editingId ? updated : b)));
        notify('success', `Updated "${updated.title}".`);
      } else {
        const created = await bannerService.createBanner(payload);
        setBanners((prev) => [...prev, created]);
        notify('success', `Created "${created.title}" on the Home Screen.`);
      }
      setShowModal(false);
    } catch (err) {
      setFormError(err.response?.data?.message || err.message || 'Could not save banner.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (b) => {
    const nextActive = !b.active;
    setTogglingId(b.id);
    try {
      const updated = await bannerService.toggleStatus(b.id, nextActive);
      setBanners((prev) => prev.map((item) => (item.id === b.id ? updated : item)));
      notify('success', `"${b.title}" is now ${nextActive ? 'Active on Home Screen' : 'Inactive'}.`);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to update banner status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (b) => {
    if (!window.confirm(`Delete "${b.title}" from Home Banners & Offers?`)) return;
    try {
      await bannerService.deleteBanner(b.id);
      setBanners((prev) => prev.filter((item) => item.id !== b.id));
      notify('success', `Deleted "${b.title}".`);
    } catch (err) {
      notify('error', err.response?.data?.message || 'Failed to delete banner.');
    }
  };

  const previewTheme = getBannerTheme(formData.themeColor);

  return (
    <div className="d-flex flex-column gap-4 pb-5">
      {/* Header Banner */}
      <div className="admin-hero-banner p-4 p-lg-4 rounded-4">
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <span className="admin-hero-chip">
                <Images size={13} />
                <span>Home Screen Merchandising</span>
              </span>
              <span className="admin-hero-chip">
                <Sparkles size={13} />
                <span>Slider &amp; Seasonal Offers</span>
              </span>
            </div>
            <h2 className="fw-bolder text-white mb-1">Home Sliders &amp; Seasonal Offers</h2>
            <p className="text-white text-opacity-75 small mb-0">
              Upload festival banners, schedule New Year &amp; Pongal promotions, link coupon codes, and control live homepage slides.
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadData}
              className="btn btn-light bg-white bg-opacity-10 border border-white border-opacity-25 text-white rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-2"
            >
              <RefreshCw size={15} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateModal('HERO_SLIDE')}
              className="btn btn-primary rounded-pill px-4 fw-bold shadow-sm d-inline-flex align-items-center gap-2"
            >
              <Plus size={17} />
              <span>Add Slide / Offer</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="row g-3">
        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-blue p-3 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.68rem', letterSpacing: '0.07em' }}>
                Total Campaigns
              </div>
              <h4 className="fw-bolder mb-0 mt-1 admin-tabular">{metrics.total}</h4>
            </div>
            <div className="admin-kpi-icon bg-primary-subtle text-primary">
              <Images size={20} />
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-indigo p-3 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.68rem', letterSpacing: '0.07em' }}>
                Live Hero Slides
              </div>
              <h4 className="fw-bolder mb-0 mt-1 admin-tabular text-primary">{metrics.liveHero}</h4>
            </div>
            <div className="admin-kpi-icon" style={{ backgroundColor: '#eef2ff', color: '#4f46e5' }}>
              <Sparkles size={20} />
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-emerald p-3 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.68rem', letterSpacing: '0.07em' }}>
                Live Seasonal Offers
              </div>
              <h4 className="fw-bolder mb-0 mt-1 admin-tabular text-success">{metrics.liveOffers}</h4>
            </div>
            <div className="admin-kpi-icon bg-success-subtle text-success">
              <Tag size={20} />
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-amber p-3 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.68rem', letterSpacing: '0.07em' }}>
                Inactive / Scheduled
              </div>
              <h4 className="fw-bolder mb-0 mt-1 admin-tabular text-warning">{metrics.inactiveOrScheduled}</h4>
            </div>
            <div className="admin-kpi-icon bg-warning-subtle text-warning">
              <CalendarClock size={20} />
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`alert ${feedback.type === 'error' ? 'alert-danger' : 'alert-success'} py-2 px-3 small rounded-3 d-flex align-items-center gap-2 mb-0`}
        >
          {feedback.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span className="fw-semibold">{feedback.text}</span>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="admin-card p-3">
        <div className="d-flex flex-column flex-xl-row align-items-xl-center justify-content-between gap-3">
          <div className="admin-search-box flex-grow-1" style={{ maxWidth: '380px' }}>
            <Search size={16} className="admin-search-icon" />
            <input
              type="text"
              className="form-control admin-search-input"
              placeholder="Search slides or offers by title, festival, or coupon..."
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

          <div className="admin-segment" role="group" aria-label="Filter home banners">
            {['All', 'Hero Slider', 'Seasonal Offers', 'Active', 'Inactive'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterTab(tab)}
                className={`admin-segment-btn ${filterTab === tab ? 'active' : ''}`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Banners Table */}
      <div className="admin-card overflow-hidden">
        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                <th>Banner / Slide</th>
                <th>Placement</th>
                <th>Offer &amp; Coupon</th>
                <th>Order</th>
                <th>Status</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-5 text-muted small">
                    Loading home sliders &amp; seasonal promotions...
                  </td>
                </tr>
              ) : filteredBanners.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-5 text-muted small">
                    No matching banners or offers found. Click <strong>Add Slide / Offer</strong> to publish one.
                  </td>
                </tr>
              ) : (
                filteredBanners.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div className="d-flex align-items-center gap-3">
                        <img
                          src={b.imageUrl}
                          alt={b.title}
                          className="rounded-3 object-fit-cover border flex-shrink-0"
                          style={{ width: '76px', height: '50px' }}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div className="fw-bold text-dark text-truncate" style={{ maxWidth: '300px' }}>
                            {b.title}
                          </div>
                          <div className="small text-muted text-truncate" style={{ maxWidth: '300px' }}>
                            {b.badgeText || b.subtitle || 'No badge'}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="text-nowrap">
                      <span
                        className={`badge rounded-pill px-2 py-1 ${
                          b.placementType === 'HERO_SLIDE'
                            ? 'bg-primary-subtle text-primary border border-primary-subtle'
                            : 'bg-warning-subtle text-warning-emphasis border border-warning-subtle'
                        }`}
                      >
                        {b.placementType === 'HERO_SLIDE' ? 'Hero Slider' : 'Seasonal Offer'}
                      </span>
                    </td>

                    <td className="text-nowrap">
                      <div className="d-flex flex-column gap-1">
                        {b.discountLabel && (
                          <span className="fw-bold small text-dark">{b.discountLabel}</span>
                        )}
                        {b.couponCode ? (
                          <span className="badge bg-light text-dark border rounded-pill align-self-start">
                            {b.couponCode}
                          </span>
                        ) : (
                          <span className="small text-muted">—</span>
                        )}
                      </div>
                    </td>

                    <td className="admin-tabular fw-bold">#{b.displayOrder}</td>

                    <td className="text-nowrap">
                      <span
                        className={`admin-status-pill ${
                          b.liveNow
                            ? 'admin-status-delivered'
                            : b.active
                            ? 'admin-status-processing'
                            : 'admin-status-cancelled'
                        }`}
                      >
                        <span className="admin-status-dot" />
                        {b.liveNow ? 'Live' : b.active ? 'Scheduled' : 'Inactive'}
                      </span>
                    </td>

                    <td className="text-end text-nowrap">
                      <div className="d-inline-flex align-items-center gap-1">
                        <button
                          type="button"
                          disabled={togglingId === b.id}
                          onClick={() => handleToggleStatus(b)}
                          className={`admin-icon-btn ${b.active ? 'admin-icon-btn-danger' : 'admin-icon-btn-primary'}`}
                          title={b.active ? 'Deactivate Banner' : 'Activate Banner'}
                        >
                          {b.active ? <PowerOff size={15} /> : <Power size={15} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(b)}
                          className="admin-icon-btn admin-icon-btn-primary"
                          title="Edit Slide / Offer"
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(b)}
                          className="admin-icon-btn admin-icon-btn-danger"
                          title="Delete Banner"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Banner Modal */}
      {showModal && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)', zIndex: 1060 }}
        >
          <div className="modal-dialog modal-lg modal-dialog-scrollable modal-dialog-centered">
            <div className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header border-bottom px-4 py-3">
                <div>
                  <h5 className="modal-title fw-bolder mb-0">
                    {editingId ? 'Edit Home Slide / Offer' : 'Create Home Slide / Seasonal Offer'}
                  </h5>
                  <small className="text-muted">
                    Upload a banner image, choose seasonal preset, link a coupon code, and publish to Home Screen.
                  </small>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowModal(false)}
                  aria-label="Close modal"
                />
              </div>

              <form onSubmit={handleSave} className="modal-body px-4 py-3 d-flex flex-column gap-3">
                {/* Quick Festival Presets */}
                <div>
                  <div className="small fw-bold text-muted mb-2">Quick Seasonal Presets:</div>
                  <div className="d-flex flex-wrap gap-2">
                    {FESTIVAL_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className="btn btn-outline-primary btn-sm rounded-pill px-3 fw-semibold"
                      >
                        + {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {formError && (
                  <div className="alert alert-danger py-2 px-3 small rounded-3 mb-0">
                    {formError}
                  </div>
                )}

                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label small fw-bold text-muted">Placement Section *</label>
                    <select
                      className="form-select rounded-3"
                      value={formData.placementType}
                      onChange={(e) => setFormData({ ...formData, placementType: e.target.value })}
                    >
                      <option value="HERO_SLIDE">Top Hero Image Slider</option>
                      <option value="SEASONAL_OFFER">Seasonal Offer &amp; Festival Cards</option>
                    </select>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label small fw-bold text-muted">Visual Theme Preset</label>
                    <select
                      className="form-select rounded-3"
                      value={formData.themeColor}
                      onChange={(e) => setFormData({ ...formData, themeColor: e.target.value })}
                    >
                      {Object.entries(BANNER_THEMES).map(([key, t]) => (
                        <option key={key} value={key}>{t.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="col-md-8">
                    <label className="form-label small fw-bold text-muted">Headline Title *</label>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      className="form-control rounded-3"
                      placeholder="e.g. Pongal Harvest Toy Fest"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    />
                  </div>

                  <div className="col-md-4">
                    <label className="form-label small fw-bold text-muted">Festival / Ribbon Badge</label>
                    <input
                      type="text"
                      maxLength={80}
                      className="form-control rounded-3"
                      placeholder="e.g. Pongal Special"
                      value={formData.badgeText}
                      onChange={(e) => setFormData({ ...formData, badgeText: e.target.value })}
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label small fw-bold text-muted">Subtitle / Promotion Description</label>
                    <textarea
                      rows={2}
                      maxLength={450}
                      className="form-control rounded-3"
                      placeholder="Describe the seasonal promotion or highlighted toys..."
                      value={formData.subtitle}
                      onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label small fw-bold text-muted">Discount Tag</label>
                    <input
                      type="text"
                      maxLength={80}
                      className="form-control rounded-3"
                      placeholder="e.g. Up to 30% OFF"
                      value={formData.discountLabel}
                      onChange={(e) => setFormData({ ...formData, discountLabel: e.target.value })}
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label small fw-bold text-muted">Linked Coupon Code (Optional)</label>
                    <div className="input-group">
                      <input
                        type="text"
                        maxLength={50}
                        className="form-control"
                        placeholder="e.g. TOYJOY10"
                        value={formData.couponCode}
                        onChange={(e) => setFormData({ ...formData, couponCode: e.target.value.toUpperCase() })}
                      />
                      {coupons.length > 0 && (
                        <select
                          className="form-select"
                          style={{ maxWidth: '150px' }}
                          value=""
                          onChange={(e) => {
                            if (e.target.value) {
                              setFormData({ ...formData, couponCode: e.target.value });
                            }
                          }}
                        >
                          <option value="">Pick Coupon...</option>
                          {coupons.map((c) => (
                            <option key={c.id} value={c.code}>
                              {c.code}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  <div className="col-12">
                    <ImageUploadField
                      label="Banner Image (Upload or URL) *"
                      folder="banners"
                      value={formData.imageUrl}
                      onChange={(url) => setFormData({ ...formData, imageUrl: url })}
                      previewHeight="170px"
                    />
                  </div>

                  <div className="col-md-5">
                    <label className="form-label small fw-bold text-muted">Button Label</label>
                    <input
                      type="text"
                      maxLength={80}
                      className="form-control rounded-3"
                      placeholder="Shop Now"
                      value={formData.ctaLabel}
                      onChange={(e) => setFormData({ ...formData, ctaLabel: e.target.value })}
                    />
                  </div>

                  <div className="col-md-7">
                    <label className="form-label small fw-bold text-muted">Click Destination Route</label>
                    <div className="input-group">
                      <input
                        type="text"
                        maxLength={300}
                        className="form-control"
                        placeholder="/products?specialOffer=true"
                        value={formData.targetUrl}
                        onChange={(e) => setFormData({ ...formData, targetUrl: e.target.value })}
                      />
                      <select
                        className="form-select"
                        style={{ maxWidth: '160px' }}
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            setFormData({ ...formData, targetUrl: e.target.value });
                          }
                        }}
                      >
                        <option value="">Quick Route...</option>
                        <option value="/products">All Toys</option>
                        <option value="/products?specialOffer=true">Hot Deals</option>
                        <option value="/products?isNewArrival=true">New Arrivals</option>
                        <option value="/products?featured=true">Featured Toys</option>
                        {categories.map((cat) => (
                          <option key={cat.id || cat.slug} value={`/categories/${cat.slug}`}>
                            Category: {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="col-md-4">
                    <label className="form-label small fw-bold text-muted">Display Order</label>
                    <input
                      type="number"
                      min={0}
                      className="form-control rounded-3"
                      value={formData.displayOrder}
                      onChange={(e) => setFormData({ ...formData, displayOrder: e.target.value })}
                    />
                  </div>

                  <div className="col-md-4">
                    <label className="form-label small fw-bold text-muted">Starts At (Optional)</label>
                    <input
                      type="datetime-local"
                      className="form-control rounded-3"
                      value={formData.startsAt}
                      onChange={(e) => setFormData({ ...formData, startsAt: e.target.value })}
                    />
                  </div>

                  <div className="col-md-4">
                    <label className="form-label small fw-bold text-muted">Ends At (Optional)</label>
                    <input
                      type="datetime-local"
                      className="form-control rounded-3"
                      value={formData.endsAt}
                      onChange={(e) => setFormData({ ...formData, endsAt: e.target.value })}
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-check d-flex align-items-center gap-2">
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={formData.active}
                        onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                      />
                      <span className="fw-semibold small text-dark">
                        Active (Visible on Storefront Home Screen within schedule)
                      </span>
                    </label>
                  </div>
                </div>

                {/* Live Mini Preview */}
                <div
                  className="p-3 rounded-4 border text-white d-flex flex-wrap align-items-center justify-content-between gap-3"
                  style={{ background: previewTheme.cardGradient }}
                >
                  <div>
                    <div className="d-flex align-items-center gap-2 mb-1">
                      {formData.badgeText && (
                        <span className="badge bg-white text-dark rounded-pill">{formData.badgeText}</span>
                      )}
                      {formData.discountLabel && (
                        <span className="badge bg-warning text-dark rounded-pill">{formData.discountLabel}</span>
                      )}
                    </div>
                    <div className="fw-bolder">{formData.title || 'Preview Headline'}</div>
                    <div className="small text-white text-opacity-75">
                      {formData.couponCode ? `Coupon: ${formData.couponCode} · ` : ''}
                      Links to {formData.targetUrl || '/products'}
                    </div>
                  </div>
                  <span className="btn btn-light btn-sm rounded-pill fw-bold d-inline-flex align-items-center gap-1">
                    <span>{formData.ctaLabel || 'Shop Now'}</span>
                    <ExternalLink size={12} />
                  </span>
                </div>

                <div className="d-flex justify-content-end gap-2 pt-2 border-top">
                  <button
                    type="button"
                    className="btn btn-light rounded-pill px-4 fw-semibold"
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="btn btn-primary rounded-pill px-4 fw-bold"
                  >
                    {saving ? 'Saving...' : editingId ? 'Update Banner' : 'Publish to Home'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminBannersPage;
