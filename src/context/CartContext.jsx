import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { getStorageItem, setStorageItem } from '../utils/storage';
import { useAuth } from './AuthContext';
import { cartService } from '../services/cartService';
import { gstService } from '../services/gstService';
import { couponService } from '../services/couponService';

const CartContext = createContext();
const CART_STORAGE_KEY = 'OO Toys_cart';
const PROMO_STORAGE_KEY = 'OO Toys_promo';
const GST_STORAGE_KEY = 'OO Toys_gst_settings';

const DEFAULT_GST_SETTINGS = {
  enabled: true,
  gstPercentage: 5,
  gstLabel: 'GST',
  applyToAllProducts: true,
};

const VALID_PROMOS = {
  TOYJOY10: { type: 'percent', value: 10, label: '10% OFF Special Joy Discount' },
  SUPERKID: { type: 'flat', value: 300, minOrder: 1500, label: '₹300 OFF SuperKid Bonus' },
  FIRSTTOY: { type: 'percent', value: 15, label: '15% First Order Welcome' },
};

const mapBackendCartItems = (serverItems) => {
  if (!Array.isArray(serverItems)) return [];
  return serverItems.map((item) => ({
    id: item.productId,
    cartItemId: item.id,
    name: item.productName,
    sku: item.productSku,
    category: 'Educational Toys',
    price: Number(item.unitPrice),
    discountedPrice: Number(item.unitPrice),
    discountPercentage: 0,
    image: item.imageUrl || 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=600&q=80',
    stock: item.availableStock,
    quantity: item.quantity,
    selected: item.selected !== false,
    productActive: item.productActive !== false,
    categoryActive: item.categoryActive !== false,
    unavailableReason: item.unavailableReason || null,
  }));
};

const isItemInactive = (item) => item?.productActive === false || item?.categoryActive === false;

