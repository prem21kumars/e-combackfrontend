import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingCart, Star, Check, Share2, Zap } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { formatCurrency } from '../../utils/formatters';
import ShareProductModal from './ShareProductModal';

export const ProductCard = ({ product }) => {
  const { addToCart, showGstOnProducts, gstPercentage, gstLabel } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const navigate = useNavigate();
  const [isAdded, setIsAdded] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [imgSrc, setImgSrc] = useState(product.image);

  if (!product) return null;

  const isFavorited = isInWishlist(product.id);
  const discountedPrice = product.discountPercentage > 0
    ? Math.round(product.price - (product.price * product.discountPercentage) / 100)
    : product.price;

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product, 1);
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 1500);
  };

  const handleToggleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product);
  };

  const handleBuyNow = (e) => {
    e.preventDefault();
    e.stopPropagation();
    navigate(`/checkout?mode=buy-now&productId=${product.id}&qty=1`, {
      state: { buyNowProduct: product },
    });
  };

  const handleImageError = () => {
    // Graceful fallback image
    setImgSrc('https://i.etsystatic.com/66558843/r/il/51f202/8415066900/il_794xN.8415066900_8l9h.jpg');
  };

  return (
    <div className="tw-card h-100 d-flex flex-column position-relative">
      {/* Top badges */}
      <div className="position-absolute top-0 start-0 m-2 m-sm-3 d-flex flex-column gap-1" style={{ zIndex: 2 }}>
        {(product.isActive === false || product.categoryActive === false) && (
          <span className="badge bg-danger rounded-pill px-2 py-1 fw-bold shadow-sm">
            Out of Stock
          </span>
        )}
        {product.discountPercentage > 0 && (
          <span className="tw-badge tw-badge-sale">
            {product.discountPercentage}% OFF
          </span>
        )}
        {product.isNewArrival && (
          <span className="tw-badge tw-badge-new">
            New
          </span>
        )}
        {product.isFeatured && (
          <span className="tw-badge tw-badge-featured">
            Featured
          </span>
        )}
      </div>

      {/* Wishlist Heart & Share Action buttons */}
      <div
        className="position-absolute top-0 end-0 m-2 m-sm-3 d-flex flex-column gap-2"
        style={{ zIndex: 3 }}
      >
        <button
          type="button"
          className="btn p-2 rounded-circle bg-white shadow-sm border-0 d-flex align-items-center justify-content-center"
          onClick={handleToggleWishlist}
          title={isFavorited ? 'Remove from Wishlist' : 'Add to Wishlist'}
          aria-label={isFavorited ? `Remove ${product.name} from Wishlist` : `Add ${product.name} to Wishlist`}
          style={{ width: '34px', height: '34px' }}
        >
          <Heart 
            size={18} 
            className={isFavorited ? 'text-danger' : 'text-muted'} 
            fill={isFavorited ? '#ff6b6b' : 'none'} 
          />
        </button>

        <button
          type="button"
          className="btn p-2 rounded-circle bg-white shadow-sm border-0 d-flex align-items-center justify-content-center"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setShareOpen(true);
          }}
          title="Share with friends"
          aria-label={`Share ${product.name}`}
          style={{ width: '34px', height: '34px' }}
        >
          <Share2 size={16} className="text-primary" />
        </button>
      </div>

      <ShareProductModal
        product={product}
        open={shareOpen}
        onClose={() => setShareOpen(false)}
      />

      {/* Product Image Link */}
      <Link 
        to={`/products/${product.id}`}
        className="d-block overflow-hidden position-relative bg-light text-center tw-product-card-img"
      >
        <img
          src={imgSrc}
          alt={product.name}
          onError={handleImageError}
          className="w-100 h-100"
          style={{ 
            objectFit: 'cover',
            transition: 'transform 0.4s ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.06)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
          loading="lazy"
        />
      </Link>

      {/* Card Body */}
      <div className="p-3 d-flex flex-column flex-grow-1 justify-content-between">
        <div>
          {/* Category & Age pill */}
          <div className="d-flex align-items-center justify-content-between gap-1 mb-2">
            <span className="text-muted small fw-semibold text-truncate">
              {product.category}
            </span>
            <span className="tw-age-pill">
              Age {product.ageGroup}
            </span>
          </div>

          {/* Title */}
          <h6 className="card-title fw-bold mb-2">
            <Link 
              to={`/products/${product.id}`} 
              className="text-dark hover-primary text-decoration-none"
              style={{
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                minHeight: '2.5rem',
                fontSize: '0.98rem',
              }}
            >
              {product.name}
            </Link>
          </h6>

          {/* Rating */}
          <div className="d-flex align-items-center gap-1 mb-2">
            <div className="d-flex text-warning">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  size={14}
                  fill={i < Math.floor(product.rating || 5) ? '#fbbf24' : 'none'}
                  stroke="#fbbf24"
                />
              ))}
            </div>
            <span className="small fw-bold text-dark ms-1">{product.rating}</span>
            <span className="text-muted small">({product.reviewsCount || 40})</span>
          </div>
        </div>

        {/* Pricing & Add To Cart Button */}
        <div className="pt-2 border-top mt-2">
          <div className="d-flex align-items-baseline justify-content-between gap-2 mb-3">
            <div className="d-flex align-items-baseline gap-2">
              <span className="fw-bolder fs-5 text-dark">
                {formatCurrency(discountedPrice)}
              </span>
              {product.discountPercentage > 0 && (
                <span className="text-muted text-decoration-line-through small">
                  {formatCurrency(product.price)}
                </span>
              )}
            </div>
            {showGstOnProducts && (
              <span className="badge bg-light text-secondary border" style={{ fontSize: '0.7rem' }}>
                + {gstPercentage}% {gstLabel}
              </span>
            )}
          </div>

          <div className="d-flex flex-column gap-2">
            {product.isActive === false || product.categoryActive === false ? (
              <button
                type="button"
                disabled
                className="btn btn-secondary w-100 rounded-pill py-2 fw-bold"
                style={{ fontSize: '0.88rem' }}
              >
                Out of Stock
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className={`btn w-100 rounded-pill py-2 fw-bold d-flex align-items-center justify-content-center gap-2 ${
                    isAdded ? 'btn-success' : 'btn-tw-primary'
                  }`}
                  onClick={handleAddToCart}
                  style={{ fontSize: '0.88rem' }}
                >
                  {isAdded ? (
                    <>
                      <Check size={16} />
                      <span>Added!</span>
                    </>
                  ) : (
                    <>
                      <ShoppingCart size={16} />
                      <span>Add to Cart</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="btn btn-tw-yellow w-100 rounded-pill py-2 fw-bold d-flex align-items-center justify-content-center gap-2"
                  onClick={handleBuyNow}
                  style={{ fontSize: '0.88rem' }}
                >
                  <Zap size={15} />
                  <span>Buy It Now</span>
                </button>
              </>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default ProductCard;
