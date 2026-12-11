import React, { useState } from 'react';
import { Outlet, NavLink, Link, useNavigate, useLocation, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  PlusCircle,
  FolderTree,
  ShoppingBag,
  Boxes,
  BarChart3,
  Store,
  Menu,
  X,
  ShieldAlert,
  LogOut,
  RotateCcw,
  Mail,
  Percent,
  Ticket
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { productService } from '../services/productService';
import Toast from '../components/common/Toast';
import logoImg from '../assets/Logo-removebg.png';

export const AdminLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, isLoggedIn, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleResetData = async () => {
    if (window.confirm('Reset all products & orders back to initial catalog?')) {
      await productService.resetToDefaults();
      window.location.reload();
    }
  };

  if (!isLoggedIn) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="container py-5 text-center">
        <div className="bg-white rounded-5 p-5 border shadow-sm mx-auto my-5" style={{ maxWidth: '520px' }}>
          <ShieldAlert size={48} className="text-danger mb-3" />
          <h2 className="fw-bolder mb-2 text-danger">Access Denied</h2>
          <p className="text-muted mb-4">
            You do not have administrative privileges to access this console.
          </p>
          <div className="d-flex justify-content-center gap-2">
            <Link to="/" className="btn btn-tw-primary rounded-pill px-4">
              Return to Storefront
            </Link>
            <button
              type="button"
              className="btn btn-outline-danger rounded-pill px-4"
              onClick={handleLogout}
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="d-flex min-vh-100 bg-light">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="admin-backdrop d-md-none"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Admin Sidebar */}
      <aside
        className={`admin-sidebar bg-white border-end d-flex flex-column justify-content-between p-3 ${sidebarOpen ? 'show' : ''
          }`}
        style={{ width: '270px', minWidth: '270px' }}
      >
        <div>
          {/* Logo & Close */}
          <div className="d-flex align-items-center justify-content-between pb-3 border-bottom mb-3">
            <Link to="/admin" className="d-inline-flex align-items-center text-decoration-none">
              <img
                src={logoImg}
                alt="Logo"
                style={{ height: '100px', width: 'auto', objectFit: 'contain' }}
              />
            </Link>
            <button
              type="button"
              className="btn btn-light d-md-none p-1 rounded-circle"
              onClick={() => setSidebarOpen(false)}
            >
              <X size={20} />
            </button>
          </div>

          {/* Admin Navigation Menu */}
          <div className="text-muted small fw-bold px-2 mb-2 text-uppercase" style={{ fontSize: '0.75rem' }}>
            Operations & Catalog
          </div>
          <nav className="nav flex-column gap-1">
            <NavLink
              to="/admin"
              end
              className={({ isActive }) =>
                `nav-link d-flex align-items-center gap-3 px-3 py-2 rounded-3 fw-semibold ${isActive ? 'bg-primary text-white shadow-sm' : 'text-secondary hover-bg-light'
                }`
              }
              onClick={() => setSidebarOpen(false)}
            >
              <LayoutDashboard size={18} />
              <span>Overview</span>
            </NavLink>

            <NavLink
              to="/admin/products"
              end
              className={({ isActive }) =>
                `nav-link d-flex align-items-center gap-3 px-3 py-2 rounded-3 fw-semibold ${isActive ? 'bg-primary text-white shadow-sm' : 'text-secondary hover-bg-light'
                }`
              }
              onClick={() => setSidebarOpen(false)}
            >
              <Package size={18} />
              <span>Products</span>
            </NavLink>

            <NavLink
              to="/admin/products/new"
              className={({ isActive }) =>
                `nav-link d-flex align-items-center gap-3 px-3 py-2 rounded-3 fw-semibold ${isActive ? 'bg-primary text-white shadow-sm' : 'text-secondary hover-bg-light'
                }`
              }
              onClick={() => setSidebarOpen(false)}
            >
              <PlusCircle size={18} />
              <span>Add Product</span>
            </NavLink>

            <NavLink
              to="/admin/categories"
              className={({ isActive }) =>
                `nav-link d-flex align-items-center gap-3 px-3 py-2 rounded-3 fw-semibold ${isActive ? 'bg-primary text-white shadow-sm' : 'text-secondary hover-bg-light'
                }`
              }
              onClick={() => setSidebarOpen(false)}
            >
              <FolderTree size={18} />
              <span>Categories</span>
            </NavLink>

            <NavLink
              to="/admin/orders"
              className={({ isActive }) =>
                `nav-link d-flex align-items-center gap-3 px-3 py-2 rounded-3 fw-semibold ${isActive ? 'bg-primary text-white shadow-sm' : 'text-secondary hover-bg-light'
                }`
              }
              onClick={() => setSidebarOpen(false)}
            >
              <ShoppingBag size={18} />
              <span>Orders</span>
            </NavLink>

            <NavLink
              to="/admin/inventory"
              className={({ isActive }) =>
                `nav-link d-flex align-items-center gap-3 px-3 py-2 rounded-3 fw-semibold ${isActive ? 'bg-primary text-white shadow-sm' : 'text-secondary hover-bg-light'
                }`
              }
              onClick={() => setSidebarOpen(false)}
            >
              <Boxes size={18} />
              <span>Inventory</span>
            </NavLink>

            <NavLink
              to="/admin/email-settings"
              className={({ isActive }) =>
                `nav-link d-flex align-items-center gap-3 px-3 py-2 rounded-3 fw-semibold ${isActive ? 'bg-primary text-white shadow-sm' : 'text-secondary hover-bg-light'
                }`
              }
              onClick={() => setSidebarOpen(false)}
            >
              <Mail size={18} />
              <span>Email Alerts</span>
            </NavLink>

            <NavLink
              to="/admin/gst-settings"
              className={({ isActive }) =>
                `nav-link d-flex align-items-center gap-3 px-3 py-2 rounded-3 fw-semibold ${isActive ? 'bg-primary text-white shadow-sm' : 'text-secondary hover-bg-light'
                }`
              }
              onClick={() => setSidebarOpen(false)}
            >
              <Percent size={18} />
              <span>GST</span>
            </NavLink>

            <NavLink
              to="/admin/coupons"
              className={({ isActive }) =>
                `nav-link d-flex align-items-center gap-3 px-3 py-2 rounded-3 fw-semibold ${isActive ? 'bg-primary text-white shadow-sm' : 'text-secondary hover-bg-light'
                }`
              }
              onClick={() => setSidebarOpen(false)}
            >
              <Ticket size={18} />
              <span>Coupons</span>
            </NavLink>

            <NavLink
              to="/admin/reports"
              className={({ isActive }) =>
                `nav-link d-flex align-items-center gap-3 px-3 py-2 rounded-3 fw-semibold ${isActive ? 'bg-primary text-white shadow-sm' : 'text-secondary hover-bg-light'
                }`
              }
              onClick={() => setSidebarOpen(false)}
            >
              <BarChart3 size={18} />
              <span>Reports</span>
            </NavLink>
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="pt-3 border-top">
          <div className="d-grid gap-2">
            <Link
              to="/"
              className="btn btn-outline-primary btn-sm rounded-pill fw-semibold d-flex align-items-center justify-content-center gap-2 py-2"
            >
              <Store size={15} />
              <span>View Customer Store</span>
            </Link>

            <button
              type="button"
              className="btn btn-light btn-sm rounded-pill text-muted fw-semibold d-flex align-items-center justify-content-center gap-2 py-2 border"
              onClick={handleResetData}
              title="Reset store data back to default catalog"
            >
              <RotateCcw size={14} />
              <span>Reset Store Data</span>
            </button>

            <button
              type="button"
              className="btn btn-link text-danger btn-sm fw-semibold text-decoration-none d-flex align-items-center justify-content-center gap-1 mt-1"
              onClick={handleLogout}
            >
              <LogOut size={14} />
              <span>Exit Admin</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Admin Area */}
      <div className="flex-grow-1 d-flex flex-column min-vh-100 overflow-hidden admin-main-canvas">
        {/* Top Navbar */}
        <header className="admin-topbar px-3 px-md-4 py-3 d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              className="btn btn-light border d-md-none p-2 rounded-3"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div className="d-none d-md-flex align-items-center gap-2">
              <span className="badge rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2 fw-semibold" style={{ backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
                <span className="admin-live-dot" />
                Live Console · Storefront Sync
              </span>
            </div>
          </div>

          <div className="d-flex align-items-center gap-3">
            <div className="text-end d-none d-sm-block">
              <div className="fw-bold small text-dark">{user?.name || 'Administrator'}</div>
              <div className="text-muted" style={{ fontSize: '0.73rem' }}>{user?.email || 'Operations Admin'}</div>
            </div>
            <div
              className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white shadow-sm position-relative"
              style={{ width: '40px', height: '40px', background: 'linear-gradient(135deg, #2563eb, #4f46e5)' }}
            >
              {user?.name ? user.name.charAt(0).toUpperCase() : 'A'}
              <span
                className="position-absolute bottom-0 end-0 rounded-circle border border-2 border-white"
                style={{ width: '11px', height: '11px', backgroundColor: '#10b981' }}
              />
            </div>
          </div>
        </header>

        {/* Admin Content Outlet */}
        <main className="p-3 p-md-4 flex-grow-1 overflow-auto">
          <Outlet />
        </main>
      </div>

      <Toast />
    </div>
  );
};

export default AdminLayout;