export const CartProvider = ({ children }) => {
  const { isLoggedIn } = useAuth();
  const [cartItems, setCartItems] = useState(() => getStorageItem(CART_STORAGE_KEY, []));
  const [promoCode, setPromoCode] = useState(() => getStorageItem(PROMO_STORAGE_KEY, null));
  const [gstSettings, setGstSettings] = useState(() => getStorageItem(GST_STORAGE_KEY, DEFAULT_GST_SETTINGS));
  const [notification, setNotification] = useState(null);
  const hasSyncedRef = useRef(false);

  const refreshGstSettings = async () => {
    try {
      const data = await gstService.getGstSettings();
      if (data) {
        const normalized = {
          enabled: data.enabled !== false,
          gstPercentage: Number(data.gstPercentage ?? 0),
          gstLabel: data.gstLabel || 'GST',
          applyToAllProducts: data.applyToAllProducts !== false,
        };
        setGstSettings(normalized);
        setStorageItem(GST_STORAGE_KEY, normalized);
      }
    } catch (err) {
      console.warn('Could not load store GST settings:', err.message);
    }
  };

  const updateLocalGstSettings = (data) => {
    if (!data) return;
    const normalized = {
      enabled: data.enabled !== false,
      gstPercentage: Number(data.gstPercentage ?? 0),
      gstLabel: data.gstLabel || 'GST',
      applyToAllProducts: data.applyToAllProducts !== false,
    };
    setGstSettings(normalized);
    setStorageItem(GST_STORAGE_KEY, normalized);
  };

  useEffect(() => {
    refreshGstSettings();
  }, []);

  // Sync cart from backend when user logs in (and push guest items if backend cart is empty)
  useEffect(() => {
    if (!isLoggedIn) {
      hasSyncedRef.current = false;
      return;
    }
    if (hasSyncedRef.current) return;
    hasSyncedRef.current = true;

    const syncCart = async () => {
      try {
        const serverCart = await cartService.getCart();
        const serverItems = Array.isArray(serverCart?.items) ? serverCart.items : [];
        const localItems = getStorageItem(CART_STORAGE_KEY, []);

        if (serverItems.length === 0 && localItems.length > 0) {
          for (const item of localItems) {
            try {
              await cartService.addItem(item.id, item.quantity);
            } catch (e) {
              console.warn(`Could not sync item ${item.id} to server cart:`, e.message);
            }
          }
          const updated = await cartService.getCart();
          if (updated && Array.isArray(updated.items) && updated.items.length > 0) {
            setCartItems(mapBackendCartItems(updated.items));
          }
        } else if (serverItems.length > 0) {
          setCartItems(mapBackendCartItems(serverItems));
        }
      } catch (err) {
        console.warn('Backend cart sync note:', err.message);
      }
    };

    syncCart();
  }, [isLoggedIn]);

  useEffect(() => {
    setStorageItem(CART_STORAGE_KEY, cartItems);
  }, [cartItems]);

  useEffect(() => {
    if (promoCode) {
      setStorageItem(PROMO_STORAGE_KEY, promoCode);
    } else {
      localStorage.removeItem(PROMO_STORAGE_KEY);
    }
  }, [promoCode]);

  const showToast = (message, type = 'success') => {
    setNotification({ message, type, id: Date.now() });
    setTimeout(() => {
      setNotification(null);
    }, 3000);
  };

  /**
   * Add product to cart with chosen quantity
   */
  const addToCart = async (product, quantity = 1) => {
    if (product?.isActive === false || product?.categoryActive === false) {
      showToast(`"${product?.name || 'This product'}" is currently inactive and cannot be added to cart.`, 'error');
      return;
    }

    const qty = Math.max(1, parseInt(quantity, 10) || 1);
    const existingIndex = cartItems.findIndex((item) => item.id === product.id);
    const discountedPrice = product.discountPercentage > 0
      ? Math.round(product.price - (product.price * product.discountPercentage) / 100)
      : product.price;

    let updatedList;
    if (existingIndex > -1) {
      updatedList = [...cartItems];
      const newQty = updatedList[existingIndex].quantity + qty;
      updatedList[existingIndex] = {
        ...updatedList[existingIndex],
        quantity: newQty,
        selected: true,
      };
      showToast(`Updated "${product.name}" quantity to ${newQty}!`);
    } else {
      const newItem = {
        id: product.id,
        name: product.name,
        sku: product.sku,
        category: product.category,
        price: product.price,
        discountedPrice,
        discountPercentage: product.discountPercentage || 0,
        image: product.image,
        stock: product.stock,
        quantity: qty,
        selected: true,
      };
      showToast(`Added "${product.name}" to your cart! 🛍️`);
      updatedList = [...cartItems, newItem];
    }
    setCartItems(updatedList);

    // Call backend API if authenticated
    if (isLoggedIn) {
      try {
        const serverCart = await cartService.addItem(product.id, qty);
        if (serverCart && Array.isArray(serverCart.items)) {
          setCartItems(mapBackendCartItems(serverCart.items));
        }
      } catch (err) {
        console.warn('Backend cart item add failed:', err.message);
      }
    }
  };

  /**
   * Update quantity of a product
   */
  const updateQuantity = async (productId, newQuantity) => {
    const qty = parseInt(newQuantity, 10);
    if (qty <= 0) {
      removeFromCart(productId);
      return;
    }

    const item = cartItems.find((i) => i.id === productId);
    setCartItems((prevItems) =>
      prevItems.map((it) =>
        it.id === productId ? { ...it, quantity: qty } : it
      )
    );

    if (isLoggedIn && item?.cartItemId) {
      try {
        const serverCart = await cartService.updateItem(item.cartItemId, qty);
        if (serverCart && Array.isArray(serverCart.items)) {
          setCartItems(mapBackendCartItems(serverCart.items));
        }
      } catch (err) {
        console.warn('Backend cart quantity update failed:', err.message);
      }
    }
  };

  /**
   * Remove product from cart
   */
  const removeFromCart = async (productId) => {
    const itemToRemove = cartItems.find((item) => item.id === productId);
    if (itemToRemove) {
      showToast(`Removed "${itemToRemove.name}" from cart.`);
    }

    setCartItems((prevItems) => prevItems.filter((item) => item.id !== productId));

    if (isLoggedIn && itemToRemove?.cartItemId) {
      try {
        await cartService.removeItem(itemToRemove.cartItemId);
      } catch (err) {
        console.warn('Backend cart item remove failed:', err.message);
      }
    }
  };

  /**
   * Toggle selection state of an individual cart item (syncs to backend when logged in)
   */
  const toggleSelectItem = async (productId) => {
    const target = cartItems.find((item) => item.id === productId);
    if (!target) return;
    const nextSelected = target.selected === false;

    if (nextSelected && isItemInactive(target)) {
      showToast(
        target.unavailableReason || `"${target.name}" is inactive and cannot be selected for checkout.`,
        'error'
      );
      return;
    }

    setCartItems((prev) =>
      prev.map((item) =>
        item.id === productId ? { ...item, selected: nextSelected } : item
      )
    );

    if (isLoggedIn && target.cartItemId) {
      try {
        const serverCart = await cartService.toggleItemSelection(target.cartItemId, nextSelected);
        if (serverCart && Array.isArray(serverCart.items)) {
          setCartItems(mapBackendCartItems(serverCart.items));
        }
      } catch (err) {
        console.warn('Backend cart item selection update failed:', err.message);
      }
    }
  };

  /**
   * Select or deselect all active cart items (syncs to backend when logged in)
   */
  const toggleSelectAll = async (forceSelected = null) => {
    const activeItems = cartItems.filter((item) => !isItemInactive(item));
    const currentlyAllSelected =
      activeItems.length > 0 && activeItems.every((item) => item.selected !== false);
    const nextSelected = forceSelected !== null ? Boolean(forceSelected) : !currentlyAllSelected;

    setCartItems((prev) =>
      prev.map((item) => ({
        ...item,
        selected: nextSelected ? !isItemInactive(item) : false,
      }))
    );

    if (nextSelected && cartItems.some(isItemInactive)) {
      showToast('Inactive items were left unselected because they cannot be checked out.', 'error');
    }

    if (isLoggedIn && cartItems.length > 0) {
      try {
        const serverCart = await cartService.setAllSelection(nextSelected);
        if (serverCart && Array.isArray(serverCart.items)) {
          setCartItems(mapBackendCartItems(serverCart.items));
        }
      } catch (err) {
        console.warn('Backend bulk cart selection failed:', err.message);
      }
    }
  };

  /**
   * Refresh cart items from backend to get latest product/category active flags
   */
  const refreshCart = async () => {
    if (!isLoggedIn) return;
    try {
      const serverCart = await cartService.getCart();
      if (serverCart && Array.isArray(serverCart.items)) {
        setCartItems(mapBackendCartItems(serverCart.items));
      }
    } catch (err) {
      console.warn('Cart refresh warning:', err.message);
    }
  };

  /**
   * Remove all inactive/unavailable products from cart
   */
  const removeInactiveItems = async () => {
    const toRemove = cartItems.filter(isItemInactive);
    if (toRemove.length === 0) return;

    const removeProductIds = new Set(toRemove.map((i) => i.id));
    setCartItems((prev) => prev.filter((item) => !removeProductIds.has(item.id)));
    showToast(`Removed ${toRemove.length} inactive ${toRemove.length === 1 ? 'item' : 'items'} from cart.`);

    if (isLoggedIn) {
      const serverIds = toRemove.map((i) => i.cartItemId).filter(Boolean);
      if (serverIds.length > 0) {
        try {
          const serverCart = await cartService.removeBatch(serverIds);
          if (serverCart && Array.isArray(serverCart.items)) {
            setCartItems(mapBackendCartItems(serverCart.items));
          }
        } catch (err) {
          console.warn('Backend remove inactive items failed:', err.message);
        }
      }
    }
  };

  /**
   * Remove all currently checked items from cart
   */
  const removeSelectedItems = async () => {
    const toRemove = cartItems.filter((item) => item.selected !== false);
    if (toRemove.length === 0) return;

    const removeProductIds = new Set(toRemove.map((i) => i.id));
    setCartItems((prev) => prev.filter((item) => !removeProductIds.has(item.id)));
    showToast(`Removed ${toRemove.length} selected ${toRemove.length === 1 ? 'item' : 'items'} from cart.`);

    if (isLoggedIn) {
      const serverIds = toRemove.map((i) => i.cartItemId).filter(Boolean);
      if (serverIds.length > 0) {
        try {
          const serverCart = await cartService.removeBatch(serverIds);
          if (serverCart && Array.isArray(serverCart.items)) {
            setCartItems(mapBackendCartItems(serverCart.items));
          }
        } catch (err) {
          console.warn('Backend batch remove failed:', err.message);
        }
      }
    }
  };

  /**
   * Remove only ordered items after successful checkout, keeping unselected items in cart
   */
  const removeOrderedItems = async (orderedProductIds = []) => {
    const idSet = new Set(orderedProductIds);
    setCartItems((prev) => prev.filter((item) => !idSet.has(item.id)));
    setPromoCode(null);

    if (isLoggedIn) {
      try {
        const serverCart = await cartService.getCart();
        if (serverCart && Array.isArray(serverCart.items)) {
          setCartItems(mapBackendCartItems(serverCart.items));
        }
      } catch (err) {
        console.warn('Post-checkout cart refresh warning:', err.message);
      }
    }
  };

  /**
   * Clear all items
   */
  const clearCart = async () => {
    setCartItems([]);
    setPromoCode(null);

    if (isLoggedIn) {
      try {
        await cartService.clearCart();
      } catch (err) {
        console.warn('Backend clear cart failed:', err.message);
      }
    }
  };

  /**
   * Apply promotional coupon code (validates against backend /api/v1/coupons/validate first)
   */
  const applyPromoCode = async (code) => {
    const cleanCode = code ? code.trim().toUpperCase() : '';
    if (!cleanCode) {
      return { success: false, message: 'Please enter a coupon code.' };
    }

    try {
      const result = await couponService.validateCoupon(cleanCode, subtotal);
      if (result?.valid) {
        const type = result.discountType === 'FIXED_AMOUNT' ? 'flat' : 'percent';
        const val = Number(result.discountValue ?? result.discountAmount ?? 0);
        setPromoCode({
          code: result.code || cleanCode,
          type,
          value: val,
          minOrder: Number(result.minOrderAmount || 0),
          maxDiscount: result.maxDiscountAmount != null ? Number(result.maxDiscountAmount) : null,
          label: result.message || `${result.code || cleanCode} applied`,
          fromBackend: true,
        });
        showToast(`Promo "${result.code || cleanCode}" applied successfully! 🎉`);
        return { success: true, message: result.message || 'Promo applied successfully!' };
      }
      return { success: false, message: result?.message || 'Invalid or expired coupon code.' };
    } catch (err) {
      // Fallback only when backend is unreachable
      if (!err.response && VALID_PROMOS[cleanCode]) {
        setPromoCode({ code: cleanCode, ...VALID_PROMOS[cleanCode] });
        showToast(`Promo "${cleanCode}" applied successfully! 🎉`);
        return { success: true, message: 'Promo applied successfully!' };
      }
      const errMsg = err.response?.data?.message || 'Invalid or expired coupon code.';
      return { success: false, message: errMsg };
    }
  };

  const removePromoCode = () => {
    setPromoCode(null);
    showToast('Promo code removed.');
  };

  // Calculations (totals compute exclusively over selected items for checkout)
  const selectedItems = cartItems.filter((item) => item.selected !== false);
  const inactiveItems = cartItems.filter(isItemInactive);
  const hasInactiveInCart = inactiveItems.length > 0;
  const hasInactiveSelected = selectedItems.some(isItemInactive);
  const activeCartItems = cartItems.filter((item) => !isItemInactive(item));
  const allSelected =
    activeCartItems.length > 0 && activeCartItems.every((item) => item.selected !== false);

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const selectedCount = selectedItems.reduce((sum, item) => sum + item.quantity, 0);

  const subtotal = selectedItems.reduce(
    (sum, item) => sum + item.discountedPrice * item.quantity,
    0
  );

  const originalTotal = selectedItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const productSavings = originalTotal - subtotal;

  // Shipping: Free above ₹999, else ₹99
  const shipping = subtotal === 0 || subtotal >= 999 ? 0 : 99;

  // Coupon discount calculation
  let promoDiscount = 0;
  if (promoCode && subtotal > 0) {
    if (!promoCode.minOrder || subtotal >= promoCode.minOrder) {
      if (promoCode.type === 'percent') {
        promoDiscount = Math.round((subtotal * promoCode.value) / 100);
        if (promoCode.maxDiscount != null && promoDiscount > promoCode.maxDiscount) {
          promoDiscount = Math.round(promoCode.maxDiscount);
        }
      } else if (promoCode.type === 'flat') {
        promoDiscount = Math.min(subtotal, promoCode.value);
      }
    }
  }

  // Dynamic GST calculation from admin settings
  const gstEnabled = gstSettings?.enabled !== false;
  const gstPercentage = gstEnabled ? Number(gstSettings?.gstPercentage || 0) : 0;
  const gstLabel = gstSettings?.gstLabel || 'GST';
  const showGstOnProducts = gstEnabled && gstPercentage > 0 && gstSettings?.applyToAllProducts !== false;
  const taxableAmount = Math.max(0, subtotal - promoDiscount);
  const gstAmount = gstEnabled && gstPercentage > 0 ? Math.round((taxableAmount * gstPercentage) / 100) : 0;

  const total = taxableAmount + gstAmount + shipping;

  return (
    <CartContext.Provider
      value={{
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
        gstSettings,
        gstEnabled,
        gstPercentage,
        gstLabel,
        gstAmount,
        showGstOnProducts,
        total,
        notification,
        addToCart,
        updateQuantity,
        removeFromCart,
        toggleSelectItem,
        toggleSelectAll,
        removeSelectedItems,
        removeInactiveItems,
        removeOrderedItems,
        refreshCart,
        clearCart,
        applyPromoCode,
        removePromoCode,
        refreshGstSettings,
        updateLocalGstSettings,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
