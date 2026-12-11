import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  ShoppingBag,
  TrendingUp,
  AlertTriangle,
  Users,
  ArrowUpRight,
  Plus,
  RefreshCw,
  Ticket,
  Layers,
  Percent,
  BarChart3,
  Award,
  Boxes,
  CheckCircle2,
  ExternalLink,
  Calendar,
} from 'lucide-react';
import { productService } from '../../services/productService';
import { orderService } from '../../services/orderService';
import { adminService } from '../../services/adminService';
import { couponService } from '../../services/couponService';
import { formatCurrency, formatDate } from '../../utils/formatters';

const STATUS_STYLE_MAP = {
  Ordered: 'admin-status-ordered',
  Processing: 'admin-status-processing',
  Shipped: 'admin-status-shipped',
  Delivered: 'admin-status-delivered',
  Cancelled: 'admin-status-cancelled',
};

const formatShortDay = (dateStr) => {
  if (!dateStr) return '';
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return String(dateStr).slice(5);
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(dt);
};

export const AdminDashboardPage = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [salesHistory, setSalesHistory] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => new Date());
  const [chartRange, setChartRange] = useState(14);
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [orderFilter, setOrderFilter] = useState('All');

  const fetchAllData = useCallback(async () => {
    const [prodsRes, catsRes, ordsRes, statsRes, salesRes, topRes, couponsRes] =
      await Promise.allSettled([
        productService.getProducts(),
        productService.getAdminCategories(),
        orderService.getAdminOrders(),
        adminService.getDashboardStats(),
        adminService.getSalesReport(30),
        adminService.getTopProducts(5),
        couponService.getAdminCoupons(),
      ]);

    setProducts(prodsRes.status === 'fulfilled' && Array.isArray(prodsRes.value) ? prodsRes.value : []);
    setCategories(catsRes.status === 'fulfilled' && Array.isArray(catsRes.value) ? catsRes.value : []);
    setOrders(ordsRes.status === 'fulfilled' && Array.isArray(ordsRes.value) ? ordsRes.value : []);
    setStats(statsRes.status === 'fulfilled' ? statsRes.value : null);
    setSalesHistory(salesRes.status === 'fulfilled' && Array.isArray(salesRes.value) ? salesRes.value : []);
    setTopProducts(topRes.status === 'fulfilled' && Array.isArray(topRes.value) ? topRes.value : []);
    setCoupons(couponsRes.status === 'fulfilled' && Array.isArray(couponsRes.value) ? couponsRes.value : []);
    setLastSyncedAt(new Date());
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchAllData();
    } catch (err) {
      console.error('Error refreshing dashboard data:', err);
    } finally {
      setRefreshing(false);
    }
  }, [fetchAllData]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await fetchAllData();
      } catch (err) {
        console.error('Error loading dashboard data:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchAllData]);

  // Derived Executive KPIs (preferring live Spring Boot aggregate stats with safe fallbacks)
  const totalProducts = stats?.totalProducts ?? products.length;
  const totalOrders = stats?.totalOrders ?? orders.length;
  const nonCancelledOrders = useMemo(
    () => orders.filter((o) => o.orderStatus !== 'Cancelled'),
    [orders]
  );
  const totalRevenue =
    stats?.totalRevenue !== undefined
      ? Number(stats.totalRevenue)
      : nonCancelledOrders.reduce((acc, o) => acc + Number(o.total || 0), 0);
  const pendingOrders =
    stats?.pendingOrders ?? orders.filter((o) => o.orderStatus === 'Ordered').length;
  const activeOrders = useMemo(() => {
    const derived = orders.filter((o) => o.orderStatus === 'Processing' || o.orderStatus === 'Shipped').length;
    return Math.max(Number(stats?.confirmedOrders ?? 0), derived);
  }, [orders, stats]);
  const deliveredOrders =
    stats?.deliveredOrders ?? orders.filter((o) => o.orderStatus === 'Delivered').length;
  const totalCustomers =
    stats?.totalCustomers ?? new Set(orders.map((o) => o.customer?.email).filter(Boolean)).size;

  const avgOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;

  const activeCategoriesCount = useMemo(
    () => categories.filter((c) => c.active !== false).length || categories.length,
    [categories]
  );

  const activeCouponsCount = useMemo(
    () =>
      coupons.filter((c) => {
        if (c.active === false) return false;
        if (c.expiresAt && new Date(c.expiresAt) < lastSyncedAt) return false;
        return true;
      }).length,
    [coupons, lastSyncedAt]
  );

  const lowStockProducts = useMemo(() => {
    return products
      .filter((p) => {
        const stock = Number(p.stock ?? 0);
        const threshold = Number(p.lowStockThreshold ?? 5);
        return stock <= threshold;
      })
      .sort((a, b) => Number(a.stock ?? 0) - Number(b.stock ?? 0));
  }, [products]);

  // Order Pipeline Breakdown
  const pipeline = useMemo(() => {
    const counts = {
      Ordered: 0,
      Processing: 0,
      Shipped: 0,
      Delivered: 0,
      Cancelled: 0,
    };
    orders.forEach((o) => {
      const key = counts[o.orderStatus] !== undefined ? o.orderStatus : 'Ordered';
      counts[key] += 1;
    });
    const base = Math.max(orders.length, 1);
    return [
      { label: 'Ordered', count: counts.Ordered, pct: Math.round((counts.Ordered / base) * 100), color: '#2563eb' },
      { label: 'Processing', count: counts.Processing, pct: Math.round((counts.Processing / base) * 100), color: '#f59e0b' },
      { label: 'Shipped', count: counts.Shipped, pct: Math.round((counts.Shipped / base) * 100), color: '#06b6d4' },
      { label: 'Delivered', count: counts.Delivered, pct: Math.round((counts.Delivered / base) * 100), color: '#10b981' },
      { label: 'Cancelled', count: counts.Cancelled, pct: Math.round((counts.Cancelled / base) * 100), color: '#f43f5e' },
    ];
  }, [orders]);

  // Sales Chart Series (slice 7 / 14 / 30 days cleanly and ensure sorted ascending by date)
  const chartSeries = useMemo(() => {
    const sorted = [...salesHistory].sort((a, b) => new Date(a.date) - new Date(b.date));
    if (sorted.length > 0) {
      return sorted.slice(-chartRange).map((pt) => ({
        date: pt.date,
        label: formatShortDay(pt.date),
        revenue: Number(pt.revenue || 0),
        orders: Number(pt.orderCount || 0),
        aov: Number(pt.averageOrderValue || 0),
      }));
    }

    // Build timeline directly from loaded orders if report endpoint returned empty window
    const days = [];
    const byDate = {};
    nonCancelledOrders.forEach((o) => {
      const key = (o.createdAt || o.date || '').slice(0, 10);
      if (!key) return;
      if (!byDate[key]) byDate[key] = { revenue: 0, orders: 0 };
      byDate[key].revenue += Number(o.total || 0);
      byDate[key].orders += 1;
    });

    for (let i = chartRange - 1; i >= 0; i -= 1) {
      const d = new Date(lastSyncedAt);
      d.setDate(lastSyncedAt.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const bucket = byDate[iso] || { revenue: 0, orders: 0 };
      days.push({
        date: iso,
        label: formatShortDay(iso),
        revenue: bucket.revenue,
        orders: bucket.orders,
        aov: bucket.orders > 0 ? Math.round(bucket.revenue / bucket.orders) : 0,
      });
    }
    return days;
  }, [salesHistory, chartRange, nonCancelledOrders, lastSyncedAt]);

  const chartStats = useMemo(() => {
    const totalRev = chartSeries.reduce((acc, d) => acc + d.revenue, 0);
    const totalOrd = chartSeries.reduce((acc, d) => acc + d.orders, 0);
    const maxRev = Math.max(...chartSeries.map((d) => d.revenue), 1);
    const peakPoint = chartSeries.reduce(
      (best, cur) => (cur.revenue > (best?.revenue ?? -1) ? cur : best),
      null
    );
    return { totalRev, totalOrd, maxRev, peakPoint };
  }, [chartSeries]);

  // SVG Geometry for Revenue Curve + Order Bars
  const svgChart = useMemo(() => {
    const width = 700;
    const height = 285;
    const padLeft = 56;
    const padRight = 18;
    const padTop = 20;
    const padBottom = 32;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const count = Math.max(chartSeries.length, 1);
    const maxRev = Math.max(chartStats.maxRev, 100);
    const maxOrd = Math.max(...chartSeries.map((d) => d.orders), 1);

    const points = chartSeries.map((item, idx) => {
      const x = count === 1 ? padLeft + plotW / 2 : padLeft + (idx / (count - 1)) * plotW;
      const y = padTop + plotH - (item.revenue / maxRev) * plotH;
      const barH = (item.orders / maxOrd) * (plotH * 0.34);
      return {
        ...item,
        idx,
        x,
        y,
        barH,
        barY: padTop + plotH - barH,
      };
    });

    const linePath = points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    const yTicks = [0, 0.33, 0.66, 1].map((ratio) => ({
      y: padTop + plotH - ratio * plotH,
      value: Math.round(maxRev * ratio),
    }));

    return { width, height, padLeft, padBottom, plotH, points, linePath, areaPath, yTicks };
  }, [chartSeries, chartStats.maxRev]);

  const filteredOrders = useMemo(() => {
    const list =
      orderFilter === 'All'
        ? orders
        : orders.filter((o) => o.orderStatus === orderFilter);
    return list.slice(0, 6);
  }, [orders, orderFilter]);

  const displayTopProducts = useMemo(() => {
    if (topProducts.length > 0) {
      return topProducts.slice(0, 5);
    }
    return products.slice(0, 5).map((p) => ({
      productId: p.id,
      productName: p.name,
      sku: p.sku,
      unitsSold: 0,
      totalRevenue: p.salePrice || p.price,
    }));
  }, [topProducts, products]);

  const activePoint =
    hoveredIdx !== null && svgChart.points[hoveredIdx]
      ? svgChart.points[hoveredIdx]
      : svgChart.points[svgChart.points.length - 1];

  const todayFormatted = useMemo(
    () =>
      new Intl.DateTimeFormat('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(lastSyncedAt),
    [lastSyncedAt]
  );

  if (loading) {
    return (
      <div className="d-flex flex-column align-items-center justify-content-center py-5 my-5">
        <div className="spinner-border text-primary mb-3" role="status" style={{ width: '2.5rem', height: '2.5rem' }} />
        <p className="text-muted fw-semibold small mb-0">Loading live command center metrics...</p>
      </div>
    );
  }

  return (
    <div className="pb-4">
      {/* Executive Hero Header Banner */}
      <section className="admin-hero-banner p-4 p-xl-4 mb-4">
        <div className="row align-items-center g-3 position-relative" style={{ zIndex: 1 }}>
          <div className="col-lg-7">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <span className="admin-hero-chip">
                <span className="admin-live-dot" />
                Live Operations
              </span>
              <span className="admin-hero-chip">
                <Calendar size={12} />
                {todayFormatted}
              </span>
              {lastSyncedAt && (
                <span className="small text-white-50 ms-1">
                  Synced {lastSyncedAt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>

            <h2 className="fw-bolder mb-1" style={{ fontSize: '1.65rem', letterSpacing: '-0.01em' }}>
              OO Toys Executive Dashboard
            </h2>
            <p className="mb-0 text-white-50 small" style={{ maxWidth: '640px' }}>
              Monitoring <strong className="text-white">{totalProducts} active toys</strong> across{' '}
              <strong className="text-white">{categories.length || 8} categories</strong>,{' '}
              <strong className="text-white">{totalCustomers} shoppers</strong>, and{' '}
              <strong className="text-warning">{pendingOrders} orders</strong> awaiting fulfillment.
            </p>
          </div>

          <div className="col-lg-5 d-flex flex-wrap justify-content-lg-end align-items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="btn btn-sm admin-glass-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2"
              title="Refresh live metrics"
            >
              <RefreshCw size={15} className={refreshing ? 'admin-spin' : ''} />
              <span>{refreshing ? 'Syncing' : 'Refresh'}</span>
            </button>

            <Link
              to="/admin/coupons"
              className="btn btn-sm admin-glass-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2"
            >
              <Ticket size={15} />
              <span>Coupons</span>
            </Link>

            <Link
              to="/admin/products/new"
              className="btn btn-sm admin-cta-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-1"
            >
              <Plus size={16} />
              <span>Add Toy</span>
            </Link>

            <Link
              to="/"
              className="btn btn-sm admin-glass-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-1"
            >
              <span>Storefront</span>
              <ExternalLink size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* Top 4 Executive KPI Cards */}
      <div className="row g-3 g-xl-4 mb-4">
        {/* Card 1: Gross Revenue */}
        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-blue p-3 p-xl-4 h-100 d-flex flex-column justify-content-between">
            <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
              <div>
                <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.7rem', letterSpacing: '0.07em' }}>
                  Gross Revenue
                </div>
                <h3 className="fw-bolder mb-0 mt-1 admin-tabular text-dark" style={{ fontSize: '1.65rem' }}>
                  {formatCurrency(totalRevenue)}
                </h3>
              </div>
              <div className="admin-kpi-icon bg-primary-subtle text-primary">
                <TrendingUp size={21} />
              </div>
            </div>
            <div className="d-flex align-items-center justify-content-between pt-2 border-top border-light-subtle">
              <span className="small text-muted admin-tabular">
                Avg Ticket: <strong className="text-dark">{formatCurrency(avgOrderValue)}</strong>
              </span>
              <Link to="/admin/reports" className="small fw-bold text-primary text-decoration-none d-inline-flex align-items-center gap-1">
                Reports <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        </div>

        {/* Card 2: Total Orders & Fulfillment Mix */}
        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-emerald p-3 p-xl-4 h-100 d-flex flex-column justify-content-between">
            <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
              <div>
                <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.7rem', letterSpacing: '0.07em' }}>
                  Total Orders
                </div>
                <h3 className="fw-bolder mb-0 mt-1 admin-tabular text-dark" style={{ fontSize: '1.65rem' }}>
                  {totalOrders}
                </h3>
              </div>
              <div className="admin-kpi-icon bg-success-subtle text-success">
                <ShoppingBag size={21} />
              </div>
            </div>
            <div className="d-flex align-items-center justify-content-between pt-2 border-top border-light-subtle small">
              <span className="text-muted admin-tabular">
                <strong className="text-warning">{pendingOrders}</strong> pending ·{' '}
                <strong className="text-primary">{activeOrders}</strong> active ·{' '}
                <strong className="text-success">{deliveredOrders}</strong> done
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Active Catalog & Coupons */}
        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-indigo p-3 p-xl-4 h-100 d-flex flex-column justify-content-between">
            <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
              <div>
                <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.7rem', letterSpacing: '0.07em' }}>
                  Catalog Toys
                </div>
                <h3 className="fw-bolder mb-0 mt-1 admin-tabular text-dark" style={{ fontSize: '1.65rem' }}>
                  {totalProducts}
                </h3>
              </div>
              <div className="admin-kpi-icon" style={{ backgroundColor: '#eef2ff', color: '#4f46e5' }}>
                <Package size={21} />
              </div>
            </div>
            <div className="d-flex align-items-center justify-content-between pt-2 border-top border-light-subtle small">
              <span className="text-muted admin-tabular">
                <strong className="text-dark">{activeCategoriesCount}</strong> active categories
              </span>
              <Link to="/admin/coupons" className="badge rounded-pill text-decoration-none" style={{ backgroundColor: '#eef2ff', color: '#4f46e5' }}>
                {activeCouponsCount} promos
              </Link>
            </div>
          </div>
        </div>

        {/* Card 4: Customers & Stock Health */}
        <div className="col-sm-6 col-xl-3">
          <div className="admin-kpi-card admin-kpi-amber p-3 p-xl-4 h-100 d-flex flex-column justify-content-between">
            <div className="d-flex align-items-start justify-content-between gap-2 mb-3">
              <div>
                <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.7rem', letterSpacing: '0.07em' }}>
                  Customers &amp; Health
                </div>
                <h3 className="fw-bolder mb-0 mt-1 admin-tabular text-dark" style={{ fontSize: '1.65rem' }}>
                  {totalCustomers}
                </h3>
              </div>
              <div className="admin-kpi-icon bg-warning-subtle text-warning">
                <Users size={21} />
              </div>
            </div>
            <div className="d-flex align-items-center justify-content-between pt-2 border-top border-light-subtle small">
              <span className="text-muted">Inventory Alerts</span>
              <Link
                to="/admin/inventory"
                className={`badge rounded-pill text-decoration-none ${
                  lowStockProducts.length > 0 ? 'bg-danger-subtle text-danger' : 'bg-success-subtle text-success'
                }`}
              >
                {lowStockProducts.length > 0 ? `${lowStockProducts.length} low stock` : 'All healthy'}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Analytics Row: Revenue Trend Chart + Fulfillment Pipeline */}
      <div className="row g-3 g-xl-4 mb-4">
        {/* Interactive Revenue & Orders Trend Chart */}
        <div className="col-xl-8">
          <div className="admin-card p-3 p-xl-4 h-100 d-flex flex-column">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 border-bottom mb-3">
              <div>
                <div className="d-flex align-items-center gap-2">
                  <BarChart3 size={18} className="text-primary" />
                  <h5 className="fw-bolder mb-0">Revenue &amp; Order Velocity</h5>
                </div>
                <small className="text-muted">Daily revenue curve (blue) &amp; order volume bars (slate)</small>
              </div>

              <div className="admin-segment" role="group" aria-label="Sales chart range">
                {[7, 14, 30].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => {
                      setChartRange(days);
                      setHoveredIdx(null);
                    }}
                    className={`admin-segment-btn ${chartRange === days ? 'active' : ''}`}
                  >
                    {days}D
                  </button>
                ))}
              </div>
            </div>

            {/* Summary Strip + Hover Callout */}
            <div className="row g-2 mb-3">
              <div className="col-6 col-md-3">
                <div className="p-2 px-3 rounded-3 bg-light border border-light-subtle">
                  <div className="text-muted" style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>
                    {chartRange}D Revenue
                  </div>
                  <div className="fw-bolder text-dark admin-tabular">{formatCurrency(chartStats.totalRev)}</div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="p-2 px-3 rounded-3 bg-light border border-light-subtle">
                  <div className="text-muted" style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>
                    {chartRange}D Orders
                  </div>
                  <div className="fw-bolder text-dark admin-tabular">{chartStats.totalOrd}</div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="p-2 px-3 rounded-3 bg-light border border-light-subtle">
                  <div className="text-muted" style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>
                    Peak Day
                  </div>
                  <div className="fw-bolder text-primary admin-tabular text-truncate">
                    {chartStats.peakPoint ? formatCurrency(chartStats.peakPoint.revenue) : '₹0'}
                  </div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="p-2 px-3 rounded-3 border" style={{ backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }}>
                  <div className="text-primary" style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>
                    {activePoint ? activePoint.label : 'Selected Day'}
                  </div>
                  <div className="fw-bolder text-dark admin-tabular">
                    {activePoint ? `${formatCurrency(activePoint.revenue)} (${activePoint.orders})` : '—'}
                  </div>
                </div>
              </div>
            </div>

            {/* Responsive SVG Revenue Chart */}
            <div className="w-100 overflow-hidden flex-grow-1 d-flex align-items-end pt-2">
              <svg
                viewBox={`0 0 ${svgChart.width} ${svgChart.height}`}
                className="w-100"
                style={{ height: '295px', display: 'block' }}
                role="img"
                aria-label="Revenue trend chart"
              >
                <defs>
                  <linearGradient id="adminRevArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Horizontal Y Grid Lines */}
                {svgChart.yTicks.map((tick, i) => (
                  <g key={i}>
                    <line
                      x1={svgChart.padLeft}
                      x2={svgChart.width - 18}
                      y1={tick.y}
                      y2={tick.y}
                      stroke="#e2e8f0"
                      strokeDasharray={i === 0 ? undefined : '4 4'}
                    />
                    <text
                      x={svgChart.padLeft - 8}
                      y={tick.y + 4}
                      textAnchor="end"
                      fill="#94a3b8"
                      fontSize="10"
                      fontWeight="600"
                    >
                      {tick.value >= 1000 ? `₹${Math.round(tick.value / 1000)}k` : `₹${tick.value}`}
                    </text>
                  </g>
                ))}

                {/* Order Volume Bars */}
                {svgChart.points.map((pt) => (
                  <rect
                    key={`bar-${pt.date}`}
                    x={pt.x - 5}
                    y={pt.barY}
                    width={10}
                    height={Math.max(pt.barH, 0)}
                    rx={3}
                    fill={hoveredIdx === pt.idx ? '#6366f1' : '#cbd5e1'}
                    opacity={hoveredIdx === pt.idx ? 0.65 : 0.45}
                  />
                ))}

                {/* Revenue Area & Line */}
                {svgChart.areaPath && <path d={svgChart.areaPath} fill="url(#adminRevArea)" />}
                {svgChart.linePath && (
                  <path
                    d={svgChart.linePath}
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Points & Interactive Targets */}
                {svgChart.points.map((pt, i) => {
                  const showLabel =
                    svgChart.points.length <= 10 ||
                    i === 0 ||
                    i === svgChart.points.length - 1 ||
                    i % Math.ceil(svgChart.points.length / 6) === 0;
                  const isActive = hoveredIdx === pt.idx;

                  return (
                    <g
                      key={`pt-${pt.date}`}
                      onMouseEnter={() => setHoveredIdx(pt.idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      style={{ cursor: 'pointer' }}
                    >
                      {showLabel && (
                        <text
                          x={pt.x}
                          y={svgChart.height - 8}
                          textAnchor="middle"
                          fill="#64748b"
                          fontSize="10"
                          fontWeight="600"
                        >
                          {pt.label}
                        </text>
                      )}
                      {isActive && (
                        <line
                          x1={pt.x}
                          x2={pt.x}
                          y1={18}
                          y2={svgChart.height - svgChart.padBottom}
                          stroke="#93c5fd"
                          strokeDasharray="3 3"
                        />
                      )}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 6 : 3.2}
                        fill={isActive ? '#2563eb' : '#ffffff'}
                        stroke="#2563eb"
                        strokeWidth={isActive ? 2.5 : 2}
                      />
                      <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </div>

        {/* Fulfillment Pipeline + Top Selling Toys */}
        <div className="col-xl-4 d-flex flex-column gap-3 gap-xl-4">
          {/* Fulfillment Pipeline Card */}
          <div className="admin-card p-3 p-xl-4">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h6 className="fw-bolder mb-0">Order Fulfillment Mix</h6>
              <span className="badge bg-light text-dark border rounded-pill admin-tabular">
                {orders.length} Total
              </span>
            </div>

            {/* Stacked Progress Bar */}
            <div className="progress rounded-pill mb-3" style={{ height: '10px', backgroundColor: '#f1f5f9' }}>
              {pipeline.map((stage) =>
                stage.count > 0 ? (
                  <div
                    key={stage.label}
                    className="progress-bar"
                    style={{ width: `${stage.pct}%`, backgroundColor: stage.color }}
                    title={`${stage.label}: ${stage.count}`}
                  />
                ) : null
              )}
            </div>

            <div className="d-flex flex-column gap-2">
              {pipeline.map((stage) => (
                <div key={stage.label} className="d-flex align-items-center justify-content-between small">
                  <div className="d-flex align-items-center gap-2">
                    <span
                      className="rounded-circle d-inline-block"
                      style={{ width: '9px', height: '9px', backgroundColor: stage.color }}
                    />
                    <span className="text-secondary fw-medium">{stage.label}</span>
                  </div>
                  <div className="admin-tabular fw-bold text-dark">
                    {stage.count} <span className="text-muted fw-normal">({stage.pct}%)</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Selling Toys Card */}
          <div className="admin-card p-3 p-xl-4 flex-grow-1">
            <div className="d-flex align-items-center justify-content-between pb-2 border-bottom mb-3">
              <div className="d-flex align-items-center gap-2">
                <Award size={17} className="text-warning" />
                <h6 className="fw-bolder mb-0">Top Selling Toys</h6>
              </div>
              <Link to="/admin/reports" className="small fw-bold text-primary text-decoration-none">
                Details &rarr;
              </Link>
            </div>

            <div className="d-flex flex-column gap-2">
              {displayTopProducts.slice(0, 4).map((item, idx) => (
                <div
                  key={item.productId || item.sku || idx}
                  className="d-flex align-items-center justify-content-between p-2 rounded-3 bg-light border border-light-subtle"
                >
                  <div className="d-flex align-items-center gap-2 min-w-0">
                    <span
                      className="rounded-2 d-inline-flex align-items-center justify-content-center fw-bolder flex-shrink-0"
                      style={{
                        width: '26px',
                        height: '26px',
                        fontSize: '0.75rem',
                        backgroundColor: idx === 0 ? '#fef3c7' : '#e2e8f0',
                        color: idx === 0 ? '#b45309' : '#475569',
                      }}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="fw-semibold small text-dark text-truncate" style={{ maxWidth: '150px' }}>
                        {item.productName}
                      </div>
                      <div className="text-muted" style={{ fontSize: '0.7rem' }}>
                        {item.unitsSold > 0 ? `${item.unitsSold} units sold` : item.sku}
                      </div>
                    </div>
                  </div>
                  <span className="fw-bold small text-primary admin-tabular flex-shrink-0 ms-2">
                    {formatCurrency(item.totalRevenue)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Orders Table + Stock Watchlist & Quick Actions */}
      <div className="row g-3 g-xl-4">
        {/* Left: Recent Orders Table */}
        <div className="col-xl-8">
          <div className="admin-card p-3 p-xl-4 h-100">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 border-bottom mb-3">
              <div className="d-flex align-items-center gap-2">
                <h5 className="fw-bolder mb-0">Recent Orders</h5>
                <span className="badge bg-primary-subtle text-primary rounded-pill admin-tabular">
                  {orders.length}
                </span>
              </div>

              <div className="d-flex flex-wrap align-items-center gap-2">
                <div className="admin-segment">
                  {['All', 'Ordered', 'Processing', 'Delivered'].map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setOrderFilter(status)}
                      className={`admin-segment-btn ${orderFilter === status ? 'active' : ''}`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
                <Link to="/admin/orders" className="btn btn-light btn-sm border rounded-pill px-3 fw-semibold">
                  View All &rarr;
                </Link>
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="text-center py-5 text-muted small">
                No orders match the <strong>{orderFilter}</strong> status filter.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table admin-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Customer</th>
                      <th>Items</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody className="small">
                    {filteredOrders.map((ord) => {
                      const statusClass = STATUS_STYLE_MAP[ord.orderStatus] || 'admin-status-ordered';
                      const initial = ord.customer?.name ? ord.customer.name.charAt(0).toUpperCase() : 'C';
                      return (
                        <tr key={ord.id}>
                          <td>
                            <div className="fw-bold text-primary admin-tabular text-nowrap" style={{ fontSize: '0.78rem' }}>
                              {ord.id}
                            </div>
                            <div className="text-muted admin-tabular text-nowrap" style={{ fontSize: '0.7rem' }}>
                              {formatDate(ord.createdAt || ord.date)}
                            </div>
                          </td>
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              <span
                                className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                                style={{
                                  width: '30px',
                                  height: '30px',
                                  fontSize: '0.75rem',
                                  backgroundColor: '#e0f2fe',
                                  color: '#0369a1',
                                }}
                              >
                                {initial}
                              </span>
                              <div>
                                <div className="fw-semibold text-dark text-nowrap">{ord.customer?.name || 'Customer'}</div>
                                <div className="text-muted text-nowrap" style={{ fontSize: '0.7rem' }}>
                                  {ord.customer?.phone || ord.customer?.email}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="admin-tabular text-nowrap">
                            {ord.items?.length || 1} {ord.items?.length === 1 ? 'item' : 'items'}
                          </td>
                          <td className="fw-bold text-dark admin-tabular text-nowrap">{formatCurrency(ord.total)}</td>
                          <td className="text-nowrap">
                            <span className={`admin-status-pill ${statusClass}`}>
                              <span className="admin-status-dot" />
                              {ord.orderStatus}
                            </span>
                          </td>
                          <td className="text-end text-nowrap">
                            <Link
                              to="/admin/orders"
                              className="btn btn-light btn-sm border rounded-pill py-1 px-3 fw-semibold"
                              style={{ fontSize: '0.75rem' }}
                            >
                              Manage
                            </Link>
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

        {/* Right: Stock Watchlist + Quick Console Shortcuts */}
        <div className="col-xl-4 d-flex flex-column gap-3 gap-xl-4">
          {/* Stock Watchlist */}
          <div className="admin-card p-3 p-xl-4">
            <div className="d-flex align-items-center justify-content-between pb-3 border-bottom mb-3">
              <div className="d-flex align-items-center gap-2">
                <AlertTriangle size={18} className="text-warning" />
                <h5 className="fw-bolder mb-0">Stock Watchlist</h5>
              </div>
              <span
                className={`badge rounded-pill ${
                  lowStockProducts.length > 0 ? 'bg-warning text-dark' : 'bg-success-subtle text-success'
                }`}
              >
                {lowStockProducts.length} low
              </span>
            </div>

            {lowStockProducts.length === 0 ? (
              <div className="d-flex align-items-center gap-3 p-3 rounded-3 bg-success-subtle text-success">
                <CheckCircle2 size={22} />
                <div className="small fw-semibold">
                  All {totalProducts} toy SKUs are stocked above alert thresholds.
                </div>
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {lowStockProducts.slice(0, 4).map((prod) => {
                  const stockVal = Number(prod.stock ?? 0);
                  const threshold = Math.max(Number(prod.lowStockThreshold ?? 5), 1);
                  const pct = Math.min(Math.round((stockVal / (threshold * 2)) * 100), 100);
                  return (
                    <div key={prod.id} className="p-2 px-3 rounded-3 bg-light border border-light-subtle">
                      <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                        <div className="d-flex align-items-center gap-2 min-w-0">
                          <img
                            src={prod.image}
                            alt={prod.name}
                            className="rounded-2 object-fit-cover flex-shrink-0"
                            style={{ width: '36px', height: '36px' }}
                          />
                          <div className="min-w-0">
                            <div className="fw-semibold small text-dark text-truncate" style={{ maxWidth: '155px' }}>
                              {prod.name}
                            </div>
                            <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                              {prod.category}
                            </div>
                          </div>
                        </div>
                        <span className="badge bg-danger rounded-pill admin-tabular flex-shrink-0">
                          {stockVal} left
                        </span>
                      </div>
                      <div className="progress rounded-pill" style={{ height: '5px', backgroundColor: '#e2e8f0' }}>
                        <div
                          className="progress-bar bg-danger"
                          style={{ width: `${Math.max(pct, 8)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}

                <Link
                  to="/admin/inventory"
                  className="btn btn-outline-primary btn-sm rounded-pill fw-semibold py-2 mt-1"
                >
                  Restock Inventory &rarr;
                </Link>
              </div>
            )}
          </div>

          {/* Quick Console Shortcuts */}
          <div className="admin-card p-3 p-xl-4">
            <h6 className="fw-bolder mb-3">Quick Shortcuts</h6>
            <div className="row g-2">
              <div className="col-6">
                <Link to="/admin/categories" className="admin-shortcut-tile">
                  <Layers size={18} className="text-primary" />
                  <div>
                    <div className="fw-bold small">Categories</div>
                    <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                      {categories.length} configured
                    </div>
                  </div>
                </Link>
              </div>
              <div className="col-6">
                <Link to="/admin/coupons" className="admin-shortcut-tile">
                  <Ticket size={18} className="text-indigo" style={{ color: '#4f46e5' }} />
                  <div>
                    <div className="fw-bold small">Promo Codes</div>
                    <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                      {activeCouponsCount} active now
                    </div>
                  </div>
                </Link>
              </div>
              <div className="col-6">
                <Link to="/admin/gst-settings" className="admin-shortcut-tile">
                  <Percent size={18} className="text-success" />
                  <div>
                    <div className="fw-bold small">GST &amp; Tax</div>
                    <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                      Configure rates
                    </div>
                  </div>
                </Link>
              </div>
              <div className="col-6">
                <Link to="/admin/inventory" className="admin-shortcut-tile">
                  <Boxes size={18} className="text-warning" />
                  <div>
                    <div className="fw-bold small">Inventory</div>
                    <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                      Stock &amp; alerts
                    </div>
                  </div>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboardPage;
