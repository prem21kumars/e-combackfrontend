import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Trash2, 
  ArrowRight, 
  ArrowLeft, 
  ShoppingCart, 
  Tag, 
  Truck, 
  ShieldCheck, 
  Sparkles,
  CheckCircle2,
  X,
  AlertTriangle
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { couponService } from '../../services/couponService';
import { formatCurrency } from '../../utils/formatters';

export const CartPage = () => {
  const { 
    cartItems, 
    selectedItems,
    inactiveItems,
    hasInactiveInCart,
    hasInactiveSelected,
    allSelected,
    cartCount, 
    selectedCount,
    subtotal, 
    originalTotal, 
    productSavings, 
    shipping, 
    promoDiscount, 
    promoCode, 
    gstPercentage,
    gstLabel,
    gstAmount,
    total, 
    updateQuantity, 
    removeFromCart, 
    toggleSelectItem,
    toggleSelectAll,
    removeSelectedItems,
    removeInactiveItems,
    refreshCart,
    clearCart, 
    applyPromoCode, 
    removePromoCode 
  } = useCart();
  const { isLoggedIn } = useAuth();

  const [couponInput, setCouponInput] = useState('');
  const [couponMessage, setCouponMessage] = useState(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [activeCoupons, setActiveCoupons] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    refreshCart();
    couponService.getPublicActiveCoupons()
      .then(setActiveCoupons)
      .catch(() => {});
  }, []);

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponInput.trim() || applyingCoupon) return;
    setApplyingCoupon(true);
    try {
      const res = await applyPromoCode(couponInput);
      setCouponMessage(res);
      if (res?.success) {
        setCouponInput('');
      }
    } finally {
      setApplyingCoupon(false);
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="container py-5 text-center">
        <div className="bg-white rounded-5 p-5 border shadow-sm mx-auto" style={{ maxWidth: '580px' }}>
          <div 
            className="rounded-circle d-flex align-items-center justify-content-center mx-auto mb-4"
            style={{ width: '90px', height: '90px', background: '#f0f9ff', color: '#0284c7' }}
          >
            <ShoppingCart size={46} />
          </div>
          <h2 className="fw-bolder mb-2">Your Toy Cart is Empty!</h2>
          <p className="text-muted mb-4">
            Looks like you haven't picked any toys yet. Explore our magical collection of building blocks, RC cars, dolls, and puzzles!
          </p>
          <Link to="/products" className="btn btn-tw-primary btn-lg rounded-pill px-4">
            Start Shopping for Toys
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-4">
      {/* Breadcrumbs */}
      <nav aria-label="breadcrumb" className="mb-4">
        <ol className="breadcrumb small">
          <li className="breadcrumb-item"><Link to="/">Home</Link></li>
          <li className="breadcrumb-item active">Shopping Cart ({cartCount} items)</li>
        </ol>
      </nav>

      <div className="d-flex align-items-center justify-content-between mb-4 pb-2 border-bottom">
        <h1 className="h2 fw-bolder mb-0">Shopping Cart</h1>
        <button
          type="button"
          className="btn btn-link text-danger text-decoration-none small"
          onClick={clearCart}
        >
          Clear Cart
        </button>
      </div>

      <div className="row g-4">
        
        {/* Left Column: Cart Items List */}
        <div className="col-lg-8">
          {hasInactiveInCart && (
            <div className="alert alert-danger border-danger-subtle rounded-4 p-3 mb-3 d-flex flex-wrap align-items-center justify-content-between gap-2 shadow-sm">
              <div className="d-flex align-items-center gap-2">
                <AlertTriangle size={20} className="text-danger flex-shrink-0" />
                <div className="small">
                  <strong>
                    {inactiveItems.length} {inactiveItems.length === 1 ? 'item is' : 'items are'} currently Inactive or Out of Stock.
                  </strong>{' '}
                  Inactive products or categories cannot be checked out. Please remove them to continue.
                </div>
              </div>
              <button
                type="button"
                onClick={removeInactiveItems}
                className="btn btn-danger btn-sm rounded-pill px-3 fw-bold d-inline-flex align-items-center gap-1"
              >
                <Trash2 size={13} />
                <span>Remove Inactive Items ({inactiveItems.length})</span>
              </button>
            </div>
          )}

          <div className="bg-white rounded-4 border shadow-sm p-3 p-md-4 mb-4">
            {/* Select All / Bulk Actions Bar */}
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-3 mb-3 border-bottom">
              <label
                htmlFor="cart-select-all"
                className="d-flex align-items-center gap-2 mb-0 fw-bold small text-dark"
                style={{ cursor: 'pointer' }}
              >
                <input
                  id="cart-select-all"
                  type="checkbox"
                  className="form-check-input m-0"
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                  checked={allSelected}
                  onChange={(e) => toggleSelectAll(e.target.checked)}
                />
                <span>
                  Select All ({selectedItems.length} of {cartItems.length} products selected)
                </span>
              </label>

              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={removeSelectedItems}
                  className="btn btn-outline-danger btn-sm rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1"
                >
                  <Trash2 size={13} />
                  <span>Remove Selected ({selectedItems.length})</span>
                </button>
              )}
            </div>

            <div className="d-flex flex-column gap-3">
              {cartItems.map((item) => {
                const isInactive = item.productActive === false || item.categoryActive === false;
                const isChecked = item.selected !== false;
                return (
                  <div 
                    key={item.id} 
                    className={`d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3 p-2 p-sm-3 rounded-3 border transition-all ${
                      isInactive
                        ? 'bg-danger-subtle bg-opacity-25 border-danger'
                        : isChecked
                        ? 'bg-white border-primary-subtle'
                        : 'bg-light border-light-subtle opacity-75'
                    }`}
                  >
                    {/* Selection Checkbox + Image & Title */}
                    <div className="d-flex align-items-center gap-3">
                      <input
                        type="checkbox"
                        className="form-check-input m-0 flex-shrink-0"
                        style={{ width: '18px', height: '18px', cursor: isInactive && !isChecked ? 'not-allowed' : 'pointer' }}
                        checked={isChecked}
                        disabled={isInactive && !isChecked}
                        onChange={() => toggleSelectItem(item.id)}
                        aria-label={`Select ${item.name}`}
                      />
                      <img
                        src={item.image}
                        alt={item.name}
                        className="rounded-3 object-fit-cover"
                        style={{ width: '80px', height: '80px', flexShrink: 0, filter: isInactive ? 'grayscale(0.5)' : 'none' }}
                      />
                      <div>
                        <Link 
                          to={`/products/${item.id}`} 
                          className="fw-bold text-dark text-decoration-none hover-primary d-block mb-1"
                          style={{ fontSize: '0.96rem' }}
                        >
                          {item.name}
                        </Link>
                        <div className="text-muted small mb-1">{item.category}</div>
                        <div className="d-flex flex-wrap align-items-baseline gap-2">
                          <span className="fw-bold text-dark">
                            {formatCurrency(item.discountedPrice)}
                          </span>
                          {item.discountPercentage > 0 && (
                            <span className="text-muted text-decoration-line-through small">
                              {formatCurrency(item.price)}
                            </span>
                          )}
                          {isInactive && (
                            <span className="badge bg-danger text-white rounded-pill px-2 py-1" style={{ fontSize: '0.7rem' }}>
                              Inactive · Not allowed for checkout
                            </span>
                          )}
                          {!isInactive && !isChecked && (
                            <span className="badge bg-secondary-subtle text-secondary rounded-pill" style={{ fontSize: '0.68rem' }}>
                              Excluded from checkout
                            </span>
                          )}
                        </div>
                        {isInactive && item.unavailableReason && (
                          <div className="text-danger small fw-semibold mt-1" style={{ fontSize: '0.75rem' }}>
                            {item.unavailableReason}
                          </div>
                        )}
                      </div>
                    </div>

                  {/* Quantity & Controls */}
                  <div className="d-flex align-items-center justify-content-between justify-content-sm-end gap-3">
                    <div className="d-flex align-items-center border rounded-pill bg-light px-2 py-1">
                      <button
                        type="button"
                        disabled={isInactive}
                        className="btn btn-sm btn-link text-dark text-decoration-none px-2 fw-bold"
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      >
                        -
                      </button>
                      <span className="px-2 fw-bold small">{item.quantity}</span>
                      <button
                        type="button"
                        disabled={isInactive}
                        className="btn btn-sm btn-link text-dark text-decoration-none px-2 fw-bold"
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>

                    <div className="text-end" style={{ minWidth: '105px' }}>
                      <div className="fw-bolder">
                        {formatCurrency(item.discountedPrice * item.quantity)}
                      </div>
                      {gstPercentage > 0 && (
                        <small className="text-muted d-block" style={{ fontSize: '0.72rem' }}>
                          + {gstPercentage}% {gstLabel}: {formatCurrency(Math.round((item.discountedPrice * item.quantity * gstPercentage) / 100))}
                        </small>
                      )}
                    </div>

                    <button
                      type="button"
                      className="btn btn-light text-danger rounded-circle p-2"
                      onClick={() => removeFromCart(item.id)}
                      title="Remove item"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                );
              })}
            </div>

            <div className="pt-3 d-flex justify-content-between align-items-center">
              <Link to="/products" className="btn btn-link text-primary p-0 text-decoration-none d-flex align-items-center gap-1 fw-bold small">
                <ArrowLeft size={16} />
                <span>Continue Shopping</span>
              </Link>
            </div>
          </div>

          {/* Free Shipping Progress Indicator */}
          <div className="bg-white rounded-4 border p-3 mb-4">
            <div className="d-flex align-items-center justify-content-between small fw-bold mb-2">
              <span className="d-flex align-items-center gap-1 text-primary">
                <Truck size={16} />
                {shipping === 0 ? '🎉 Congratulations! You unlocked Free Shipping!' : `Add ${formatCurrency(999 - subtotal)} more to get FREE Delivery!`}
              </span>
              <span>{Math.min(100, Math.round((subtotal / 999) * 100))}%</span>
            </div>
            <div className="progress" style={{ height: '8px' }}>
              <div 
                className="progress-bar bg-success rounded-pill" 
                style={{ width: `${Math.min(100, Math.round((subtotal / 999) * 100))}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Right Column: Order Summary & Coupon */}
        <div className="col-lg-4">
          <div className="bg-white rounded-4 border shadow-sm p-4 sticky-lg-top" style={{ top: '156px', zIndex: 10 }}>
            <h5 className="fw-bolder mb-3">Order Summary</h5>

            {/* Promo Code Input */}
            <div className="mb-4 pb-3 border-bottom">
              <label className="form-label small fw-bold text-muted">Promo Code / Coupon</label>
              {promoCode ? (
                <div className="d-flex align-items-center justify-content-between p-2 rounded-3 bg-success-subtle border border-success">
                  <div className="d-flex align-items-center gap-2">
                    <CheckCircle2 size={18} className="text-success" />
                    <div>
                      <div className="fw-bold small text-success">{promoCode.code}</div>
                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>{promoCode.label}</div>
                    </div>
                  </div>
                  <button 
                    type="button" 
                    className="btn btn-link text-danger p-1"
                    onClick={removePromoCode}
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon}>
                  <div className="input-group">
                    <input
                      type="text"
                      className="form-control form-control-sm rounded-start-pill text-uppercase"
                      placeholder="Enter promo code"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      disabled={applyingCoupon}
                    />
                    <button type="submit" className="btn btn-tw-secondary btn-sm rounded-end-pill px-3" disabled={applyingCoupon}>
                      {applyingCoupon ? 'Applying...' : 'Apply'}
                    </button>
                  </div>
                  {couponMessage && !couponMessage.success && (
                    <small className="text-danger d-block mt-1">{couponMessage.message}</small>
                  )}
                  {activeCoupons.length > 0 && (
                    <div className="mt-2 d-flex flex-wrap gap-1 align-items-center">
                      <span className="text-muted" style={{ fontSize: '0.72rem' }}>Available:</span>
                      {activeCoupons.slice(0, 3).map((ac) => (
                        <button
                          key={ac.id}
                          type="button"
                          className="badge bg-primary-subtle text-primary border border-primary-subtle rounded-pill px-2 py-1"
                          style={{ fontSize: '0.72rem', cursor: 'pointer' }}
                          onClick={async () => {
                            setCouponInput(ac.code);
                            setApplyingCoupon(true);
                            try {
                              const res = await applyPromoCode(ac.code);
                              setCouponMessage(res);
                            } finally {
                              setApplyingCoupon(false);
                            }
                          }}
                          title={ac.discountType === 'PERCENTAGE' ? `${ac.discountValue}% OFF` : `₹${ac.discountValue} OFF`}
                        >
                          {ac.code}
                        </button>
                      ))}
                    </div>
                  )}
                </form>
              )}
            </div>

            {/* Price Breakdown */}
            <div className="d-flex flex-column gap-2 mb-3">
              <div className="d-flex justify-content-between text-muted small">
                <span>Subtotal ({selectedCount} selected {selectedCount === 1 ? 'unit' : 'units'})</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>

              {productSavings > 0 && (
                <div className="d-flex justify-content-between text-success small">
                  <span>Product Savings</span>
                  <span>- {formatCurrency(productSavings)}</span>
                </div>
              )}

              {promoDiscount > 0 && (
                <div className="d-flex justify-content-between text-success small">
                  <span>Promo Discount ({promoCode?.code})</span>
                  <span>- {formatCurrency(promoDiscount)}</span>
                </div>
              )}

              <div className="d-flex justify-content-between text-muted small">
                <span>{gstLabel} ({gstPercentage}%)</span>
                <span>{gstAmount > 0 ? `+ ${formatCurrency(gstAmount)}` : formatCurrency(0)}</span>
              </div>

              <div className="d-flex justify-content-between text-muted small">
                <span>Estimated Shipping</span>
                <span>{shipping === 0 ? <strong className="text-success">FREE</strong> : formatCurrency(shipping)}</span>
              </div>
            </div>

            <div className="d-flex justify-content-between align-items-baseline pt-3 border-top mb-4">
              <span className="fw-bold fs-5">Estimated Total</span>
              <span className="display-6 fw-bold text-primary">{formatCurrency(total)}</span>
            </div>

            <button
              type="button"
              disabled={selectedItems.length === 0 || hasInactiveSelected}
              className="btn btn-tw-primary w-100 py-3 rounded-pill fw-bold fs-6 d-flex align-items-center justify-content-center gap-2 mb-2"
              onClick={() => {
                if (selectedItems.length === 0 || hasInactiveSelected) return;
                if (!isLoggedIn) {
                  navigate('/login', { state: { from: '/checkout' } });
                } else {
                  navigate('/checkout');
                }
              }}
            >
              <span>
                {hasInactiveSelected
                  ? 'Remove or uncheck inactive items'
                  : selectedItems.length === 0
                  ? 'Select at least 1 product'
                  : isLoggedIn
                  ? `Proceed to Checkout (${selectedItems.length})`
                  : `Sign In to Checkout (${selectedItems.length})`}
              </span>
              <ArrowRight size={18} />
            </button>
            {hasInactiveSelected ? (
              <div className="text-danger text-center small mb-2">
                <div>Inactive items cannot be checked out.</div>
                <button
                  type="button"
                  onClick={removeInactiveItems}
                  className="btn btn-link btn-sm text-danger fw-bold p-0 text-decoration-underline"
                >
                  Remove inactive items now
                </button>
              </div>
            ) : selectedItems.length === 0 && (
              <p className="text-danger text-center small mb-2">
                Check at least one product checkbox above to continue to payment.
              </p>
            )}

            <div className="text-center">
              <small className="text-muted d-flex align-items-center justify-content-center gap-1">
                <ShieldCheck size={14} className="text-success" />
                <span>Safe &amp; Secure Checkout</span>
              </small>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default CartPage;
