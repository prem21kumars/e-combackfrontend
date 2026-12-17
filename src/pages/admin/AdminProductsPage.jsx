import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Package,
  X,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Tag,
  Star,
  Layers,
  Download,
  Power,
  PowerOff,
  AlertCircle,
} from 'lucide-react';
import { productService } from '../../services/productService';
import { CATEGORIES } from '../../data/categories';
import { formatCurrency, calculateDiscountedPrice } from '../../utils/formatters';
import { exportToCsv } from '../../utils/reportExport';

export const AdminProductsPage = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('All');
  const [ageFilter, setAgeFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchCatalog = useCallback(async () => {
    const [prodsRes, catsRes] = await Promise.allSettled([
      productService.getAdminProducts(),
      productService.getAdminCategories(),
    ]);
    if (prodsRes.status === 'fulfilled' && Array.isArray(prodsRes.value)) {
      setProducts(prodsRes.value);
    }
    if (catsRes.status === 'fulfilled' && Array.isArray(catsRes.value) && catsRes.value.length > 0) {
      setCategories(catsRes.value);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await fetchCatalog();
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchCatalog]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setErrorMsg('');
    try {
      await fetchCatalog();
    } catch (err) {
      console.error(err);
    } finally {
      setRefreshing(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg('');
    try {
      await productService.deleteProduct(deleteTarget.id);
      setDeleteTarget(null);
      await fetchCatalog();
    } catch (err) {
      setErrorMsg(err?.message || 'Error deleting product');
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleProductStatus = async (prod) => {
    const nextActive = prod.isActive === false;
    setTogglingId(prod.id);
    setErrorMsg('');
    setFeedback(null);
    try {
      await productService.toggleProductStatus(prod.id, nextActive);
      setProducts((prev) =>
        prev.map((item) =>
          item.id === prod.id ? { ...item, isActive: nextActive, status: nextActive ? 'PUBLISHED' : 'DRAFT' } : item
        )
      );
      setFeedback({
        type: 'success',
        text: nextActive
          ? `"${prod.name}" is now Active (Published).`
          : `"${prod.name}" is now Inactive (Checkout blocked for this item).`,
      });
      setTimeout(() => setFeedback(null), 3500);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || err.message || 'Failed to update product status');
    } finally {
      setTogglingId(null);
    }
  };

  const metrics = useMemo(() => {
    const activeCount = products.filter((p) => p.isActive !== false && p.categoryActive !== false).length;
    const inactiveCount = products.filter((p) => p.isActive === false || p.categoryActive === false).length;
    const inStockHealthy = products.filter((p) => p.stock > (p.lowStockThreshold ?? 5)).length;
    const lowOrOut = products.filter((p) => p.stock <= (p.lowStockThreshold ?? 5)).length;
    const onSale = products.filter((p) => Number(p.discountPercentage || 0) > 0).length;
    return {
      total: products.length,
      activeCount,
      inactiveCount,
      inStockHealthy,
      lowOrOut,
      onSale,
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

      const matchesAge = ageFilter === 'all' || p.ageGroup === ageFilter;

      let matchesTag = true;
      if (tagFilter === 'Featured') matchesTag = Boolean(p.isFeatured);
      else if (tagFilter === 'New') matchesTag = Boolean(p.isNewArrival);
      else if (tagFilter === 'Special') matchesTag = Boolean(p.isSpecialOffer);

      const threshold = Number(p.lowStockThreshold ?? 5);
      const isProdInactive = p.isActive === false || p.categoryActive === false;
      let matchesStatus = true;
      if (statusFilter === 'Active') matchesStatus = !isProdInactive;
      else if (statusFilter === 'Inactive') matchesStatus = isProdInactive;
      else if (statusFilter === 'In Stock') matchesStatus = Number(p.stock) > threshold;
      else if (statusFilter === 'Low Stock') matchesStatus = Number(p.stock) > 0 && Number(p.stock) <= threshold;
      else if (statusFilter === 'Out of Stock') matchesStatus = Number(p.stock) === 0;
      else if (statusFilter === 'On Sale') matchesStatus = Number(p.discountPercentage || 0) > 0;

      return matchesSearch && matchesCat && matchesAge && matchesTag && matchesStatus;
    });
  }, [products, searchTerm, categoryFilter, ageFilter, tagFilter, statusFilter]);

  const handleExportProductsCsv = () => {
    const headers = ['SKU', 'Product Name', 'Category', 'Age Group', 'MRP', 'Discount %', 'Selling Price', 'Stock', 'Rating'];
    const rows = filtered.map((p) => {
      const sell = Number(p.discountPercentage || 0) > 0 ? calculateDiscountedPrice(p.price, p.discountPercentage) : p.price;
      return [p.sku, p.name, p.category, p.ageGroup, p.price, p.discountPercentage || 0, sell, p.stock, p.rating];
    });
    exportToCsv(`ootoys-products-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  return (
    <div className="d-flex flex-column gap-4 pb-4">
      {/* Executive Hero Header */}
      <section className="admin-hero-banner p-4">
        <div className="row align-items-center g-3 position-relative" style={{ zIndex: 1 }}>
          <div className="col-lg-7">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <span className="admin-hero-chip">
                <Package size={12} />
                Catalog Management
              </span>
              <span className="admin-hero-chip">
                <Layers size={12} />
                {categories.length} Categories
              </span>
            </div>
            <h2 className="fw-bolder mb-1" style={{ fontSize: '1.55rem', letterSpacing: '-0.01em' }}>
              Product Catalog
            </h2>
            <p className="mb-0 text-white-50 small" style={{ maxWidth: '580px' }}>
              Browse, search, edit pricing &amp; discounts, and manage warehouse stock across{' '}
              <strong className="text-white">{products.length} catalog toys</strong>.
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
              onClick={handleExportProductsCsv}
              className="btn btn-sm admin-glass-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2"
            >
              <Download size={15} />
              <span>Export CSV</span>
            </button>
            <Link
              to="/admin/products/new"
              className="btn btn-sm admin-cta-btn rounded-pill px-4 py-2 d-inline-flex align-items-center gap-2"
            >
              <Plus size={16} />
              <span>Add New Toy</span>
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Summary Strip */}
      <div className="row g-3">
        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-blue p-3 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.68rem', letterSpacing: '0.07em' }}>
                Total / Active Toys
              </div>
              <h4 className="fw-bolder mb-0 mt-1 admin-tabular">
                {metrics.total}{' '}
                <span className="small fw-semibold text-muted">({metrics.inactiveCount} inactive)</span>
              </h4>
            </div>
            <div className="admin-kpi-icon bg-primary-subtle text-primary">
              <Package size={20} />
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-emerald p-3 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.68rem', letterSpacing: '0.07em' }}>
                Healthy Stock
              </div>
              <h4 className="fw-bolder mb-0 mt-1 admin-tabular text-success">{metrics.inStockHealthy}</h4>
            </div>
            <div className="admin-kpi-icon bg-success-subtle text-success">
              <CheckCircle2 size={20} />
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-amber p-3 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.68rem', letterSpacing: '0.07em' }}>
                Low / Out of Stock
              </div>
              <h4 className="fw-bolder mb-0 mt-1 admin-tabular text-warning">{metrics.lowOrOut}</h4>
            </div>
            <div className="admin-kpi-icon bg-warning-subtle text-warning">
              <AlertTriangle size={20} />
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-indigo p-3 h-100 d-flex align-items-center justify-content-between">
            <div>
              <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.68rem', letterSpacing: '0.07em' }}>
                Active Discounts
              </div>
              <h4 className="fw-bolder mb-0 mt-1 admin-tabular" style={{ color: '#4f46e5' }}>{metrics.onSale}</h4>
            </div>
            <div className="admin-kpi-icon" style={{ backgroundColor: '#eef2ff', color: '#4f46e5' }}>
              <Tag size={20} />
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

      {errorMsg && (
        <div className="alert alert-danger py-2 px-3 small rounded-3 d-flex align-items-center justify-content-between mb-0">
          <span>{errorMsg}</span>
          <button type="button" className="btn-close btn-sm" onClick={() => setErrorMsg('')} aria-label="Close" />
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
              placeholder="Search toy by name, SKU, or category..."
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
            <div className="admin-segment" role="group" aria-label="Filter stock status">
              {['All', 'Active', 'Inactive', 'In Stock', 'Low Stock', 'Out of Stock', 'On Sale'].map((tab) => (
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
              value={ageFilter}
              onChange={(e) => setAgeFilter(e.target.value)}
              style={{ width: '130px', height: '38px', fontSize: '0.84rem', fontWeight: 600 }}
              aria-label="Filter by age group"
            >
              <option value="all">All Ages</option>
              <option value="0-2">0-2 Years</option>
              <option value="3-5">3-5 Years</option>
              <option value="6-8">6-8 Years</option>
              <option value="9+">9+ Years</option>
            </select>

            <select
              className="form-select form-select-sm rounded-pill border"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              style={{ width: '140px', height: '38px', fontSize: '0.84rem', fontWeight: 600 }}
              aria-label="Filter by badge tag"
            >
              <option value="all">All Badges</option>
              <option value="Featured">Featured</option>
              <option value="New">New Arrival</option>
              <option value="Special">Special Offer</option>
            </select>

            <select
              className="form-select form-select-sm rounded-pill border"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              style={{ width: '180px', height: '38px', fontSize: '0.84rem', fontWeight: 600 }}
              aria-label="Filter by category"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id || cat.backendId || cat.name} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Products Data Table */}
      <div className="admin-card p-3 p-xl-4">
        <div className="d-flex align-items-center justify-content-between pb-3 border-bottom mb-3">
          <div className="d-flex align-items-center gap-2">
            <h5 className="fw-bolder mb-0">Catalog Directory</h5>
            <span className="badge bg-primary-subtle text-primary rounded-pill admin-tabular">
              {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
            </span>
          </div>
          {(searchTerm || categoryFilter !== 'all' || ageFilter !== 'all' || tagFilter !== 'all' || statusFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setCategoryFilter('all');
                setAgeFilter('all');
                setTagFilter('all');
                setStatusFilter('All');
              }}
              className="btn btn-light btn-sm border rounded-pill px-3 fw-semibold"
            >
              Clear Filters
            </button>
          )}
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary mb-2" role="status">
              <span className="visually-hidden">Loading products...</span>
            </div>
            <p className="text-muted small mb-0">Loading toy catalog...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-5">
            <div className="rounded-circle bg-light d-inline-flex p-3 mb-3 text-muted">
              <Package size={32} />
            </div>
            <h6 className="fw-bold mb-1">No products matched your filters</h6>
            <p className="text-muted small mb-3">Try clearing your search query or switching category filters.</p>
            <Link to="/admin/products/new" className="btn btn-sm btn-primary rounded-pill px-4">
              + Add New Toy
            </Link>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table admin-table align-middle mb-0">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Pricing</th>
                  <th>Status</th>
                  <th>Stock</th>
                  <th>Rating</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody className="small">
                {filtered.map((prod) => {
                  const threshold = Number(prod.lowStockThreshold ?? 5);
                  const stockVal = Number(prod.stock ?? 0);
                  const isOut = stockVal === 0;
                  const isLow = stockVal > 0 && stockVal <= threshold;
                  const hasDiscount = Number(prod.discountPercentage || 0) > 0;
                  const finalPrice = hasDiscount
                    ? calculateDiscountedPrice(prod.price, prod.discountPercentage)
                    : prod.price;
                  const isProdActive = prod.isActive !== false;
                  const isCatActive = prod.categoryActive !== false;
                  const isToggling = togglingId === prod.id;

                  return (
                    <tr key={prod.id} className={!isProdActive ? 'opacity-75' : undefined}>
                      <td>
                        <div className="d-flex align-items-center gap-3">
                          <img
                            src={prod.image}
                            alt={prod.name}
                            className="rounded-3 object-fit-cover border flex-shrink-0 shadow-xs"
                            style={{ width: '50px', height: '50px' }}
                          />
                          <div className="min-w-0">
                            <div className="fw-bold text-dark text-truncate" style={{ maxWidth: '240px' }}>
                              {prod.name}
                            </div>
                            <div className="d-flex flex-wrap align-items-center gap-2 mt-1">
                              <span className="text-muted admin-tabular" style={{ fontSize: '0.72rem' }}>
                                {prod.sku}
                              </span>
                              <span className="badge bg-light text-secondary border rounded-pill" style={{ fontSize: '0.68rem' }}>
                                Age {prod.ageGroup}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className="badge bg-light text-dark border rounded-pill px-2 py-1 fw-semibold">
                          {prod.category}
                        </span>
                      </td>

                      <td className="admin-tabular text-nowrap">
                        <div className="d-flex align-items-center gap-2">
                          <span className="fw-bolder text-dark">{formatCurrency(finalPrice)}</span>
                          {hasDiscount && (
                            <span
                              className="badge rounded-pill"
                              style={{ backgroundColor: '#ffe4e6', color: '#be123c', fontSize: '0.68rem' }}
                            >
                              {prod.discountPercentage}% OFF
                            </span>
                          )}
                        </div>
                        {hasDiscount && (
                          <div className="text-muted text-decoration-line-through" style={{ fontSize: '0.72rem' }}>
                            MRP {formatCurrency(prod.price)}
                          </div>
                        )}
                      </td>

                      <td className="text-nowrap">
                        <div className="d-flex flex-column gap-1">
                          <span
                            className={`admin-status-pill ${
                              isProdActive && isCatActive ? 'admin-status-delivered' : 'admin-status-cancelled'
                            }`}
                          >
                            <span className="admin-status-dot" />
                            {!isProdActive ? 'Inactive' : !isCatActive ? 'Cat. Inactive' : 'Active'}
                          </span>
                        </div>
                      </td>

                      <td className="text-nowrap">
                        <span
                          className={`admin-status-pill ${
                            isOut
                              ? 'admin-status-cancelled'
                              : isLow
                              ? 'admin-status-processing'
                              : 'admin-status-delivered'
                          }`}
                        >
                          <span className="admin-status-dot" />
                          <span className="admin-tabular">{stockVal} units</span>
                        </span>
                      </td>

                      <td className="admin-tabular text-nowrap">
                        <span className="badge bg-warning-subtle text-dark border border-warning-subtle rounded-pill px-2 py-1 d-inline-flex align-items-center gap-1">
                          <Star size={12} className="text-warning fill-warning" />
                          {prod.rating}
                        </span>
                      </td>

                      <td className="text-end text-nowrap">
                        <div className="d-inline-flex align-items-center gap-1">
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => handleToggleProductStatus(prod)}
                            className={`admin-icon-btn ${isProdActive ? 'admin-icon-btn-danger' : 'admin-icon-btn-primary'}`}
                            title={isProdActive ? 'Set Inactive (Out of Stock)' : 'Set Active (Publish)'}
                          >
                            {isProdActive ? <PowerOff size={15} /> : <Power size={15} />}
                          </button>
                          <Link
                            to={`/products/${prod.id}`}
                            target="_blank"
                            className="admin-icon-btn"
                            title="Preview on storefront"
                          >
                            <ExternalLink size={15} />
                          </Link>
                          <Link
                            to={`/admin/products/${prod.id}/edit`}
                            className="admin-icon-btn admin-icon-btn-primary"
                            title="Edit product"
                          >
                            <Edit size={15} />
                          </Link>
                          <button
                            type="button"
                            className="admin-icon-btn admin-icon-btn-danger"
                            onClick={() => setDeleteTarget(prod)}
                            title="Delete product"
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

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <>
          <div className="mobile-nav-overlay" onClick={() => !deleting && setDeleteTarget(null)} />
          <div
            className="position-fixed top-50 start-50 translate-middle bg-white rounded-4 p-4 shadow-lg border"
            style={{ width: '92%', maxWidth: '430px', zIndex: 1100 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="deleteProductTitle"
          >
            <div className="d-flex align-items-center gap-3 mb-3">
              <div className="admin-kpi-icon bg-danger-subtle text-danger">
                <Trash2 size={20} />
              </div>
              <div>
                <h5 id="deleteProductTitle" className="fw-bolder mb-0">
                  Delete Product?
                </h5>
                <span className="text-muted small">This action removes the toy from storefront listings.</span>
              </div>
            </div>

            <div className="p-3 rounded-3 bg-light border mb-4 d-flex align-items-center gap-3">
              <img
                src={deleteTarget.image}
                alt={deleteTarget.name}
                className="rounded-2 object-fit-cover border"
                style={{ width: '44px', height: '44px' }}
              />
              <div className="min-w-0">
                <div className="fw-bold small text-dark text-truncate">{deleteTarget.name}</div>
                <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                  {deleteTarget.sku} · {formatCurrency(deleteTarget.price)}
                </div>
              </div>
            </div>

            <div className="d-flex justify-content-end gap-2">
              <button
                type="button"
                className="btn btn-light border rounded-pill btn-sm px-3 fw-semibold"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger rounded-pill btn-sm px-4 fw-semibold"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete Product'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminProductsPage;
