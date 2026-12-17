import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ArrowRight, Copy, Check, CalendarClock } from 'lucide-react';
import { getBannerTheme } from '../../services/bannerService';

const formatEndDate = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const SeasonalOffersSection = ({ offers = [] }) => {
  const [copiedId, setCopiedId] = useState(null);

  if (!Array.isArray(offers) || offers.length === 0) {
    return null;
  }

  const handleCopy = (id, code) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2200);
  };

  return (
    <section className="container py-5" aria-label="Seasonal promotions and special offers">
      <div className="d-flex flex-column flex-md-row align-items-md-end justify-content-between mb-4 gap-2">
        <div>
          <span
            className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle px-3 py-1 rounded-pill fw-bold text-uppercase d-inline-flex align-items-center gap-1"
            style={{ fontSize: '0.75rem' }}
          >
            <Sparkles size={13} />
            <span>Special Offers &amp; Seasonal Promotions</span>
          </span>
          <h2 className="section-title fw-bolder mt-2 mb-0">
            Festive Deals &amp; Toy Celebrations
          </h2>
        </div>
        <Link
          to="/products?specialOffer=true"
          className="text-primary fw-bold text-decoration-none d-inline-flex align-items-center gap-1"
        >
          <span>View All Offers</span>
          <ArrowRight size={16} />
        </Link>
      </div>

      <div className="row g-3 g-md-4">
        {offers.map((offer) => {
          const theme = getBannerTheme(offer.themeColor);
          const validUntil = formatEndDate(offer.endsAt);

          return (
            <div key={offer.id} className="col-12 col-md-6 col-xl-4">
              <div
                className="rounded-4 overflow-hidden shadow-sm border-0 h-100 d-flex flex-column text-white position-relative"
                style={{ background: theme.cardGradient }}
              >
                {/* Offer Image Header */}
                <div className="position-relative" style={{ height: '185px', overflow: 'hidden' }}>
                  <img
                    src={offer.imageUrl}
                    alt={offer.title}
                    className="w-100 h-100 object-fit-cover"
                    style={{ transition: 'transform 0.35s ease' }}
                    onError={(e) => {
                      e.currentTarget.src =
                        'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=800&q=80';
                    }}
                  />
                  <div
                    className="position-absolute top-0 start-0 w-100 h-100"
                    style={{
                      background: 'linear-gradient(180deg, rgba(15,23,42,0.12) 0%, rgba(15,23,42,0.58) 100%)',
                    }}
                  />

                  <div className="position-absolute top-0 start-0 end-0 p-3 d-flex align-items-center justify-content-between gap-2">
                    {offer.badgeText && (
                      <span className="badge bg-white text-dark rounded-pill px-3 py-1 fw-bold shadow-sm">
                        {offer.badgeText}
                      </span>
                    )}
                    {offer.discountLabel && (
                      <span className="badge bg-warning text-dark rounded-pill px-3 py-1 fw-bolder shadow-sm">
                        {offer.discountLabel}
                      </span>
                    )}
                  </div>
                </div>

                {/* Offer Body */}
                <div className="p-4 d-flex flex-column flex-grow-1 justify-content-between gap-3">
                  <div>
                    <h4 className="fw-bolder mb-2 text-white">{offer.title}</h4>
                    {offer.subtitle && (
                      <p className="small text-white text-opacity-75 mb-0">
                        {offer.subtitle}
                      </p>
                    )}
                  </div>

                  <div className="d-flex flex-column gap-2 pt-2 border-top border-white border-opacity-25">
                    {validUntil && (
                      <div className="small text-white text-opacity-75 d-flex align-items-center gap-1">
                        <CalendarClock size={14} />
                        <span>Valid until {validUntil}</span>
                      </div>
                    )}

                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                      {offer.couponCode ? (
                        <button
                          type="button"
                          onClick={() => handleCopy(offer.id, offer.couponCode)}
                          className="btn btn-sm bg-black bg-opacity-25 text-white border border-white border-opacity-25 rounded-pill px-3 py-1 d-inline-flex align-items-center gap-2 fw-bold"
                        >
                          <span>Use: {offer.couponCode}</span>
                          {copiedId === offer.id ? (
                            <Check size={13} className="text-warning" />
                          ) : (
                            <Copy size={13} />
                          )}
                        </button>
                      ) : (
                        <span className="small text-white text-opacity-75 fw-semibold">
                          Auto-applied on store deals
                        </span>
                      )}

                      <Link
                        to={offer.targetUrl || '/products'}
                        className="btn btn-light btn-sm rounded-pill px-3 py-2 fw-bold text-dark d-inline-flex align-items-center gap-1 shadow-sm"
                      >
                        <span>{offer.ctaLabel || 'Shop Offer'}</span>
                        <ArrowRight size={14} />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default SeasonalOffersSection;
