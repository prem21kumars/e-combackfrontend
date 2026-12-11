import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Upload, Link2, AlertCircle } from 'lucide-react';
import { productService } from '../../services/productService';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=600&q=80';
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

/**
 * Reusable image input supporting both direct file upload to backend storage
 * and manual image URL entry with live preview.
 */
export const ImageUploadField = ({
  label = 'Image Preview',
  value = '',
  onChange,
  folder = 'general',
  previewHeight = '200px',
  placeholder = 'https://images.unsplash.com/... or /api/v1/uploads/...',
  helperText = 'Upload a JPG, PNG, WEBP image (max 5MB) or paste a direct image URL.',
  error = null,
}) => {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError('');
    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setUploadError('Please select a JPG, PNG, WEBP, or GIF image.');
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setUploadError('Image exceeds the 5MB maximum size limit.');
      return;
    }

    setUploading(true);
    try {
      const uploadedUrl = await productService.uploadImage(file, folder);
      onChange(uploadedUrl);
    } catch (err) {
      const serverMsg = err.response?.data?.message || err.message || 'Image upload failed.';
      setUploadError(serverMsg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-3 rounded-4 bg-light border">
      <div className="d-flex align-items-center justify-content-between mb-2">
        <label className="form-label small fw-bold text-muted d-flex align-items-center gap-1 mb-0">
          <ImageIcon size={16} />
          <span>{label}</span>
        </label>

        <button
          type="button"
          className="btn btn-sm btn-outline-primary rounded-pill px-3 py-1 d-inline-flex align-items-center gap-1 fw-semibold"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          <Upload size={14} />
          <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="d-none"
          onChange={handleFileChange}
        />
      </div>

      <div
        className="rounded-3 overflow-hidden bg-white border text-center mb-3 position-relative"
        style={{ height: previewHeight }}
      >
        <img
          src={value || FALLBACK_IMAGE}
          alt={label}
          className="w-100 h-100 object-fit-cover"
          onError={(e) => {
            if (e.currentTarget.src !== FALLBACK_IMAGE) {
              e.currentTarget.src = FALLBACK_IMAGE;
            }
          }}
        />
        {uploading && (
          <div
            className="position-absolute top-0 start-0 w-100 h-100 d-flex flex-column align-items-center justify-content-center bg-white bg-opacity-75"
          >
            <div className="spinner-border spinner-border-sm text-primary mb-1" role="status" />
            <small className="fw-semibold text-primary">Uploading...</small>
          </div>
        )}
      </div>

      <div className="input-group input-group-sm">
        <span className="input-group-text bg-white rounded-start-pill border-end-0 text-muted">
          <Link2 size={14} />
        </span>
        <input
          type="text"
          className={`form-control rounded-end-pill border-start-0 ${error || uploadError ? 'is-invalid' : ''}`}
          placeholder={placeholder}
          value={value}
          onChange={(e) => {
            setUploadError('');
            onChange(e.target.value);
          }}
        />
      </div>

      {(uploadError || error) && (
        <div className="text-danger small mt-1 d-flex align-items-center gap-1" style={{ fontSize: '0.75rem' }}>
          <AlertCircle size={13} className="flex-shrink-0" />
          <span>{uploadError || error}</span>
        </div>
      )}

      {helperText && (
        <small className="text-muted d-block mt-1" style={{ fontSize: '0.72rem' }}>
          {helperText}
        </small>
      )}
    </div>
  );
};

export default ImageUploadField;
