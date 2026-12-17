import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Sparkles,
  AlertCircle,
  Package,
  Boxes,
  FileText,
  Award,
  Tag,
  CheckCircle2,
  Image as ImageIcon,
} from 'lucide-react';
import { productService } from '../../services/productService';
import { CATEGORIES } from '../../data/categories';
import ImageUploadField from '../../components/common/ImageUploadField';
import { formatCurrency, calculateDiscountedPrice } from '../../utils/formatters';

export const AdminProductFormPage = () => {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();

  const [categoriesList, setCategoriesList] = useState(CATEGORIES);
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: 'Educational Toys',
    categoryId: 1,
    ageGroup: '3-5',
    price: '',
    discountPercentage: '0',
    stock: '20',
    lowStockThreshold: '5',
    image: 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=600&q=80',
    description: '',
    isFeatured: false,
    isNewArrival: true,
    isSpecialOffer: false,
    isActive: true,
  });

  const [loading, setLoading] = useState(false);
  const [fetchingProduct, setFetchingProduct] = useState(isEditMode);
  const [errors, setErrors] = useState({});
  const [globalError, setGlobalError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleFillSample = () => {
    const randomId = Math.floor(1000 + Math.random() * 9000);
    const defaultCat = categoriesList[0];
    setFormData({
      name: `Galaxy Space Explorer Robot #${randomId}`,
      sku: `TOY-BOT-${randomId}`,
      category: defaultCat?.name || 'Educational Toys',
      categoryId: defaultCat?.backendId || 1,
      ageGroup: '6-8',
      price: '1899',
      discountPercentage: '10',
      stock: '30',
      lowStockThreshold: '5',
      image: 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=600&q=80',
      description:
        'An interactive robotic toy featuring infrared sensors, voice commands, and programmable movement blocks for young engineers.',
      isFeatured: true,
      isNewArrival: true,
      isSpecialOffer: true,
    });
    setErrors({});
    setGlobalError('');
  };

  useEffect(() => {
    productService
      .getAdminCategories()
      .then((cats) => {
        if (Array.isArray(cats) && cats.length > 0) {
          setCategoriesList(cats);
          setFormData((prev) => {
            if (isEditMode) return prev;
            const matched = cats.find((c) => c.name === prev.category);
            return matched
              ? { ...prev, categoryId: matched.backendId || prev.categoryId }
              : { ...prev, category: cats[0].name, categoryId: cats[0].backendId || 1 };
          });
        }
      })
      .catch((err) => console.warn('Could not load categories:', err));
  }, [isEditMode]);

  useEffect(() => {
    if (!isEditMode) return;
    let active = true;
    productService
      .getProductById(id)
      .then((prod) => {
        if (!active) return;
        setFormData({
          name: prod.name || '',
          sku: prod.sku || '',
          category: prod.category || 'Educational Toys',
          categoryId: prod.categoryId || 1,
          ageGroup: prod.ageGroup || '3-5',
          price: String(prod.price || ''),
          discountPercentage: String(prod.discountPercentage || 0),
          stock: String(prod.stock || 0),
          lowStockThreshold: String(prod.lowStockThreshold ?? 5),
          image: prod.image || '',
          description: prod.description || '',
          isFeatured: Boolean(prod.isFeatured),
          isNewArrival: Boolean(prod.isNewArrival),
          isSpecialOffer: Boolean(prod.isSpecialOffer),
          isActive: prod.isActive !== false,
        });
      })
      .catch(() => {
        if (active) navigate('/admin/products');
      })
      .finally(() => {
        if (active) setFetchingProduct(false);
      });
    return () => {
      active = false;
    };
  }, [id, isEditMode, navigate]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (name === 'category') {
      const selectedCat = categoriesList.find((c) => c.name === value || c.slug === value);
      setFormData((prev) => ({
        ...prev,
        category: value,
        categoryId: selectedCat?.backendId || 1,
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: type === 'checkbox' ? checked : value,
      }));
    }

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
    if (globalError) setGlobalError('');
  };

  const validate = () => {
    const errs = {};
    if (!formData.name.trim()) errs.name = 'Toy name is required';
    if (!formData.price || Number(formData.price) <= 0) {
      errs.price = 'Valid price greater than 0 is required';
    }
    if (formData.stock === '' || Number(formData.stock) < 0) {
      errs.stock = 'Valid stock count is required';
    }
    if (formData.lowStockThreshold === '' || Number(formData.lowStockThreshold) < 0) {
      errs.lowStockThreshold = 'Valid low stock threshold (0 or more) is required';
    }
    if (!formData.image.trim()) errs.image = 'Image URL is required';
    if (!formData.description.trim()) errs.description = 'Description is required';

    setErrors(errs);

    if (Object.keys(errs).length > 0) {
      const missingFields = Object.keys(errs).join(', ');
      setGlobalError(`Please fill in required fields: ${missingFields}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return false;
    }
    setGlobalError('');
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setGlobalError('');
    setSuccessMsg('');
    try {
      if (isEditMode) {
        await productService.updateProduct(id, formData);
        setSuccessMsg('Toy updated successfully! Redirecting...');
      } else {
        await productService.createProduct(formData);
        setSuccessMsg('Toy created and saved to backend database! Redirecting...');
      }
      setTimeout(() => {
        navigate('/admin/products');
      }, 700);
    } catch (err) {
      setGlobalError(err.message || 'Error saving toy to catalog');
    } finally {
      setLoading(false);
    }
  };

  const pricePreview = useMemo(() => {
    const base = Number(formData.price || 0);
    const pct = Math.min(Math.max(Number(formData.discountPercentage || 0), 0), 90);
    const finalVal = pct > 0 && base > 0 ? calculateDiscountedPrice(base, pct) : base;
    const savings = Math.max(base - finalVal, 0);
    return { base, pct, finalVal, savings };
  }, [formData.price, formData.discountPercentage]);

  if (fetchingProduct) {
    return (
      <div className="d-flex flex-column align-items-center justify-content-center py-5 my-5">
        <div className="spinner-border text-primary mb-3" role="status" />
        <p className="text-muted small fw-semibold mb-0">Loading toy details...</p>
      </div>
    );
  }

  return (
    <div className="d-flex flex-column gap-4 pb-4">
      {/* Executive Hero Header */}
      <section className="admin-hero-banner p-4">
        <div className="row align-items-center g-3 position-relative" style={{ zIndex: 1 }}>
          <div className="col-lg-8">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <Link
                to="/admin/products"
                className="btn btn-sm admin-glass-btn rounded-pill px-3 py-1 d-inline-flex align-items-center gap-1"
              >
                <ArrowLeft size={14} />
                <span>Catalog</span>
              </Link>
              <span className="admin-hero-chip">
                <Package size={12} />
                {isEditMode ? 'Edit Toy' : 'New Catalog Entry'}
              </span>
              {formData.sku && (
                <span className="admin-hero-chip admin-tabular">{formData.sku}</span>
              )}
            </div>
            <h2 className="fw-bolder mb-1" style={{ fontSize: '1.55rem', letterSpacing: '-0.01em' }}>
              {isEditMode ? `Edit Toy: ${formData.name || 'Product'}` : 'Add New Toy to Catalog'}
            </h2>
            <p className="mb-0 text-white-50 small">
              Configure pricing, discount rules, warehouse stock alerts, media, and storefront badges.
            </p>
          </div>

          <div className="col-lg-4 d-flex justify-content-lg-end">
            {!isEditMode && (
              <button
                type="button"
                className="btn btn-sm admin-glass-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2"
                onClick={handleFillSample}
              >
                <Sparkles size={15} />
                <span>Fill Sample Toy</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Global Alerts */}
      {globalError && (
        <div className="alert alert-danger py-3 px-4 d-flex align-items-center gap-2 mb-0 rounded-4 border-danger-subtle shadow-xs">
          <AlertCircle size={20} className="text-danger flex-shrink-0" />
          <span className="fw-semibold small">{globalError}</span>
        </div>
      )}

      {successMsg && (
        <div className="alert alert-success py-3 px-4 d-flex align-items-center gap-2 mb-0 rounded-4 border-success-subtle shadow-xs">
          <CheckCircle2 size={20} className="text-success flex-shrink-0" />
          <span className="fw-semibold small">{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="row g-4">
          {/* Left Column: Structured Sections */}
          <div className="col-lg-8 d-flex flex-column gap-4">
            {/* Section 1: Basic Information */}
            <div className="admin-card p-4">
              <div className="d-flex align-items-center gap-2 pb-3 border-bottom mb-3">
                <div className="admin-kpi-icon bg-primary-subtle text-primary" style={{ width: '36px', height: '36px' }}>
                  <Tag size={17} />
                </div>
                <div>
                  <h6 className="fw-bolder mb-0">Basic Toy Details</h6>
                  <small className="text-muted">Title, category classification, and target age group</small>
                </div>
              </div>

              <div className="row g-3">
                <div className="col-12">
                  <label className="admin-form-label" htmlFor="toy-name">Toy Name *</label>
                  <input
                    id="toy-name"
                    type="text"
                    name="name"
                    className={`form-control admin-form-control ${errors.name ? 'is-invalid' : ''}`}
                    placeholder="e.g. Galaxy Explorers Spaceship Brick Set"
                    value={formData.name}
                    onChange={handleChange}
                  />
                  {errors.name && <div className="invalid-feedback small">{errors.name}</div>}
                </div>

                <div className="col-md-6">
                  <label className="admin-form-label" htmlFor="toy-category">Category *</label>
                  <select
                    id="toy-category"
                    name="category"
                    className="form-select admin-form-control"
                    value={formData.category}
                    onChange={handleChange}
                  >
                    {categoriesList.map((c) => (
                      <option key={c.id || c.backendId || c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="admin-form-label" htmlFor="toy-age">Age Group *</label>
                  <select
                    id="toy-age"
                    name="ageGroup"
                    className="form-select admin-form-control"
                    value={formData.ageGroup}
                    onChange={handleChange}
                  >
                    <option value="0-2">0-2 Years (Infants &amp; Toddlers)</option>
                    <option value="3-5">3-5 Years (Preschool)</option>
                    <option value="6-8">6-8 Years (Early Grade)</option>
                    <option value="9+">9+ Years (Big Kids)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 2: Pricing & Warehouse Stock */}
            <div className="admin-card p-4">
              <div className="d-flex align-items-center justify-content-between pb-3 border-bottom mb-3">
                <div className="d-flex align-items-center gap-2">
                  <div className="admin-kpi-icon bg-success-subtle text-success" style={{ width: '36px', height: '36px' }}>
                    <Boxes size={17} />
                  </div>
                  <div>
                    <h6 className="fw-bolder mb-0">Pricing &amp; Warehouse Stock</h6>
                    <small className="text-muted">Set MRP, promotional discount, and email low-stock alerts</small>
                  </div>
                </div>
              </div>

              <div className="row g-3">
                <div className="col-sm-6 col-md-3">
                  <label className="admin-form-label" htmlFor="toy-price">Original Price (₹) *</label>
                  <input
                    id="toy-price"
                    type="number"
                    name="price"
                    className={`form-control admin-form-control admin-tabular ${errors.price ? 'is-invalid' : ''}`}
                    placeholder="1499"
                    value={formData.price}
                    onChange={handleChange}
                  />
                  {errors.price && <div className="invalid-feedback small">{errors.price}</div>}
                </div>

                <div className="col-sm-6 col-md-3">
                  <label className="admin-form-label" htmlFor="toy-discount">Discount % (0-90)</label>
                  <input
                    id="toy-discount"
                    type="number"
                    name="discountPercentage"
                    min="0"
                    max="90"
                    className="form-control admin-form-control admin-tabular"
                    placeholder="15"
                    value={formData.discountPercentage}
                    onChange={handleChange}
                  />
                </div>

                <div className="col-sm-6 col-md-3">
                  <label className="admin-form-label" htmlFor="toy-stock">Stock Units *</label>
                  <input
                    id="toy-stock"
                    type="number"
                    name="stock"
                    min="0"
                    className={`form-control admin-form-control admin-tabular ${errors.stock ? 'is-invalid' : ''}`}
                    placeholder="25"
                    value={formData.stock}
                    onChange={handleChange}
                  />
                  {errors.stock && <div className="invalid-feedback small">{errors.stock}</div>}
                </div>

                <div className="col-sm-6 col-md-3">
                  <label className="admin-form-label" htmlFor="toy-threshold">Low Stock Alert *</label>
                  <input
                    id="toy-threshold"
                    type="number"
                    name="lowStockThreshold"
                    min="0"
                    className={`form-control admin-form-control admin-tabular ${errors.lowStockThreshold ? 'is-invalid' : ''}`}
                    placeholder="5"
                    value={formData.lowStockThreshold}
                    onChange={handleChange}
                  />
                  {errors.lowStockThreshold ? (
                    <div className="invalid-feedback small">{errors.lowStockThreshold}</div>
                  ) : (
                    <small className="text-muted d-block mt-1" style={{ fontSize: '0.7rem' }}>
                      Email alert when stock &le; value
                    </small>
                  )}
                </div>
              </div>

              {/* Live Selling Price Summary Bar */}
              <div className="mt-3 p-3 rounded-3 bg-light border d-flex flex-wrap align-items-center justify-content-between gap-2 small">
                <div className="d-flex flex-wrap align-items-center gap-3">
                  <span className="text-muted">
                    MRP:{' '}
                    <strong className="text-dark admin-tabular">{formatCurrency(pricePreview.base)}</strong>
                  </span>
                  {pricePreview.pct > 0 && (
                    <span className="badge rounded-pill" style={{ backgroundColor: '#ffe4e6', color: '#be123c' }}>
                      {pricePreview.pct}% OFF (-{formatCurrency(pricePreview.savings)})
                    </span>
                  )}
                </div>
                <div className="admin-tabular">
                  <span className="text-muted me-2">Storefront Selling Price:</span>
                  <strong className="text-primary fs-6">{formatCurrency(pricePreview.finalVal)}</strong>
                </div>
              </div>
            </div>

            {/* Section 3: Description */}
            <div className="admin-card p-4">
              <div className="d-flex align-items-center justify-content-between pb-3 border-bottom mb-3">
                <div className="d-flex align-items-center gap-2">
                  <div className="admin-kpi-icon" style={{ width: '36px', height: '36px', backgroundColor: '#eef2ff', color: '#4f46e5' }}>
                    <FileText size={17} />
                  </div>
                  <div>
                    <h6 className="fw-bolder mb-0">Toy Description</h6>
                    <small className="text-muted">Features, child development benefits, and safety notes</small>
                  </div>
                </div>
                <span className="badge bg-light text-muted border rounded-pill admin-tabular">
                  {formData.description.length} chars
                </span>
              </div>

              <label className="admin-form-label" htmlFor="toy-description">Full Description *</label>
              <textarea
                id="toy-description"
                rows="4"
                name="description"
                className={`form-control admin-form-control ${errors.description ? 'is-invalid' : ''}`}
                placeholder="Detailed explanation of features, child development benefits, and materials..."
                value={formData.description}
                onChange={handleChange}
              />
              {errors.description && <div className="invalid-feedback small">{errors.description}</div>}
            </div>
          </div>

          {/* Right Column: Media & Merchandising */}
          <div className="col-lg-4 d-flex flex-column gap-4">
            {/* Image Upload & Preview */}
            <div className="admin-card p-4">
              <div className="d-flex align-items-center gap-2 pb-3 border-bottom mb-3">
                <div className="admin-kpi-icon bg-warning-subtle text-warning" style={{ width: '36px', height: '36px' }}>
                  <ImageIcon size={17} />
                </div>
                <div>
                  <h6 className="fw-bolder mb-0">Product Media</h6>
                  <small className="text-muted">Upload file or paste image URL</small>
                </div>
              </div>

              <ImageUploadField
                label="Image Preview"
                value={formData.image}
                onChange={(url) => {
                  setFormData((prev) => ({ ...prev, image: url }));
                  if (errors.image) setErrors((prev) => ({ ...prev, image: null }));
                  if (globalError) setGlobalError('');
                }}
                folder="products"
                previewHeight="210px"
                error={errors.image}
              />
            </div>

            {/* Display Badges */}
            <div className="admin-card p-4">
              <div className="d-flex align-items-center gap-2 pb-3 border-bottom mb-3">
                <div className="admin-kpi-icon bg-primary-subtle text-primary" style={{ width: '36px', height: '36px' }}>
                  <Award size={17} />
                </div>
                <div>
                  <h6 className="fw-bolder mb-0">Display Badges</h6>
                  <small className="text-muted">Storefront merchandising highlights</small>
                </div>
              </div>

              <div className="d-flex flex-column gap-2">
                <label className={`admin-toggle-card ${formData.isActive ? 'active' : ''}`} htmlFor="isActive">
                  <div>
                    <div className="fw-bold small text-dark">Active (Available for Checkout)</div>
                    <div className="text-muted" style={{ fontSize: '0.72rem' }}>Uncheck to set Inactive (Out of Stock)</div>
                  </div>
                  <input
                    type="checkbox"
                    id="isActive"
                    name="isActive"
                    className="form-check-input m-0"
                    checked={formData.isActive}
                    onChange={handleChange}
                  />
                </label>

                <label className={`admin-toggle-card ${formData.isFeatured ? 'active' : ''}`} htmlFor="isFeatured">
                  <div>
                    <div className="fw-bold small text-dark">Featured on Homepage</div>
                    <div className="text-muted" style={{ fontSize: '0.72rem' }}>Show in curated homepage showcase</div>
                  </div>
                  <input
                    type="checkbox"
                    id="isFeatured"
                    name="isFeatured"
                    className="form-check-input m-0"
                    checked={formData.isFeatured}
                    onChange={handleChange}
                  />
                </label>

                <label className={`admin-toggle-card ${formData.isNewArrival ? 'active' : ''}`} htmlFor="isNewArrival">
                  <div>
                    <div className="fw-bold small text-dark">Mark as New Arrival</div>
                    <div className="text-muted" style={{ fontSize: '0.72rem' }}>Display &ldquo;New&rdquo; pill badge</div>
                  </div>
                  <input
                    type="checkbox"
                    id="isNewArrival"
                    name="isNewArrival"
                    className="form-check-input m-0"
                    checked={formData.isNewArrival}
                    onChange={handleChange}
                  />
                </label>

                <label className={`admin-toggle-card ${formData.isSpecialOffer ? 'active' : ''}`} htmlFor="isSpecialOffer">
                  <div>
                    <div className="fw-bold small text-dark">Highlight as Special Offer</div>
                    <div className="text-muted" style={{ fontSize: '0.72rem' }}>Boost visibility under Hot Deals</div>
                  </div>
                  <input
                    type="checkbox"
                    id="isSpecialOffer"
                    name="isSpecialOffer"
                    className="form-check-input m-0"
                    checked={formData.isSpecialOffer}
                    onChange={handleChange}
                  />
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky/Elevated Form Action Bar */}
        <div className="admin-card p-3 px-4 mt-4 d-flex flex-column flex-sm-row justify-content-between align-items-center gap-3">
          <div className="small text-muted">
            {globalError ? (
              <span className="text-danger fw-semibold d-inline-flex align-items-center gap-1">
                <AlertCircle size={15} /> {globalError}
              </span>
            ) : (
              <span>All fields marked with <strong>*</strong> are required to publish.</span>
            )}
          </div>

          <div className="d-flex align-items-center gap-2 ms-sm-auto">
            <Link to="/admin/products" className="btn btn-light border rounded-pill px-4 py-2 fw-semibold">
              Cancel
            </Link>
            <button
              type="submit"
              className="btn admin-cta-btn rounded-pill px-4 py-2 d-inline-flex align-items-center gap-2"
              disabled={loading}
            >
              <Save size={17} />
              <span>{loading ? 'Saving to Database...' : isEditMode ? 'Update Toy' : 'Create Toy'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default AdminProductFormPage;
