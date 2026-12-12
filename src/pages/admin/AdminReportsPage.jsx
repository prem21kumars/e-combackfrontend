import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BarChart3,
  TrendingUp,
  Package,
  Award,
  Download,
  Printer,
  FileJson,
  Calendar,
  Filter,
  RefreshCw,
  Search,
  X,
  ShoppingBag,
  Layers,
  Boxes,
  Ticket,
  Percent,
  CheckCircle2,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { productService } from '../../services/productService';
import { orderService } from '../../services/orderService';
import { adminService } from '../../services/adminService';
import { couponService } from '../../services/couponService';
import { gstService } from '../../services/gstService';
import { CATEGORIES } from '../../data/categories';
import { formatCurrency, formatDate, calculateDiscountedPrice } from '../../utils/formatters';
import {
  DATE_PRESETS,
  matchesDatePreset,
  exportToCsv,
  exportToJson,
} from '../../utils/reportExport';

const REPORT_TABS = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'sales', label: 'Sales & Tax', icon: TrendingUp },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'categories', label: 'Categories', icon: Layers },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'coupons', label: 'Coupons & Audit', icon: Ticket },
];

const STATUS_STYLE_MAP = {
  Ordered: 'admin-status-ordered',
  Processing: 'admin-status-processing',
  Shipped: 'admin-status-shipped',
  Delivered: 'admin-status-delivered',
  Cancelled: 'admin-status-cancelled',
};

const PALETTE = ['#0284c7', '#f97316', '#10b981', '#6366f1', '#ec4899', '#eab308', '#14b8a6', '#8b5cf6', '#f43f5e'];

const getCouponStatusLabel = (coupon, refDate) => {
  const now = refDate.getTime();
  const start = coupon.startDate ? new Date(coupon.startDate).getTime() : 0;
  const end = coupon.endDate ? new Date(coupon.endDate).getTime() : Infinity;
  if (coupon.active === false) return 'Paused';
  if (coupon.usageLimit != null && coupon.timesUsed >= coupon.usageLimit) return 'Exhausted';
  if (now < start) return 'Scheduled';
  if (now > end) return 'Expired';
  return 'Active';
};

const formatShortDay = (dateStr) => {
  if (!dateStr) return '';
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return String(dateStr).slice(5);
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(dt);
};

