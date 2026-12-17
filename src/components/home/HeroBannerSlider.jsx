import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  ArrowRight,
  Star,
  Flame,
  ShieldCheck,
  Truck,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  GraduationCap,
} from 'lucide-react';
import { getBannerTheme } from '../../services/bannerService';

const DEFAULT_FALLBACK_SLIDE = {
  id: 'default-hero',
  title: 'Spark Curiosity, Build Dreams & Unwrap Joy!',
  subtitle:
    'Discover over 1,000+ safe, non-toxic educational kits, LEGO building sets, RC high-speed cars, cuddly plushes, and interactive family board games.',
  badgeText: "India's Happiest Toy Destination",
  discountLabel: 'Up to 25% OFF',
  couponCode: 'TOYJOY10',
  imageUrl:
    'https://i.etsystatic.com/66558843/r/il/51f202/8415066900/il_794xN.8415066900_8l9h.jpg',
  ctaLabel: 'Explore All Toys',
  targetUrl: '/products',
  themeColor: 'ocean-blue',
};

export const HeroBannerSlider = ({ slides = [] }) => {
  const effectiveSlides = useMemo(
    () => (slides.length > 0 ? slides : [DEFAULT_FALLBACK_SLIDE]),
    [slides]
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [copiedCode, setCopiedCode] = useState('');
  const touchStartXRef = useRef(null);

  const safeIndex = activeIndex >= effectiveSlides.length ? 0 : activeIndex;
  const current = effectiveSlides[safeIndex];
  const theme = getBannerTheme(current?.themeColor);
  const hasMultiple = effectiveSlides.length > 1;

  useEffect(() => {
    effectiveSlides.forEach((slide) => {
      if (slide?.imageUrl) {
        const img = new window.Image();
        img.src = slide.imageUrl;
      }
    });
  }, [effectiveSlides]);

  useEffect(() => {
    if (!hasMultiple || isPaused) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % effectiveSlides.length);
    }, 10000);
    return () => clearInterval(timer);
  }, [hasMultiple, isPaused, effectiveSlides.length]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + effectiveSlides.length) % effectiveSlides.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % effectiveSlides.length);
  };

  const handleCopyCoupon = (code) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2200);
  };

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (!hasMultiple || touchStartXRef.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX !== 'number') return;
    const delta = touchStartXRef.current - endX;
    if (Math.abs(delta) > 45) {
      if (delta > 0) goNext();
      else goPrev();
    }
    touchStartXRef.current = null;
  };

  return (
    <section
      className="py-4 py-lg-5 position-relative overflow-hidden transition-all"
      style={{
        background: theme.heroBg,
        borderBottom: '1px solid rgba(0,0,0,0.06)',
      }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-label="Featured promotions carousel"
    >
      <div className="container py-2 py-lg-4 position-relative">
        <div className="row align-items-center g-4 g-lg-5">
          {/* Left Content Column */}
          <div className="col-lg-6 text-center text-lg-start">
            <div className="d-flex flex-wrap align-items-center justify-content-center justify-content-lg-start gap-2 mb-3">
              {current.badgeText && (
                <div
                  className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill shadow-sm bg-white border"
                  style={{ fontSize: '0.85rem', fontWeight: 700, color: theme.accent }}
                >
                  <Sparkles size={15} />
                  <span>{current.badgeText}</span>
                </div>
              )}
              {current.discountLabel && (
                <span
                  className="badge rounded-pill px-3 py-2 fw-bold shadow-sm"
                  style={{ backgroundColor: theme.badgeBg, color: theme.badgeColor, fontSize: '0.78rem' }}
                >
                  {current.discountLabel}
                </span>
              )}
            </div>

            <h1 className="hero-title fw-bolder mb-3 text-dark">
              {current.title}
            </h1>

            {current.subtitle && (
              <p className="lead text-muted mb-4 fs-6 pe-lg-4">
                {current.subtitle}
              </p>
            )}

            <div className="d-flex flex-wrap gap-2 gap-sm-3 justify-content-center justify-content-lg-start align-items-center">
              <Link
                to={current.targetUrl || '/products'}
                className="btn btn-tw-primary px-4 py-2 py-sm-3 fs-6"
              >
                <span>{current.ctaLabel || 'Explore All Toys'}</span>
                <ArrowRight size={18} />
              </Link>

              <Link
                to="/categories/educational-toys"
                className="btn btn-tw-secondary px-4 py-2 py-sm-3 fs-6"
              >
                <GraduationCap size={18} />
                <span>STEM &amp; Smart Kits</span>
              </Link>

              {current.couponCode && (
                <button
                  type="button"
                  onClick={() => handleCopyCoupon(current.couponCode)}
                  className="btn btn-white bg-white border rounded-pill px-3 py-2 shadow-sm d-inline-flex align-items-center gap-2 fw-bold small"
                  title="Copy coupon code"
                >
                  <span className="text-muted fw-semibold">Code:</span>
                  <span className="text-primary">{current.couponCode}</span>
                  {copiedCode === current.couponCode ? (
                    <Check size={14} className="text-success" />
                  ) : (
                    <Copy size={14} className="text-muted" />
                  )}
                </button>
              )}
            </div>

            {/* Trust Highlights */}
            <div className="d-flex flex-wrap justify-content-center justify-content-lg-start gap-3 gap-md-4 mt-4 pt-2 text-muted small">
              <div className="d-flex align-items-center gap-1">
                <Truck size={16} className="text-primary" />
                <span>Free Pan-India Delivery</span>
              </div>
              <div className="d-flex align-items-center gap-1">
                <ShieldCheck size={16} className="text-success" />
                <span>BIS Non-Toxic Certified</span>
              </div>
              <div className="d-flex align-items-center gap-1">
                <Star size={16} className="text-warning" fill="#fbbf24" />
                <span>4.9/5 from 10k+ Parents</span>
              </div>
            </div>
          </div>

          {/* Right Image Showcase Column */}
          <div className="col-lg-6 text-center">
            <div className="position-relative mx-auto tw-hero-showcase">
              <img
                src={current.imageUrl}
                alt={current.title}
                className="rounded-5 shadow-lg w-100 object-fit-cover tw-hero-img"
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_FALLBACK_SLIDE.imageUrl;
                }}
              />

              {/* Floating badge top */}
              <div className="position-absolute tw-hero-badge-top bg-white rounded-4 p-2 p-md-3 shadow-lg d-none d-sm-flex align-items-center gap-2 gap-md-3 animate-float border">
                <div className="rounded-circle p-2 bg-warning-subtle text-warning">
                  <Sparkles size={20} />
                </div>
                <div className="text-start">
                  <div className="fw-bold small">{current.badgeText || '100% Kid Safe'}</div>
                  <small className="text-muted">Eco-friendly materials</small>
                </div>
              </div>

              {/* Floating badge bottom */}
              <div className="position-absolute tw-hero-badge-bottom bg-white rounded-4 p-2 p-md-3 shadow-lg d-flex align-items-center gap-2 gap-md-3 border">
                <div className="rounded-circle p-2 bg-primary-subtle text-primary">
                  <Flame size={20} />
                </div>
                <div className="text-start">
                  <div className="fw-bold small">{current.discountLabel || 'Up to 25% OFF'}</div>
                  <small className="text-muted">
                    {current.couponCode ? `Use code: ${current.couponCode}` : 'Limited time festive savings'}
                  </small>
                </div>
              </div>

              {/* Slider Prev / Next Controls */}
              {hasMultiple && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous slide"
                    className="btn btn-white bg-white bg-opacity-90 border shadow rounded-circle d-flex align-items-center justify-content-center position-absolute top-50 start-0 translate-middle-y ms-2"
                    style={{ width: '40px', height: '40px', zIndex: 4 }}
                  >
                    <ChevronLeft size={20} className="text-dark" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next slide"
                    className="btn btn-white bg-white bg-opacity-90 border shadow rounded-circle d-flex align-items-center justify-content-center position-absolute top-50 end-0 translate-middle-y me-2"
                    style={{ width: '40px', height: '40px', zIndex: 4 }}
                  >
                    <ChevronRight size={20} className="text-dark" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Dot Indicators & Counter */}
        {hasMultiple && (
          <div className="d-flex align-items-center justify-content-center gap-2 mt-4">
            {effectiveSlides.map((slide, idx) => (
              <button
                key={slide.id || idx}
                type="button"
                aria-label={`Go to slide ${idx + 1}: ${slide.title}`}
                onClick={() => setActiveIndex(idx)}
                className="border-0 rounded-pill transition-all p-0"
                style={{
                  width: idx === safeIndex ? '30px' : '10px',
                  height: '10px',
                  backgroundColor: idx === safeIndex ? theme.accent : '#cbd5e1',
                  cursor: 'pointer',
                  transition: 'all 0.25s ease',
                }}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default HeroBannerSlider;
