import React, { useState, useEffect, useMemo } from 'react';
import { FolderTree, Plus, CheckCircle2, AlertCircle, Power, PowerOff, Search, X, Download } from 'lucide-react';
import { productService } from '../../services/productService';
import { CATEGORIES } from '../../data/categories';
import ImageUploadField from '../../components/common/ImageUploadField';
import { exportToCsv } from '../../utils/reportExport';

export const AdminCategoriesPage = () => {
  const [categories, setCategories] = useState(CATEGORIES.map((c) => ({ ...c, active: true })));
  const [products, setProducts] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [catError, setCatError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [savingCat, setSavingCat] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [newCat, setNewCat] = useState({
    name: '',
    description: '',
    badgeText: 'Active',
    color: '#0284c7',
    active: true,
    image: 'https://i.etsystatic.com/66558843/r/il/51f202/8415066900/il_794xN.8415066900_8l9h.jpg',
  });

  useEffect(() => {
    productService.getProducts().then(setProducts);
    productService.getAdminCategories().then((data) => {
      if (Array.isArray(data) && data.length > 0) {
        setCategories(data);
      }
    });
  }, []);

  const getProductCount = (categoryName) => {
    return products.filter((p) => p.category?.toLowerCase() === categoryName?.toLowerCase()).length;
  };

  const handleToggleStatus = async (cat) => {
    const targetId = cat.backendId || cat.id;
    const nextActive = cat.active === false;
    setTogglingId(targetId);
    setFeedback(null);
    try {
      await productService.toggleCategoryStatus(targetId, nextActive);
      setCategories((prev) =>
        prev.map((item) =>
          (item.backendId || item.id) === targetId
            ? {
                ...item,
                active: nextActive,
                badgeText: nextActive ? 'Active' : 'Out of Stock',
                color: nextActive ? '#0284c7' : '#dc2626',
              }
            : item
        )
      );
      setFeedback({
        type: 'success',
        text: nextActive
          ? `"${cat.name}" is now Active.`
          : `"${cat.name}" is now Inactive (Out of Stock).`,
      });
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Failed to update category status',
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCat.name.trim()) return;

    setCatError('');
    setSavingCat(true);
    try {
      const created = await productService.createCategory(newCat);
      setCategories([...categories, created]);
      setShowAddModal(false);
      setNewCat({
        name: '',
        description: '',
        badgeText: 'Active',
        color: '#0284c7',
        active: true,
        image: 'https://i.etsystatic.com/66558843/r/il/51f202/8415066900/il_794xN.8415066900_8l9h.jpg',
      });
    } catch (err) {
      setCatError(err.response?.data?.message || err.message || 'Failed to create category');
    } finally {
      setSavingCat(false);
    }
  };

  const filteredCategories = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return categories.filter((c) => {
      const isActive = c.active !== false;
      if (statusFilter === 'Active' && !isActive) return false;
      if (statusFilter === 'Out of Stock' && isActive) return false;
      if (term) {
        const hay = `${c.name || ''} ${c.slug || ''} ${c.description || ''}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [categories, searchTerm, statusFilter]);

  const handleExportCategoriesCsv = () => {
    const headers = ['Category Name', 'Slug', 'Status', 'Products Count', 'Description'];
    const rows = filteredCategories.map((c) => [
      c.name,
      c.slug,
      c.active !== false ? 'Active' : 'Out of Stock',
      getProductCount(c.name),
      c.description || '',
    ]);
    exportToCsv(`ootoys-categories-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  return (
    <div className="d-flex flex-column gap-4 pb-4">
      {/* Top Header */}
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 bg-white p-4 rounded-4 border shadow-sm">
        <div>
          <h1 className="h4 fw-bolder mb-1">Category Management</h1>
          <p className="text-muted small mb-0">
            Organize toys into parent-friendly collections and switch categories Active or Inactive (Out of Stock).
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-outline-primary btn-sm rounded-pill px-3 py-2 fw-semibold d-inline-flex align-items-center gap-2"
            onClick={handleExportCategoriesCsv}
          >
            <Download size={15} />
            <span>Export CSV ({filteredCategories.length})</span>
          </button>
          <button
            type="button"
            className="btn btn-tw-primary rounded-pill px-4 d-inline-flex align-items-center gap-2"
            onClick={() => setShowAddModal(true)}
          >
            <Plus size={18} />
            <span>Add Category</span>
          </button>
        </div>
      </div>

      {/* Category Filter Toolbar */}
      <div className="bg-white p-3 rounded-4 border shadow-sm d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
        <div className="admin-search-box flex-grow-1" style={{ maxWidth: '360px' }}>
          <Search size={16} className="admin-search-icon" />
          <input
            type="text"
            className="form-control admin-search-input"
            placeholder="Search category by name or slug..."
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

        <div className="admin-segment" role="group" aria-label="Filter categories by status">
          {['All', 'Active', 'Out of Stock'].map((tab) => (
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
      </div>

      {feedback && (
        <div
          className={`alert ${feedback.type === 'error' ? 'alert-danger' : 'alert-success'} py-2 px-3 small rounded-3 d-flex align-items-center gap-2 mb-0`}
        >
          {feedback.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Categories Grid */}
      <div className="row g-4">
        {filteredCategories.map((cat) => {
          const isActive = cat.active !== false;
          const rowKey = cat.backendId || cat.id;
          const isToggling = togglingId === rowKey;
          return (
            <div key={cat.id} className="col-md-6 col-lg-3">
              <div
                className={`bg-white rounded-4 border p-3 shadow-sm h-100 d-flex flex-column justify-content-between ${
                  !isActive ? 'border-danger border-opacity-50' : ''
                }`}
              >
                <div>
                  <div className="rounded-3 overflow-hidden position-relative mb-3" style={{ height: '140px' }}>
                    <img
                      src={cat.image}
                      alt={cat.name}
                      className="w-100 h-100 object-fit-cover"
                      style={!isActive ? { filter: 'grayscale(70%)', opacity: 0.65 } : undefined}
                    />
                    <span
                      className={`position-absolute top-0 start-0 m-2 badge text-white ${
                        isActive ? '' : 'bg-danger'
                      }`}
                      style={isActive ? { backgroundColor: cat.color || '#0284c7' } : undefined}
                    >
                      {isActive ? 'Active' : 'Out of Stock'}
                    </span>
                    {!isActive && (
                      <span className="position-absolute bottom-0 start-0 end-0 bg-danger bg-opacity-90 text-white text-center py-1 fw-bold" style={{ fontSize: '0.72rem' }}>
                        INACTIVE &bull; OUT OF STOCK
                      </span>
                    )}
                  </div>
                  <h5 className="fw-bold mb-1">{cat.name}</h5>
                  <p className="text-muted small mb-3" style={{ minHeight: '40px' }}>
                    {cat.description}
                  </p>
                </div>

                <div className="d-flex flex-column gap-2 pt-3 border-top">
                  <div className="d-flex align-items-center justify-content-between">
                    <span className="badge bg-light text-dark border">
                      {getProductCount(cat.name)} Products
                    </span>
                    <span className="small text-muted text-truncate ms-2">Slug: /{cat.slug}</span>
                  </div>

                  <button
                    type="button"
                    disabled={isToggling}
                    onClick={() => handleToggleStatus(cat)}
                    className={`btn btn-sm rounded-pill w-100 fw-semibold d-flex align-items-center justify-content-center gap-1 ${
                      isActive ? 'btn-outline-danger' : 'btn-success text-white'
                    }`}
                  >
                    {isActive ? <PowerOff size={14} /> : <Power size={14} />}
                    <span>
                      {isToggling
                        ? 'Updating...'
                        : isActive
                        ? 'Set Inactive (Out of Stock)'
                        : 'Set Active'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Category Modal */}
      {showAddModal && (
        <>
          <div className="mobile-nav-overlay" onClick={() => setShowAddModal(false)}></div>
          <div
            className="position-fixed top-50 start-50 translate-middle bg-white rounded-5 p-4 shadow-lg border"
            style={{ width: '90%', maxWidth: '520px', maxHeight: '90vh', overflowY: 'auto', zIndex: 1100 }}
          >
            <h5 className="fw-bold mb-3">Create New Toy Category</h5>
            {catError && (
              <div className="alert alert-danger py-2 px-3 small rounded-3 d-flex align-items-center gap-2 mb-3">
                <AlertCircle size={16} />
                <span>{catError}</span>
              </div>
            )}
            <form onSubmit={handleCreateCategory}>
              <div className="mb-3">
                <label className="form-label small fw-bold">Category Name *</label>
                <input
                  type="text"
                  className="form-control rounded-pill"
                  placeholder="e.g. Musical & Sound Toys"
                  value={newCat.name}
                  onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label small fw-bold">Description</label>
                <textarea
                  rows="2"
                  className="form-control rounded-3"
                  placeholder="Summary of toys in this section..."
                  value={newCat.description}
                  onChange={(e) => setNewCat({ ...newCat, description: e.target.value })}
                ></textarea>
              </div>

              <div className="row g-2 mb-3">
                <div className="col-6">
                  <label className="form-label small fw-bold">Status</label>
                  <div className="btn-group w-100" role="group">
                    <button
                      type="button"
                      className={`btn btn-sm rounded-start-pill fw-semibold ${
                        newCat.active ? 'btn-success text-white' : 'btn-outline-secondary'
                      }`}
                      onClick={() => setNewCat({ ...newCat, active: true, badgeText: 'Active' })}
                    >
                      Active
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm rounded-end-pill fw-semibold ${
                        !newCat.active ? 'btn-danger text-white' : 'btn-outline-secondary'
                      }`}
                      onClick={() => setNewCat({ ...newCat, active: false, badgeText: 'Out of Stock' })}
                    >
                      Inactive
                    </button>
                  </div>
                </div>
                <div className="col-6">
                  <label className="form-label small fw-bold">Brand Color</label>
                  <input
                    type="color"
                    className="form-control form-control-color w-100 rounded-pill"
                    value={newCat.color}
                    onChange={(e) => setNewCat({ ...newCat, color: e.target.value })}
                  />
                </div>
              </div>

              <div className="mb-4">
                <ImageUploadField
                  label="Category Banner Image"
                  value={newCat.image}
                  onChange={(url) => setNewCat((prev) => ({ ...prev, image: url }))}
                  folder="categories"
                  previewHeight="150px"
                />
              </div>

              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-light rounded-pill px-3" onClick={() => setShowAddModal(false)} disabled={savingCat}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-tw-primary rounded-pill px-4" disabled={savingCat}>
                  {savingCat ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </>
      )}

    </div>
  );
};

export default AdminCategoriesPage;