export const AdminReportsPage = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [salesReport, setSalesReport] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [gstSettings, setGstSettings] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(() => new Date());
  const [exportNotice, setExportNotice] = useState('');

  // Active Report Model & Global Filters
  const [activeTab, setActiveTab] = useState('overview');
  const [datePreset, setDatePreset] = useState('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [couponStatusFilter, setCouponStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [hoveredChartIdx, setHoveredChartIdx] = useState(null);

  const fetchAllReports = useCallback(async () => {
    const [
      prodsRes,
      catsRes,
      ordsRes,
      salesRes,
      topRes,
      couponsRes,
      gstRes,
      auditRes,
    ] = await Promise.allSettled([
      productService.getProducts(),
      productService.getAdminCategories(),
      orderService.getAdminOrders({ size: 200 }),
      adminService.getSalesReport(90),
      adminService.getTopProducts(10),
      couponService.getAdminCoupons(),
      gstService.getGstSettings(),
      adminService.getAuditLogs(0, 30),
    ]);

    setProducts(prodsRes.status === 'fulfilled' && Array.isArray(prodsRes.value) ? prodsRes.value : []);
    setCategories(
      catsRes.status === 'fulfilled' && Array.isArray(catsRes.value) && catsRes.value.length > 0
        ? catsRes.value
        : CATEGORIES.map((c) => ({ ...c, active: true }))
    );
    setOrders(ordsRes.status === 'fulfilled' && Array.isArray(ordsRes.value) ? ordsRes.value : []);
    setSalesReport(salesRes.status === 'fulfilled' && Array.isArray(salesRes.value) ? salesRes.value : []);
    setTopProducts(topRes.status === 'fulfilled' && Array.isArray(topRes.value) ? topRes.value : []);
    setCoupons(couponsRes.status === 'fulfilled' && Array.isArray(couponsRes.value) ? couponsRes.value : []);
    setGstSettings(gstRes.status === 'fulfilled' ? gstRes.value : null);
    setAuditLogs(auditRes.status === 'fulfilled' && Array.isArray(auditRes.value) ? auditRes.value : []);
    setLastSyncedAt(new Date());
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await fetchAllReports();
      } catch (err) {
        console.error('Error loading reports:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchAllReports]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchAllReports();
    } catch (err) {
      console.error('Error refreshing reports:', err);
    } finally {
      setRefreshing(false);
    }
  };

  const resetAllFilters = () => {
    setDatePreset('all');
    setCustomFrom('');
    setCustomTo('');
    setCategoryFilter('all');
    setOrderStatusFilter('all');
    setPaymentFilter('all');
    setStockFilter('all');
    setCouponStatusFilter('all');
    setSearchTerm('');
  };

  const hasActiveFilters =
    datePreset !== 'all' ||
    categoryFilter !== 'all' ||
    orderStatusFilter !== 'all' ||
    paymentFilter !== 'all' ||
    stockFilter !== 'all' ||
    couponStatusFilter !== 'all' ||
    searchTerm.trim() !== '';

  const showExportToast = (message) => {
    setExportNotice(message);
    setTimeout(() => setExportNotice(''), 3500);
  };

  // Filtered Orders (Date + Status + Payment + Search + optional Category check if item name matches)
  const filteredOrders = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return orders.filter((ord) => {
      if (!matchesDatePreset(ord.createdAt || ord.date, datePreset, customFrom, customTo, lastSyncedAt)) {
        return false;
      }
      if (orderStatusFilter !== 'all' && ord.orderStatus !== orderStatusFilter) {
        return false;
      }
      if (paymentFilter !== 'all') {
        const isCod =
          (ord.paymentMethod || '').toLowerCase().includes('cash') ||
          (ord.paymentMethod || '').toLowerCase().includes('cod');
        if (paymentFilter === 'COD' && !isCod) return false;
        if (paymentFilter === 'Razorpay' && isCod) return false;
      }
      if (term) {
        const hay = [
          ord.id,
          ord.customer?.name,
          ord.customer?.email,
          ord.customer?.phone,
          ord.orderStatus,
          ord.trackingNumber,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [orders, datePreset, customFrom, customTo, lastSyncedAt, orderStatusFilter, paymentFilter, searchTerm]);

  // Filtered Products (Category + Stock Health + Search)
  const filteredProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && (p.category || '').toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      const threshold = Number(p.lowStockThreshold ?? 5);
      const stockVal = Number(p.stock ?? 0);
      if (stockFilter === 'Healthy' && stockVal <= threshold) return false;
      if (stockFilter === 'Low Stock' && (stockVal === 0 || stockVal > threshold)) return false;
      if (stockFilter === 'Out of Stock' && stockVal !== 0) return false;
      if (term) {
        const hay = [p.name, p.sku, p.category, p.ageGroup].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [products, categoryFilter, stockFilter, searchTerm]);

  // Filtered Categories Report rows
  const categoryReportRows = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return categories
      .filter((c) => {
        if (categoryFilter !== 'all' && (c.name || '').toLowerCase() !== categoryFilter.toLowerCase()) {
          return false;
        }
        if (term && !(c.name || '').toLowerCase().includes(term) && !(c.slug || '').toLowerCase().includes(term)) {
          return false;
        }
        return true;
      })
      .map((cat, idx) => {
        const prodsInCat = products.filter(
          (p) => (p.category || '').toLowerCase() === (cat.name || '').toLowerCase()
        );
        const totalStock = prodsInCat.reduce((sum, p) => sum + Number(p.stock ?? 0), 0);
        const lowCount = prodsInCat.filter(
          (p) => Number(p.stock ?? 0) <= Number(p.lowStockThreshold ?? 5)
        ).length;
        const valuation = prodsInCat.reduce((sum, p) => {
          const sellPrice =
            Number(p.discountPercentage || 0) > 0
              ? calculateDiscountedPrice(p.price, p.discountPercentage)
              : Number(p.price || 0);
          return sum + sellPrice * Number(p.stock ?? 0);
        }, 0);
        return {
          id: cat.id || cat.backendId || cat.name,
          name: cat.name,
          slug: cat.slug || '',
          active: cat.active !== false,
          color: cat.color || PALETTE[idx % PALETTE.length],
          productCount: prodsInCat.length,
          totalStock,
          lowCount,
          valuation,
        };
      });
  }, [categories, products, categoryFilter, searchTerm]);

  // Filtered Coupons
  const filteredCoupons = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return coupons.filter((c) => {
      const statusLabel = getCouponStatusLabel(c, lastSyncedAt);
      if (couponStatusFilter !== 'all' && statusLabel !== couponStatusFilter) return false;
      if (datePreset !== 'all' && c.createdAt) {
        if (!matchesDatePreset(c.createdAt, datePreset, customFrom, customTo, lastSyncedAt)) return false;
      }
      if (term && !(c.code || '').toLowerCase().includes(term)) return false;
      return true;
    });
  }, [coupons, couponStatusFilter, datePreset, customFrom, customTo, lastSyncedAt, searchTerm]);

  // Filtered Audit Logs
  const filteredAuditLogs = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (datePreset !== 'all' && log.createdAt) {
        if (!matchesDatePreset(log.createdAt, datePreset, customFrom, customTo, lastSyncedAt)) return false;
      }
      if (term) {
        const hay = [log.action, log.entityType, log.actorEmail, log.details]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [auditLogs, datePreset, customFrom, customTo, lastSyncedAt, searchTerm]);

  // Computed Financial & Fulfillment KPIs (react live to ALL filters!)
  const analytics = useMemo(() => {
    const nonCancelled = filteredOrders.filter((o) => o.orderStatus !== 'Cancelled');
    const cancelled = filteredOrders.filter((o) => o.orderStatus === 'Cancelled');

    const grossRevenue = filteredOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const netRevenue = nonCancelled.reduce((s, o) => s + Number(o.total || 0), 0);
    const cancelledValue = cancelled.reduce((s, o) => s + Number(o.total || 0), 0);
    const totalGst = nonCancelled.reduce((s, o) => s + Number(o.taxAmount || 0), 0);
    const totalDiscounts = nonCancelled.reduce((s, o) => s + Number(o.discount || 0), 0);
    const totalShipping = nonCancelled.reduce((s, o) => s + Number(o.shipping || 0), 0);
    const unitsDispatched = nonCancelled.reduce(
      (s, o) => s + (o.items?.reduce((acc, item) => acc + Number(item.quantity || 1), 0) || 0),
      0
    );
    const aov = nonCancelled.length > 0 ? Math.round(netRevenue / nonCancelled.length) : 0;

    const codOrders = nonCancelled.filter(
      (o) =>
        (o.paymentMethod || '').toLowerCase().includes('cash') ||
        (o.paymentMethod || '').toLowerCase().includes('cod')
    );
    const onlineOrders = nonCancelled.filter((o) => !codOrders.includes(o));

    const codRevenue = codOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const onlineRevenue = onlineOrders.reduce((s, o) => s + Number(o.total || 0), 0);

    const statusCounts = {
      Ordered: 0,
      Processing: 0,
      Shipped: 0,
      Delivered: 0,
      Cancelled: 0,
    };
    filteredOrders.forEach((o) => {
      const k = statusCounts[o.orderStatus] !== undefined ? o.orderStatus : 'Ordered';
      statusCounts[k] += 1;
    });

    const totalWarehouseUnits = filteredProducts.reduce((s, p) => s + Number(p.stock ?? 0), 0);
    const warehouseValuation = filteredProducts.reduce((s, p) => {
      const sell =
        Number(p.discountPercentage || 0) > 0
          ? calculateDiscountedPrice(p.price, p.discountPercentage)
          : Number(p.price || 0);
      return s + sell * Number(p.stock ?? 0);
    }, 0);

    return {
      grossRevenue,
      netRevenue,
      cancelledValue,
      cancelledCount: cancelled.length,
      totalGst,
      totalDiscounts,
      totalShipping,
      unitsDispatched,
      aov,
      codCount: codOrders.length,
      codRevenue,
      onlineCount: onlineOrders.length,
      onlineRevenue,
      statusCounts,
      totalWarehouseUnits,
      warehouseValuation,
    };
  }, [filteredOrders, filteredProducts]);

  // Daily Time Series combining backend salesReport + filtered orders when date/status/search filters apply
  const dailySeries = useMemo(() => {
    const useDerivedFromOrders =
      hasActiveFilters || salesReport.length === 0;

    if (!useDerivedFromOrders) {
      return [...salesReport]
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(-30)
        .map((pt) => ({
          date: pt.date,
          label: formatShortDay(pt.date),
          orders: Number(pt.orderCount || 0),
          revenue: Number(pt.revenue || 0),
          aov: Number(pt.averageOrderValue || 0),
        }));
    }

    const buckets = {};
    filteredOrders
      .filter((o) => o.orderStatus !== 'Cancelled')
      .forEach((o) => {
        const key = (o.createdAt || o.date || '').slice(0, 10);
        if (!key) return;
        if (!buckets[key]) buckets[key] = { orders: 0, revenue: 0 };
        buckets[key].orders += 1;
        buckets[key].revenue += Number(o.total || 0);
      });

    return Object.keys(buckets)
      .sort()
      .map((date) => ({
        date,
        label: formatShortDay(date),
        orders: buckets[date].orders,
        revenue: buckets[date].revenue,
        aov: buckets[date].orders > 0 ? Math.round(buckets[date].revenue / buckets[date].orders) : 0,
      }));
  }, [hasActiveFilters, salesReport, filteredOrders]);

  const chartSvg = useMemo(() => {
    const width = 680;
    const height = 220;
    const padLeft = 56;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const series = dailySeries.length > 0 ? dailySeries : [{ date: 'Today', label: 'Today', revenue: 0, orders: 0, aov: 0 }];
    const maxRev = Math.max(...series.map((d) => d.revenue), 100);
    const maxOrd = Math.max(...series.map((d) => d.orders), 1);

    const points = series.map((pt, idx) => {
      const x = series.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (series.length - 1)) * plotW;
      const y = padTop + plotH - (pt.revenue / maxRev) * plotH;
      const barH = (pt.orders / maxOrd) * (plotH * 0.32);
      return { ...pt, idx, x, y, barH, barY: padTop + plotH - barH };
    });

    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';
    const yTicks = [0, 0.5, 1].map((r) => ({ y: padTop + plotH - r * plotH, val: Math.round(maxRev * r) }));
    return { width, height, padLeft, padBottom, points, linePath, areaPath, yTicks };
  }, [dailySeries]);

  const activeChartPoint =
    hoveredChartIdx !== null && chartSvg.points[hoveredChartIdx]
      ? chartSvg.points[hoveredChartIdx]
      : chartSvg.points[chartSvg.points.length - 1];

  // Contextual CSV Exporter (respects current tab & active filters!)
  const handleExportCsv = (targetModel = activeTab) => {
    const stamp = lastSyncedAt.toISOString().slice(0, 10);

    if (targetModel === 'orders') {
      const headers = ['Order ID', 'Date', 'Customer Name', 'Email', 'Phone', 'Items Count', 'Subtotal', 'Discount', 'GST', 'Shipping', 'Total', 'Payment Method', 'Order Status', 'Tracking Number'];
      const rows = filteredOrders.map((o) => [
        o.id,
        formatDate(o.createdAt || o.date),
        o.customer?.name || '',
        o.customer?.email || '',
        o.customer?.phone || '',
        o.items?.length || 1,
        o.subtotal ?? 0,
        o.discount ?? 0,
        o.taxAmount ?? 0,
        o.shipping ?? 0,
        o.total ?? 0,
        o.paymentMethod || '',
        o.orderStatus || '',
        o.trackingNumber || '',
      ]);
      exportToCsv(`ootoys-orders-report-${stamp}.csv`, headers, rows);
      showExportToast(`Exported ${rows.length} orders to CSV.`);
      return;
    }

    if (targetModel === 'products') {
      const headers = ['SKU', 'Product Name', 'Category', 'Age Group', 'MRP', 'Discount %', 'Selling Price', 'Stock Units', 'Inventory Valuation', 'Rating'];
      const rows = filteredProducts.map((p) => {
        const sell = Number(p.discountPercentage || 0) > 0 ? calculateDiscountedPrice(p.price, p.discountPercentage) : p.price;
        return [
          p.sku,
          p.name,
          p.category,
          p.ageGroup,
          p.price,
          p.discountPercentage || 0,
          sell,
          p.stock,
          sell * Number(p.stock ?? 0),
          p.rating,
        ];
      });
      exportToCsv(`ootoys-products-report-${stamp}.csv`, headers, rows);
      showExportToast(`Exported ${rows.length} products to CSV.`);
      return;
    }

    if (targetModel === 'categories') {
      const headers = ['Category', 'Slug', 'Status', 'Products Count', 'Total Units', 'Low/Out SKUs', 'Inventory Valuation'];
      const rows = categoryReportRows.map((c) => [
        c.name,
        c.slug,
        c.active ? 'Active' : 'Out of Stock',
        c.productCount,
        c.totalStock,
        c.lowCount,
        c.valuation,
      ]);
      exportToCsv(`ootoys-categories-report-${stamp}.csv`, headers, rows);
      showExportToast(`Exported ${rows.length} categories to CSV.`);
      return;
    }

    if (targetModel === 'inventory') {
      const headers = ['SKU', 'Product Name', 'Category', 'Current Stock', 'Low Stock Alert', 'Status', 'Unit Price', 'Stock Value'];
      const rows = filteredProducts.map((p) => {
        const thr = Number(p.lowStockThreshold ?? 5);
        const st = p.stock === 0 ? 'Out of Stock' : p.stock <= thr ? 'Low Stock' : 'In Stock';
        return [p.sku, p.name, p.category, p.stock, thr, st, p.price, p.stock * p.price];
      });
      exportToCsv(`ootoys-inventory-report-${stamp}.csv`, headers, rows);
      showExportToast(`Exported ${rows.length} inventory SKUs to CSV.`);
      return;
    }

    if (targetModel === 'coupons') {
      const headers = ['Coupon Code', 'Discount Type', 'Discount Value', 'Min Order', 'Max Cap', 'Usage', 'Valid From', 'Valid Until', 'Status'];
      const rows = filteredCoupons.map((c) => [
        c.code,
        c.discountType,
        c.discountValue,
        c.minOrderAmount ?? 0,
        c.maxDiscountAmount ?? 'No Cap',
        `${c.timesUsed || 0} / ${c.usageLimit ?? 'Unlimited'}`,
        c.startDate || '',
        c.endDate || '',
        getCouponStatusLabel(c, lastSyncedAt),
      ]);
      exportToCsv(`ootoys-coupons-report-${stamp}.csv`, headers, rows);
      showExportToast(`Exported ${rows.length} coupons to CSV.`);
      return;
    }

    if (targetModel === 'sales') {
      const headers = ['Date', 'Orders Count', 'Revenue', 'Average Order Value'];
      const rows = dailySeries.map((d) => [d.date, d.orders, d.revenue, d.aov]);
      exportToCsv(`ootoys-sales-trend-${stamp}.csv`, headers, rows);
      showExportToast(`Exported ${rows.length} daily sales rows to CSV.`);
      return;
    }

    // Default Overview Executive Summary CSV
    const headers = ['Metric', 'Value', 'Filter Window'];
    const rows = [
      ['Net Sales Revenue (Excl. Cancelled)', analytics.netRevenue, datePreset],
      ['Gross Revenue (Incl. Cancelled)', analytics.grossRevenue, datePreset],
      ['Cancelled Orders Revenue', analytics.cancelledValue, datePreset],
      ['Total GST Collected', analytics.totalGst, datePreset],
      ['Total Promo Discounts Given', analytics.totalDiscounts, datePreset],
      ['Total Shipping Fees', analytics.totalShipping, datePreset],
      ['Average Order Value (AOV)', analytics.aov, datePreset],
      ['Total Orders Matched', filteredOrders.length, datePreset],
      ['Units Dispatched', analytics.unitsDispatched, datePreset],
      ['Warehouse Units (Filtered Catalog)', analytics.totalWarehouseUnits, categoryFilter],
      ['Warehouse Valuation (Filtered Catalog)', analytics.warehouseValuation, categoryFilter],
    ];
    exportToCsv(`ootoys-executive-summary-${stamp}.csv`, headers, rows);
    showExportToast('Exported Executive Summary report to CSV.');
  };

  const handleExportJson = () => {
    const stamp = lastSyncedAt.toISOString().slice(0, 10);
    exportToJson(`ootoys-full-analytics-${stamp}.json`, {
      exportedAt: lastSyncedAt.toISOString(),
      filters: {
        datePreset,
        customFrom,
        customTo,
        categoryFilter,
        orderStatusFilter,
        paymentFilter,
        stockFilter,
        couponStatusFilter,
        searchTerm,
      },
      summary: analytics,
      gstSettings,
      dailySales: dailySeries,
      ordersCount: filteredOrders.length,
      orders: filteredOrders,
      productsCount: filteredProducts.length,
      products: filteredProducts,
      categories: categoryReportRows,
      coupons: filteredCoupons,
    });
    showExportToast('Exported complete filtered JSON analytics snapshot.');
  };

  if (loading) {
    return (
      <div className="d-flex flex-column align-items-center justify-content-center py-5 my-5">
        <div className="spinner-border text-primary mb-3" role="status" />
        <p className="text-muted small fw-semibold mb-0">Compiling multi-model reports and live filters...</p>
      </div>
    );
  }

  return (
    <div className="d-flex flex-column gap-4 pb-4">
      {/* Executive Hero Banner */}
      <section className="admin-hero-banner p-4">
        <div className="row align-items-center g-3 position-relative" style={{ zIndex: 1 }}>
          <div className="col-lg-6">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <span className="admin-hero-chip">
                <BarChart3 size={12} />
                Enterprise Analytics &amp; Exports
              </span>
              <span className="admin-hero-chip">
                <Calendar size={12} />
                {DATE_PRESETS.find((d) => d.id === datePreset)?.label || 'All Time'}
              </span>
            </div>
            <h2 className="fw-bolder mb-1" style={{ fontSize: '1.55rem', letterSpacing: '-0.01em' }}>
              Reports, Exports &amp; Cross-Model Filters
            </h2>
            <p className="mb-0 text-white-50 small">
              Inspect live performance across Orders, Sales &amp; GST, Catalog, Categories, Inventory, and Coupons.
            </p>
          </div>

          <div className="col-lg-6 d-flex flex-wrap justify-content-lg-end align-items-center gap-2 admin-no-print">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="btn btn-sm admin-glass-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2"
            >
              <RefreshCw size={14} className={refreshing ? 'admin-spin' : ''} />
              <span>{refreshing ? 'Syncing' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportCsv(activeTab)}
              className="btn btn-sm admin-cta-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2"
            >
              <Download size={14} />
              <span>Export {REPORT_TABS.find((t) => t.id === activeTab)?.label} CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="btn btn-sm admin-glass-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2"
            >
              <FileJson size={14} />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn btn-sm admin-glass-btn rounded-pill px-3 py-2 d-inline-flex align-items-center gap-2"
            >
              <Printer size={14} />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>
      </section>

      {exportNotice && (
        <div className="alert alert-success py-2 px-3 small rounded-4 d-flex align-items-center gap-2 mb-0 shadow-xs admin-no-print">
          <CheckCircle2 size={16} />
          <span className="fw-semibold">{exportNotice}</span>
        </div>
      )}

      {/* Global All-Model Filter Panel */}
      <div className="admin-card p-3 p-xl-4 admin-no-print">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 border-bottom mb-3">
          <div className="d-flex align-items-center gap-2">
            <Filter size={16} className="text-primary" />
            <h6 className="fw-bolder mb-0">Global Multi-Model Filters</h6>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <div className="admin-segment" role="group" aria-label="Date preset filters">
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

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="btn btn-light btn-sm border rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1 text-danger"
              >
                <RotateCcw size={13} />
                <span>Reset All</span>
              </button>
            )}
          </div>
        </div>

        {/* Custom Date Pickers + Per-Model Filter Controls */}
        <div className="row g-2 align-items-end">
          {datePreset === 'custom' && (
            <>
              <div className="col-sm-6 col-lg-2">
                <label className="admin-form-label" htmlFor="rep-from">From Date</label>
                <input
                  id="rep-from"
                  type="date"
                  className="form-control form-control-sm admin-form-control"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                />
              </div>
              <div className="col-sm-6 col-lg-2">
                <label className="admin-form-label" htmlFor="rep-to">To Date</label>
                <input
                  id="rep-to"
                  type="date"
                  className="form-control form-control-sm admin-form-control"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="col-sm-6 col-md-4 col-lg">
            <label className="admin-form-label" htmlFor="rep-search">Search Keyword</label>
            <div className="admin-search-box">
              <Search size={15} className="admin-search-icon" />
              <input
                id="rep-search"
                type="text"
                className="form-control admin-search-input"
                placeholder="Order ID, customer, SKU, coupon..."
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
          </div>

          <div className="col-sm-6 col-md-4 col-lg-2">
            <label className="admin-form-label" htmlFor="rep-category">Category</label>
            <select
              id="rep-category"
              className="form-select form-select-sm admin-form-control"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id || cat.backendId || cat.name} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="col-sm-6 col-md-4 col-lg-2">
            <label className="admin-form-label" htmlFor="rep-order-status">Order Status</label>
            <select
              id="rep-order-status"
              className="form-select form-select-sm admin-form-control"
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="Ordered">Ordered</option>
              <option value="Processing">Processing</option>
              <option value="Shipped">Shipped</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          <div className="col-sm-6 col-md-4 col-lg-2">
            <label className="admin-form-label" htmlFor="rep-payment">Payment</label>
            <select
              id="rep-payment"
              className="form-select form-select-sm admin-form-control"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
            >
              <option value="all">All Payments</option>
              <option value="Razorpay">Razorpay / UPI</option>
              <option value="COD">Cash on Delivery</option>
            </select>
          </div>

          <div className="col-sm-6 col-md-4 col-lg-2">
            <label className="admin-form-label" htmlFor="rep-stock">Stock Health</label>
            <select
              id="rep-stock"
              className="form-select form-select-sm admin-form-control"
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
            >
              <option value="all">All Stock</option>
              <option value="Healthy">Healthy Stock</option>
              <option value="Low Stock">Low Stock</option>
              <option value="Out of Stock">Out of Stock</option>
            </select>
          </div>

          <div className="col-sm-6 col-md-4 col-lg-2">
            <label className="admin-form-label" htmlFor="rep-coupon">Coupon Status</label>
            <select
              id="rep-coupon"
              className="form-select form-select-sm admin-form-control"
              value={couponStatusFilter}
              onChange={(e) => setCouponStatusFilter(e.target.value)}
            >
              <option value="all">All Coupons</option>
              <option value="Active">Active</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Paused">Paused</option>
              <option value="Expired">Expired</option>
            </select>
          </div>
        </div>
      </div>

      {/* Model Report Switcher */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 admin-no-print">
        <div className="admin-segment flex-wrap" role="tablist" aria-label="Report models">
          {REPORT_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`admin-segment-btn d-inline-flex align-items-center gap-1 ${
                  activeTab === tab.id ? 'active' : ''
                }`}
              >
                <Icon size={13} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleExportCsv('orders')}
            className="btn btn-light btn-sm border rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1"
          >
            <Download size={13} />
            <span>Orders CSV ({filteredOrders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportCsv('products')}
            className="btn btn-light btn-sm border rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1"
          >
            <Download size={13} />
            <span>Products CSV ({filteredProducts.length})</span>
          </button>
        </div>
      </div>

      {/* KPI Executive Strip (Always reflects active filters) */}
      <div className="row g-3">
        <div className="col-sm-6 col-xl-2">
          <div className="admin-kpi-card admin-kpi-blue p-3 h-100">
            <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.67rem', letterSpacing: '0.06em' }}>
              Net Revenue
            </div>
            <h4 className="fw-bolder mb-1 mt-1 admin-tabular text-primary">{formatCurrency(analytics.netRevenue)}</h4>
            <div className="text-muted" style={{ fontSize: '0.72rem' }}>
              Gross: {formatCurrency(analytics.grossRevenue)}
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-2">
          <div className="admin-kpi-card admin-kpi-emerald p-3 h-100">
            <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.67rem', letterSpacing: '0.06em' }}>
              GST Collected
            </div>
            <h4 className="fw-bolder mb-1 mt-1 admin-tabular text-success">{formatCurrency(analytics.totalGst)}</h4>
            <div className="text-muted" style={{ fontSize: '0.72rem' }}>
              {gstSettings?.enabled ? `${gstSettings.gstPercentage}% ${gstSettings.gstLabel || 'GST'}` : 'GST Disabled'}
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-2">
          <div className="admin-kpi-card admin-kpi-indigo p-3 h-100">
            <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.67rem', letterSpacing: '0.06em' }}>
              Avg Order Value
            </div>
            <h4 className="fw-bolder mb-1 mt-1 admin-tabular" style={{ color: '#4f46e5' }}>{formatCurrency(analytics.aov)}</h4>
            <div className="text-muted" style={{ fontSize: '0.72rem' }}>
              Across {filteredOrders.length} matched orders
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-2">
          <div className="admin-kpi-card admin-kpi-amber p-3 h-100">
            <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.67rem', letterSpacing: '0.06em' }}>
              Promo Discounts
            </div>
            <h4 className="fw-bolder mb-1 mt-1 admin-tabular text-warning">{formatCurrency(analytics.totalDiscounts)}</h4>
            <div className="text-muted" style={{ fontSize: '0.72rem' }}>
              {filteredCoupons.length} coupons matched
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-2">
          <div className="admin-kpi-card admin-kpi-blue p-3 h-100">
            <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.67rem', letterSpacing: '0.06em' }}>
              Units Sold
            </div>
            <h4 className="fw-bolder mb-1 mt-1 admin-tabular">{analytics.unitsDispatched}</h4>
            <div className="text-muted" style={{ fontSize: '0.72rem' }}>
              Cancelled: {analytics.cancelledCount} orders
            </div>
          </div>
        </div>

        <div className="col-sm-6 col-xl-2">
          <div className="admin-kpi-card admin-kpi-rose p-3 h-100">
            <div className="text-uppercase text-muted fw-bold" style={{ fontSize: '0.67rem', letterSpacing: '0.06em' }}>
              Stock Valuation
            </div>
            <h4 className="fw-bolder mb-1 mt-1 admin-tabular text-danger">{formatCurrency(analytics.warehouseValuation)}</h4>
            <div className="text-muted" style={{ fontSize: '0.72rem' }}>
              {analytics.totalWarehouseUnits} units ({filteredProducts.length} SKUs)
            </div>
          </div>
        </div>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="row g-4">
          {/* Revenue Curve */}
          <div className="col-lg-7">
            <div className="admin-card p-4 h-100 d-flex flex-column">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 border-bottom mb-3">
                <div>
                  <h5 className="fw-bolder mb-0">Revenue &amp; Orders Trend</h5>
                  <small className="text-muted">Filtered across selected date window</small>
                </div>
                {activeChartPoint && (
                  <div className="px-3 py-1 rounded-pill bg-primary-subtle text-primary small fw-bold admin-tabular">
                    {activeChartPoint.label}: {formatCurrency(activeChartPoint.revenue)} ({activeChartPoint.orders} orders)
                  </div>
                )}
              </div>

              <div className="w-100 overflow-hidden mt-auto">
                <svg viewBox={`0 0 ${chartSvg.width} ${chartSvg.height}`} className="w-100" style={{ height: '230px', display: 'block' }}>
                  <defs>
                    <linearGradient id="repRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  {chartSvg.yTicks.map((tick, i) => (
                    <g key={i}>
                      <line x1={chartSvg.padLeft} x2={chartSvg.width - 18} y1={tick.y} y2={tick.y} stroke="#e2e8f0" strokeDasharray={i === 0 ? undefined : '4 4'} />
                      <text x={chartSvg.padLeft - 8} y={tick.y + 4} textAnchor="end" fill="#94a3b8" fontSize="10" fontWeight="600">
                        {tick.val >= 1000 ? `₹${Math.round(tick.val / 1000)}k` : `₹${tick.val}`}
                      </text>
                    </g>
                  ))}
                  {chartSvg.points.map((pt) => (
                    <rect key={`b-${pt.date}`} x={pt.x - 5} y={pt.barY} width={10} height={Math.max(pt.barH, 0)} rx={3} fill="#cbd5e1" opacity={0.5} />
                  ))}
                  {chartSvg.areaPath && <path d={chartSvg.areaPath} fill="url(#repRevGrad)" />}
                  {chartSvg.linePath && <path d={chartSvg.linePath} fill="none" stroke="#2563eb" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
                  {chartSvg.points.map((pt, idx) => {
                    const showLbl = chartSvg.points.length <= 8 || idx === 0 || idx === chartSvg.points.length - 1 || idx % Math.ceil(chartSvg.points.length / 5) === 0;
                    const active = hoveredChartIdx === pt.idx;
                    return (
                      <g key={pt.date} onMouseEnter={() => setHoveredChartIdx(pt.idx)} onMouseLeave={() => setHoveredChartIdx(null)} style={{ cursor: 'pointer' }}>
                        {showLbl && (
                          <text x={pt.x} y={chartSvg.height - 8} textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="600">
                            {pt.label}
                          </text>
                        )}
                        <circle cx={pt.x} cy={pt.y} r={active ? 5.5 : 3} fill={active ? '#2563eb' : '#ffffff'} stroke="#2563eb" strokeWidth={2} />
                        <circle cx={pt.x} cy={pt.y} r={12} fill="transparent" />
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>

          {/* Top Performing Toys */}
          <div className="col-lg-5">
            <div className="admin-card p-4 h-100">
              <div className="d-flex align-items-center justify-content-between pb-3 border-bottom mb-3">
                <div className="d-flex align-items-center gap-2">
                  <Award size={18} className="text-warning" />
                  <h5 className="fw-bolder mb-0">Top Performing Toys</h5>
                </div>
                <span className="badge bg-light text-dark border rounded-pill">Top 5</span>
              </div>

              <div className="d-flex flex-column gap-2">
                {(topProducts.length > 0 ? topProducts : filteredProducts).slice(0, 5).map((item, idx) => {
                  const name = item.productName || item.name;
                  const sub = item.unitsSold > 0 ? `${item.unitsSold} units sold` : `${item.category || item.sku}`;
                  const rev = item.totalRevenue ?? item.price;
                  return (
                    <div key={item.productId || item.id || idx} className="d-flex align-items-center justify-content-between p-2 px-3 rounded-3 bg-light border border-light-subtle">
                      <div className="d-flex align-items-center gap-2 min-w-0">
                        <span className="fw-bolder text-muted admin-tabular" style={{ width: '24px' }}>#{idx + 1}</span>
                        <div className="min-w-0">
                          <div className="fw-bold small text-dark text-truncate" style={{ maxWidth: '210px' }}>{name}</div>
                          <div className="text-muted" style={{ fontSize: '0.72rem' }}>{sub}</div>
                        </div>
                      </div>
                      <span className="fw-bold text-primary small admin-tabular">{formatCurrency(rev)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Dynamic Category Stock Distribution */}
          <div className="col-12">
            <div className="admin-card p-4">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 border-bottom mb-3">
                <div>
                  <h5 className="fw-bolder mb-0">Warehouse Stock &amp; Valuation by Category</h5>
                  <small className="text-muted">Live breakdown across {categoryReportRows.length} configured categories</small>
                </div>
                <button
                  type="button"
                  onClick={() => handleExportCsv('categories')}
                  className="btn btn-light btn-sm border rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1 admin-no-print"
                >
                  <Download size={13} />
                  <span>Export Categories CSV</span>
                </button>
              </div>

              <div className="row g-3">
                {categoryReportRows.map((cs) => {
                  const totalStockAll = products.reduce((s, p) => s + Number(p.stock ?? 0), 0) || 1;
                  const pct = Math.round((cs.totalStock / totalStockAll) * 100);
                  return (
                    <div key={cs.id} className="col-md-6">
                      <div className="p-3 rounded-3 bg-light border border-light-subtle">
                        <div className="d-flex justify-content-between align-items-center small fw-bold mb-2">
                          <span className="text-dark">
                            {cs.name}{' '}
                            <span className="text-muted fw-normal">({cs.productCount} SKUs)</span>
                          </span>
                          <span className="admin-tabular text-dark">
                            {cs.totalStock} units ({pct}%) · {formatCurrency(cs.valuation)}
                          </span>
                        </div>
                        <div className="progress rounded-pill" style={{ height: '7px', backgroundColor: '#e2e8f0' }}>
                          <div className="progress-bar rounded-pill" style={{ width: `${pct}%`, backgroundColor: cs.color }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SALES & TAX */}
      {activeTab === 'sales' && (
        <div className="row g-4">
          <div className="col-lg-5">
            <div className="admin-card p-4 h-100">
              <h5 className="fw-bolder mb-3 d-flex align-items-center gap-2">
                <Percent size={18} className="text-primary" />
                Payment &amp; Tax Breakdown
              </h5>
              <div className="d-flex flex-column gap-3">
                <div className="p-3 rounded-3 bg-light border">
                  <div className="d-flex justify-content-between small mb-1">
                    <span className="text-muted fw-semibold">Razorpay / Online UPI</span>
                    <strong className="admin-tabular">{analytics.onlineCount} orders</strong>
                  </div>
                  <div className="fs-5 fw-bolder text-primary admin-tabular">{formatCurrency(analytics.onlineRevenue)}</div>
                </div>
                <div className="p-3 rounded-3 bg-light border">
                  <div className="d-flex justify-content-between small mb-1">
                    <span className="text-muted fw-semibold">Cash on Delivery (COD)</span>
                    <strong className="admin-tabular">{analytics.codCount} orders</strong>
                  </div>
                  <div className="fs-5 fw-bolder text-success admin-tabular">{formatCurrency(analytics.codRevenue)}</div>
                </div>
                <div className="p-3 rounded-3 bg-light border">
                  <div className="d-flex justify-content-between small mb-1">
                    <span className="text-muted fw-semibold">
                      Tax Policy ({gstSettings?.gstLabel || 'GST'})
                    </span>
                    <span className={`badge rounded-pill ${gstSettings?.enabled ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'}`}>
                      {gstSettings?.enabled ? `${gstSettings.gstPercentage}% Active` : 'Disabled'}
                    </span>
                  </div>
                  <div className="fs-5 fw-bolder text-dark admin-tabular">{formatCurrency(analytics.totalGst)} collected</div>
                </div>
                <div className="p-3 rounded-3 bg-danger-subtle border border-danger-subtle">
                  <div className="d-flex justify-content-between small mb-1">
                    <span className="text-danger fw-semibold">Cancelled Orders Impact</span>
                    <strong className="text-danger admin-tabular">{analytics.cancelledCount} orders</strong>
                  </div>
                  <div className="fs-5 fw-bolder text-danger admin-tabular">{formatCurrency(analytics.cancelledValue)}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-7">
            <div className="admin-card p-4 h-100">
              <div className="d-flex align-items-center justify-content-between pb-3 border-bottom mb-3">
                <h5 className="fw-bolder mb-0">Daily Sales Ledger</h5>
                <button
                  type="button"
                  onClick={() => handleExportCsv('sales')}
                  className="btn btn-light btn-sm border rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1 admin-no-print"
                >
                  <Download size={13} />
                  <span>Export CSV</span>
                </button>
              </div>
              {dailySeries.length === 0 ? (
                <div className="text-center py-5 text-muted small">No sales activity recorded for this filter period.</div>
              ) : (
                <div className="table-responsive">
                  <table className="table admin-table align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Orders</th>
                        <th>Revenue</th>
                        <th className="text-end">Avg Ticket</th>
                      </tr>
                    </thead>
                    <tbody className="small admin-tabular">
                      {[...dailySeries].reverse().slice(0, 20).map((row) => (
                        <tr key={row.date}>
                          <td className="fw-semibold text-dark">{formatDate(row.date)}</td>
                          <td>{row.orders}</td>
                          <td className="fw-bold text-primary">{formatCurrency(row.revenue)}</td>
                          <td className="text-end">{formatCurrency(row.aov)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ORDERS LEDGER */}
      {activeTab === 'orders' && (
        <div className="admin-card p-4">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 border-bottom mb-3">
            <div className="d-flex align-items-center gap-2">
              <h5 className="fw-bolder mb-0">Filtered Orders Report</h5>
              <span className="badge bg-primary-subtle text-primary rounded-pill admin-tabular">{filteredOrders.length}</span>
            </div>
            <button
              type="button"
              onClick={() => handleExportCsv('orders')}
              className="btn btn-sm btn-primary rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1 admin-no-print"
            >
              <Download size={14} />
              <span>Export Orders CSV</span>
            </button>
          </div>
          {filteredOrders.length === 0 ? (
            <div className="text-center py-5 text-muted small">No orders matched the active date or status filters.</div>
          ) : (
            <div className="table-responsive">
              <table className="table admin-table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Date</th>
                    <th>Customer</th>
                    <th>Subtotal</th>
                    <th>Discount</th>
                    <th>GST</th>
                    <th>Total</th>
                    <th>Payment</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody className="small admin-tabular">
                  {filteredOrders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="fw-bold text-primary text-nowrap">{ord.id}</td>
                      <td className="text-muted text-nowrap">{formatDate(ord.createdAt || ord.date)}</td>
                      <td>
                        <div className="fw-semibold text-dark text-nowrap">{ord.customer?.name}</div>
                        <div className="text-muted" style={{ fontSize: '0.7rem' }}>{ord.customer?.phone || ord.customer?.email}</div>
                      </td>
                      <td>{formatCurrency(ord.subtotal)}</td>
                      <td className="text-success">{ord.discount > 0 ? `-${formatCurrency(ord.discount)}` : '—'}</td>
                      <td>{formatCurrency(ord.taxAmount)}</td>
                      <td className="fw-bold text-dark">{formatCurrency(ord.total)}</td>
                      <td className="text-nowrap">{ord.paymentMethod}</td>
                      <td className="text-nowrap">
                        <span className={`admin-status-pill ${STATUS_STYLE_MAP[ord.orderStatus] || 'admin-status-ordered'}`}>
                          <span className="admin-status-dot" />
                          {ord.orderStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PRODUCTS REPORT */}
      {activeTab === 'products' && (
        <div className="admin-card p-4">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 border-bottom mb-3">
            <div className="d-flex align-items-center gap-2">
              <h5 className="fw-bolder mb-0">Products &amp; Pricing Valuation</h5>
              <span className="badge bg-primary-subtle text-primary rounded-pill admin-tabular">{filteredProducts.length}</span>
            </div>
            <button
              type="button"
              onClick={() => handleExportCsv('products')}
              className="btn btn-sm btn-primary rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1 admin-no-print"
            >
              <Download size={14} />
              <span>Export Products CSV</span>
            </button>
          </div>
          {filteredProducts.length === 0 ? (
            <div className="text-center py-5 text-muted small">No products matched your category, stock, or keyword filters.</div>
          ) : (
            <div className="table-responsive">
              <table className="table admin-table align-middle mb-0">
                <thead>
                  <tr>
                    <th>Toy</th>
                    <th>Category</th>
                    <th>MRP</th>
                    <th>Discount</th>
                    <th>Selling Price</th>
                    <th>Stock</th>
                    <th className="text-end">Valuation</th>
                  </tr>
                </thead>
                <tbody className="small admin-tabular">
                  {filteredProducts.map((p) => {
                    const hasDisc = Number(p.discountPercentage || 0) > 0;
                    const sell = hasDisc ? calculateDiscountedPrice(p.price, p.discountPercentage) : p.price;
                    return (
                      <tr key={p.id}>
                        <td>
                          <div className="fw-bold text-dark">{p.name}</div>
                          <div className="text-muted" style={{ fontSize: '0.7rem' }}>{p.sku} · Age {p.ageGroup}</div>
                        </td>
                        <td>{p.category}</td>
                        <td>{formatCurrency(p.price)}</td>
                        <td>{hasDisc ? `${p.discountPercentage}% OFF` : '—'}</td>
                        <td className="fw-bold text-primary">{formatCurrency(sell)}</td>
                        <td>{p.stock} units</td>
                        <td className="text-end fw-bold text-dark">{formatCurrency(sell * Number(p.stock ?? 0))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CATEGORIES REPORT */}
      {activeTab === 'categories' && (
        <div className="admin-card p-4">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 border-bottom mb-3">
            <div className="d-flex align-items-center gap-2">
              <h5 className="fw-bolder mb-0">Category Analytics</h5>
              <span className="badge bg-primary-subtle text-primary rounded-pill admin-tabular">{categoryReportRows.length}</span>
            </div>
            <button
              type="button"
              onClick={() => handleExportCsv('categories')}
              className="btn btn-sm btn-primary rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1 admin-no-print"
            >
              <Download size={14} />
              <span>Export Categories CSV</span>
            </button>
          </div>
          <div className="table-responsive">
            <table className="table admin-table align-middle mb-0">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Status</th>
                  <th>SKUs</th>
                  <th>Total Stock</th>
                  <th>Low / Out SKUs</th>
                  <th className="text-end">Inventory Value</th>
                </tr>
              </thead>
              <tbody className="small admin-tabular">
                {categoryReportRows.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="fw-bold text-dark">{c.name}</div>
                      <div className="text-muted" style={{ fontSize: '0.7rem' }}>/{c.slug}</div>
                    </td>
                    <td>
                      <span className={`admin-status-pill ${c.active ? 'admin-status-delivered' : 'admin-status-cancelled'}`}>
                        <span className="admin-status-dot" />
                        {c.active ? 'Active' : 'Out of Stock'}
                      </span>
                    </td>
                    <td>{c.productCount}</td>
                    <td>{c.totalStock} units</td>
                    <td className={c.lowCount > 0 ? 'text-danger fw-bold' : 'text-muted'}>{c.lowCount}</td>
                    <td className="text-end fw-bold text-dark">{formatCurrency(c.valuation)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: INVENTORY HEALTH */}
      {activeTab === 'inventory' && (
        <div className="admin-card p-4">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 border-bottom mb-3">
            <div className="d-flex align-items-center gap-2">
              <h5 className="fw-bolder mb-0">Warehouse Stock Health Report</h5>
              <span className="badge bg-primary-subtle text-primary rounded-pill admin-tabular">{filteredProducts.length} SKUs</span>
            </div>
            <button
              type="button"
              onClick={() => handleExportCsv('inventory')}
              className="btn btn-sm btn-primary rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1 admin-no-print"
            >
              <Download size={14} />
              <span>Export Inventory CSV</span>
            </button>
          </div>
          <div className="table-responsive">
            <table className="table admin-table align-middle mb-0">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Current Stock</th>
                  <th>Alert Threshold</th>
                  <th>Health</th>
                  <th className="text-end">Stock Value</th>
                </tr>
              </thead>
              <tbody className="small admin-tabular">
                {filteredProducts.map((p) => {
                  const thr = Number(p.lowStockThreshold ?? 5);
                  const isOut = p.stock === 0;
                  const isLow = p.stock > 0 && p.stock <= thr;
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="fw-bold text-dark">{p.name}</div>
                        <div className="text-muted" style={{ fontSize: '0.7rem' }}>{p.sku}</div>
                      </td>
                      <td>{p.category}</td>
                      <td className="fw-bold">{p.stock} units</td>
                      <td>&le; {thr}</td>
                      <td>
                        <span className={`admin-status-pill ${isOut ? 'admin-status-cancelled' : isLow ? 'admin-status-processing' : 'admin-status-delivered'}`}>
                          <span className="admin-status-dot" />
                          {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'Healthy'}
                        </span>
                      </td>
                      <td className="text-end fw-bold">{formatCurrency(p.stock * p.price)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7: COUPONS & AUDIT LOGS */}
      {activeTab === 'coupons' && (
        <div className="d-flex flex-column gap-4">
          <div className="admin-card p-4">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 border-bottom mb-3">
              <div className="d-flex align-items-center gap-2">
                <Ticket size={18} className="text-primary" />
                <h5 className="fw-bolder mb-0">Promotions &amp; Coupons Report</h5>
                <span className="badge bg-primary-subtle text-primary rounded-pill admin-tabular">{filteredCoupons.length}</span>
              </div>
              <button
                type="button"
                onClick={() => handleExportCsv('coupons')}
                className="btn btn-sm btn-primary rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1 admin-no-print"
              >
                <Download size={14} />
                <span>Export Coupons CSV</span>
              </button>
            </div>
            {filteredCoupons.length === 0 ? (
              <div className="text-center py-4 text-muted small">No coupons matched the selected filters.</div>
            ) : (
              <div className="table-responsive">
                <table className="table admin-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Discount</th>
                      <th>Min Order</th>
                      <th>Usage</th>
                      <th>Validity Window</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody className="small admin-tabular">
                    {filteredCoupons.map((c) => {
                      const statusLbl = getCouponStatusLabel(c, lastSyncedAt);
                      return (
                        <tr key={c.id}>
                          <td className="fw-bold text-primary">{c.code}</td>
                          <td>
                            {c.discountType === 'PERCENTAGE'
                              ? `${c.discountValue}% OFF`
                              : `${formatCurrency(c.discountValue)} OFF`}
                          </td>
                          <td>{formatCurrency(c.minOrderAmount || 0)}</td>
                          <td>{c.timesUsed || 0} / {c.usageLimit ?? '∞'}</td>
                          <td className="text-muted">
                            {formatDate(c.startDate)} &rarr; {formatDate(c.endDate)}
                          </td>
                          <td>
                            <span
                              className={`admin-status-pill ${
                                statusLbl === 'Active'
                                  ? 'admin-status-delivered'
                                  : statusLbl === 'Expired'
                                  ? 'admin-status-cancelled'
                                  : 'admin-status-processing'
                              }`}
                            >
                              <span className="admin-status-dot" />
                              {statusLbl}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="admin-card p-4">
            <div className="d-flex align-items-center gap-2 pb-3 border-bottom mb-3">
              <ShieldCheck size={18} className="text-success" />
              <h5 className="fw-bolder mb-0">Recent Operations Audit Logs</h5>
              <span className="badge bg-light text-dark border rounded-pill admin-tabular">{filteredAuditLogs.length}</span>
            </div>
            {filteredAuditLogs.length === 0 ? (
              <div className="text-center py-4 text-muted small">No audit log entries matched the selected date/keyword filter.</div>
            ) : (
              <div className="table-responsive">
                <table className="table admin-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Action</th>
                      <th>Entity</th>
                      <th>Actor</th>
                      <th>Timestamp</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody className="small admin-tabular">
                    {filteredAuditLogs.map((log, i) => (
                      <tr key={log.id || i}>
                        <td className="fw-bold text-dark">{log.action || 'EVENT'}</td>
                        <td>{log.entityType || '—'} {log.entityId ? `#${log.entityId}` : ''}</td>
                        <td className="text-muted">{log.actorEmail || 'System'}</td>
                        <td className="text-muted">{formatDate(log.createdAt)}</td>
                        <td className="text-muted">{log.details || log.description || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminReportsPage;
