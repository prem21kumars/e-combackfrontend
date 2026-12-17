import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Share2,
  Copy,
  Check,
  MessageCircle,
  Mail,
  Send,
  Globe,
  ExternalLink,
} from 'lucide-react';
import { productService } from '../../services/productService';
import { formatCurrency } from '../../utils/formatters';

/**
 * Reusable Share Product dialog allowing customers to share favorite toys
 * via Copy Link, WhatsApp, Email, Telegram, Facebook, or Web Share API,
 * while recording each share in the backend database.
 */
export const ShareProductModal = ({ product, open, onClose }) => {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const fallbackUrl = product ? `${origin}/products/${product.id}` : '';
  const effectivePrice =
    product?.discountPercentage > 0
      ? Math.round(product.price - (product.price * product.discountPercentage) / 100)
      : Number(product?.price || product?.effectivePrice || 0);

  const [shareUrl, setShareUrl] = useState(fallbackUrl);
  const [shareCount, setShareCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [submittingChannel, setSubmittingChannel] = useState('');

  useEffect(() => {
    if (!open || !product?.id) return undefined;
    setShareUrl(`${origin}/products/${product.id}`);
    setCopied(false);
    setStatusNote('');

    let active = true;
    productService
      .getShareSummary(product.id)
      .then((res) => {
        if (!active || !res) return;
        if (res.shareUrl) setShareUrl(res.shareUrl);
        if (typeof res.shareCount === 'number') setShareCount(res.shareCount);
      })
      .catch(() => {});

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, product?.id, origin, onClose]);

  if (!open || !product) return null;

  const persistShareAndBuildPayload = async (channel) => {
    setSubmittingChannel(channel);
    try {
      const res = await productService.recordProductShare(product.id, channel);
      const trackedUrl = res?.shareUrl || shareUrl;
      const trackedMsg =
        res?.shareMessage ||
        `Check out "${product.name}" on OO Toys (${formatCurrency(effectivePrice)})! ${trackedUrl}`;
      if (res?.shareUrl) setShareUrl(res.shareUrl);
      if (typeof res?.shareCount === 'number') setShareCount(res.shareCount);
      return { url: trackedUrl, message: trackedMsg };
    } catch {
      const msg = `Check out "${product.name}" on OO Toys (${formatCurrency(effectivePrice)})! ${shareUrl}`;
      return { url: shareUrl, message: msg };
    } finally {
      setSubmittingChannel('');
    }
  };

  const handleCopyLink = async () => {
    const { url } = await persistShareAndBuildPayload('COPY_LINK');
    try {
      await navigator.clipboard?.writeText(url);
    } catch {
      // Fallback copy handled silently if clipboard permissions restricted
    }
    setCopied(true);
    setStatusNote('Product link copied! Share it with your friends.');
    setTimeout(() => setCopied(false), 2500);
  };

  const handleWhatsApp = async () => {
    const { message } = await persistShareAndBuildPayload('WHATSAPP');
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    setStatusNote('Ready to share on WhatsApp!');
  };

  const handleTelegram = async () => {
    const { url } = await persistShareAndBuildPayload('TELEGRAM');
    const text = `Check out "${product.name}" on OO Toys (${formatCurrency(effectivePrice)})!`;
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener,noreferrer'
    );
    setStatusNote('Opened Telegram share sheet.');
  };

  const handleFacebook = async () => {
    const { url } = await persistShareAndBuildPayload('FACEBOOK');
    window.open(
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
      '_blank',
      'noopener,noreferrer'
    );
    setStatusNote('Opened Facebook share dialog.');
  };

  const handleEmail = async () => {
    const { message } = await persistShareAndBuildPayload('EMAIL');
    const subject = `Check out this toy: ${product.name}`;
    window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`, '_self');
    setStatusNote('Opened your email app to send to friends.');
  };

  const handleNativeShare = async () => {
    if (!navigator?.share) return;
    const { url } = await persistShareAndBuildPayload('WEB_SHARE');
    try {
      await navigator.share({
        title: product.name,
        text: `Check out "${product.name}" (${formatCurrency(effectivePrice)}) on OO Toys!`,
        url,
      });
      setStatusNote('Shared with friends!');
    } catch {
      // User dismissed native share sheet
    }
  };

  return createPortal(
    <div
      className="modal d-block"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-product-modal-title"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)', zIndex: 1080 }}
      onClick={onClose}
    >
      <div
        className="modal-dialog modal-dialog-centered"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-content rounded-4 border-0 shadow-lg overflow-hidden">
          <div className="modal-header border-bottom px-4 py-3">
            <div className="d-flex align-items-center gap-2">
              <div className="rounded-circle bg-primary-subtle text-primary p-2 d-flex">
                <Share2 size={18} />
              </div>
              <div>
                <h5 id="share-product-modal-title" className="modal-title fw-bolder mb-0">
                  Share Product with Friends
                </h5>
                <small className="text-muted">
                  {shareCount > 0 ? `Shared ${shareCount} ${shareCount === 1 ? 'time' : 'times'} by shoppers` : 'Send this favorite toy to family & friends'}
                </small>
              </div>
            </div>
            <button
              type="button"
              className="btn-close"
              onClick={onClose}
              aria-label="Close share dialog"
            />
          </div>

          <div className="modal-body p-4 d-flex flex-column gap-4">
            {/* Product Preview Strip */}
            <div className="d-flex align-items-center gap-3 p-3 rounded-4 bg-light border">
              <img
                src={
                  product.image ||
                  product.primaryImageUrl ||
                  'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=400&q=80'
                }
                alt={product.name}
                className="rounded-3 object-fit-cover flex-shrink-0 border"
                style={{ width: '64px', height: '64px' }}
              />
              <div style={{ minWidth: 0 }}>
                <div className="fw-bold text-dark text-truncate">{product.name}</div>
                <div className="small text-muted">{product.category || 'OO Toys'}</div>
                <div className="fw-bolder text-primary mt-1">{formatCurrency(effectivePrice)}</div>
              </div>
            </div>

            {/* Copy Referral URL Box */}
            <div>
              <label className="form-label small fw-bold text-muted mb-2">Product Share Link</label>
              <div className="input-group">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.target.select()}
                  className="form-control bg-light small"
                  aria-label="Shareable product URL"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  disabled={Boolean(submittingChannel)}
                  className={`btn fw-bold px-3 d-inline-flex align-items-center gap-1 ${
                    copied ? 'btn-success' : 'btn-primary'
                  }`}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copied ? 'Copied!' : 'Copy Link'}</span>
                </button>
              </div>
            </div>

            {/* Quick Social / Messaging Channels */}
            <div>
              <div className="small fw-bold text-muted mb-2">Share via</div>
              <div className="row g-2">
                <div className="col-6 col-sm-3">
                  <button
                    type="button"
                    onClick={handleWhatsApp}
                    className="btn btn-outline-success w-100 rounded-3 py-2 d-flex flex-column align-items-center gap-1 small fw-semibold"
                  >
                    <MessageCircle size={18} />
                    <span>WhatsApp</span>
                  </button>
                </div>
                <div className="col-6 col-sm-3">
                  <button
                    type="button"
                    onClick={handleTelegram}
                    className="btn btn-outline-info w-100 rounded-3 py-2 d-flex flex-column align-items-center gap-1 small fw-semibold"
                  >
                    <Send size={18} />
                    <span>Telegram</span>
                  </button>
                </div>
                <div className="col-6 col-sm-3">
                  <button
                    type="button"
                    onClick={handleFacebook}
                    className="btn btn-outline-primary w-100 rounded-3 py-2 d-flex flex-column align-items-center gap-1 small fw-semibold"
                  >
                    <Globe size={18} />
                    <span>Facebook</span>
                  </button>
                </div>
                <div className="col-6 col-sm-3">
                  <button
                    type="button"
                    onClick={handleEmail}
                    className="btn btn-outline-secondary w-100 rounded-3 py-2 d-flex flex-column align-items-center gap-1 small fw-semibold"
                  >
                    <Mail size={18} />
                    <span>Email</span>
                  </button>
                </div>
              </div>
            </div>

            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="btn btn-light border rounded-pill py-2 fw-bold d-flex align-items-center justify-content-center gap-2"
              >
                <ExternalLink size={16} />
                <span>More Share Options</span>
              </button>
            )}

            {statusNote && (
              <div className="alert alert-success py-2 px-3 rounded-3 small mb-0 d-flex align-items-center gap-2">
                <Check size={15} />
                <span>{statusNote}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ShareProductModal;
