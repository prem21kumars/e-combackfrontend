import React, { useState, useEffect } from 'react';
import { Mail, Save, Send, CheckCircle2, AlertCircle, BellRing, Lock, Server, ShieldCheck } from 'lucide-react';
import { emailAlertService } from '../../services/emailAlertService';

export const AdminEmailSettingsPage = () => {
  const [formData, setFormData] = useState({
    enabled: true,
    recipientEmails: '',
    smtpHost: 'smtp.gmail.com',
    smtpPort: 587,
    smtpUsername: '',
    smtpPassword: '',
    fromEmail: '',
    fromName: 'OO Toys Inventory Alerts',
    useTls: true,
  });
  const [hasSavedPassword, setHasSavedPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sendingDigest, setSendingDigest] = useState(false);
  const [testRecipient, setTestRecipient] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [testFeedback, setTestFeedback] = useState(null);

  useEffect(() => {
    emailAlertService.getSettings()
      .then((data) => {
        if (data) {
          setFormData({
            enabled: Boolean(data.enabled),
            recipientEmails: data.recipientEmails || '',
            smtpHost: data.smtpHost || 'smtp.gmail.com',
            smtpPort: data.smtpPort || 587,
            smtpUsername: data.smtpUsername || '',
            smtpPassword: '',
            fromEmail: data.fromEmail || '',
            fromName: data.fromName || 'OO Toys Inventory Alerts',
            useTls: data.useTls !== false,
          });
          setHasSavedPassword(Boolean(data.hasSmtpPassword));
          if (data.recipientEmails) {
            setTestRecipient(data.recipientEmails.split(',')[0].trim());
          }
        }
      })
      .catch((err) => {
        console.warn('Could not load email settings:', err);
      })
      .finally(() => setLoading(false));
  }, []);

  const showNotice = (type, text) => {
    setFeedback({ type, text });
  };

  const applyPreset = (provider) => {
    if (provider === 'gmail') {
      setFormData((prev) => ({ ...prev, smtpHost: 'smtp.gmail.com', smtpPort: 587, useTls: true }));
    } else if (provider === 'outlook') {
      setFormData((prev) => ({ ...prev, smtpHost: 'smtp.office365.com', smtpPort: 587, useTls: true }));
    } else if (provider === 'zoho') {
      setFormData((prev) => ({ ...prev, smtpHost: 'smtp.zoho.in', smtpPort: 587, useTls: true }));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback(null);
    if (!formData.recipientEmails.trim()) {
      showNotice('error', 'Please enter at least one alert recipient email address.');
      return;
    }
    if (!formData.smtpHost.trim()) {
      showNotice('error', 'SMTP Host is required.');
      return;
    }

    setSaving(true);
    try {
      const saved = await emailAlertService.updateSettings({
        ...formData,
        smtpPort: Number(formData.smtpPort || 587),
      });
      setHasSavedPassword(Boolean(saved?.hasSmtpPassword));
      setFormData((prev) => ({ ...prev, smtpPassword: '' }));
      showNotice('success', 'Email alert configuration saved to database successfully!');
    } catch (err) {
      showNotice('error', err.response?.data?.message || err.message || 'Failed to save email settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    setFeedback(null);
    setTestFeedback(null);
    setTesting(true);
    try {
      const res = await emailAlertService.sendTestEmail(testRecipient.trim() || null);
      const msg = res?.message || 'Test email sent! Check your inbox.';
      showNotice('success', msg);
      setTestFeedback({ type: 'success', text: msg });
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to send test email.';
      showNotice('error', msg);
      setTestFeedback({ type: 'error', text: msg });
    } finally {
      setTesting(false);
    }
  };

  const handleSendDigest = async () => {
    setFeedback(null);
    setSendingDigest(true);
    try {
      const res = await emailAlertService.sendLowStockDigestNow();
      showNotice('success', res?.message || 'Low stock alert report sent!');
    } catch (err) {
      showNotice('error', err.response?.data?.message || err.message || 'Failed to send low stock report.');
    } finally {
      setSendingDigest(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  return (
    <div className="d-flex flex-column gap-4">
      {/* Header */}
      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 bg-white p-4 rounded-4 border shadow-sm">
        <div>
          <div className="d-flex align-items-center gap-2 mb-1">
            <Mail size={22} className="text-primary" />
            <h1 className="h4 fw-bolder mb-0">Email Alert Configuration</h1>
          </div>
          <p className="text-muted small mb-0">
            Configure sender SMTP mail server and admin recipient emails for automatic low stock notifications.
          </p>
        </div>

        <button
          type="button"
          disabled={sendingDigest}
          onClick={handleSendDigest}
          className="btn btn-outline-primary btn-sm rounded-pill px-3 py-2 d-flex align-items-center gap-2 fw-semibold"
        >
          <BellRing size={16} />
          <span>{sendingDigest ? 'Sending Report...' : 'Send Low Stock Alert Now'}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`alert ${feedback.type === 'error' ? 'alert-danger' : 'alert-success'} py-3 px-4 rounded-4 d-flex align-items-center gap-2 mb-0`}
        >
          {feedback.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
          <span className="small fw-semibold">{feedback.text}</span>
        </div>
      )}

      <div className="row g-4">
        {/* Main Configuration Form */}
        <div className="col-lg-8">
          <form onSubmit={handleSave} className="bg-white rounded-4 border shadow-sm p-4">
            {/* Enable Toggle */}
            <div className="p-3 rounded-4 bg-light border mb-4 d-flex align-items-center justify-content-between gap-3">
              <div>
                <div className="fw-bold small text-dark">Automatic Low Stock Email Alerts</div>
                <div className="text-muted small">
                  Automatically send an email whenever any product's stock reaches or drops below its configured Low Stock Alert threshold.
                </div>
              </div>
              <div className="form-check form-switch fs-4 mb-0">
                <input
                  className="form-check-input"
                  type="checkbox"
                  role="switch"
                  id="alertsEnabled"
                  checked={formData.enabled}
                  onChange={(e) => setFormData({ ...formData, enabled: e.target.checked })}
                />
              </div>
            </div>

            {/* Recipient Email Addresses */}
            <div className="mb-4">
              <label className="form-label small fw-bold text-dark">
                Alert Recipient Email(s) *
              </label>
              <input
                type="text"
                className="form-control rounded-pill"
                placeholder="admin@ootoys.com, manager@gmail.com"
                value={formData.recipientEmails}
                onChange={(e) => setFormData({ ...formData, recipientEmails: e.target.value })}
                required
              />
              <small className="text-muted d-block mt-1" style={{ fontSize: '0.75rem' }}>
                Separate multiple email addresses with commas.
              </small>
            </div>

            {/* SMTP Presets */}
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-2 border-bottom mb-3">
              <div className="fw-bold small d-flex align-items-center gap-2 text-dark">
                <Server size={16} className="text-primary" />
                <span>Outgoing SMTP Server Settings</span>
              </div>
              <div className="d-flex gap-1">
                <button type="button" className="btn btn-sm btn-outline-secondary rounded-pill px-3" onClick={() => applyPreset('gmail')}>
                  Gmail Preset
                </button>
                <button type="button" className="btn btn-sm btn-outline-secondary rounded-pill px-3" onClick={() => applyPreset('outlook')}>
                  Outlook Preset
                </button>
                <button type="button" className="btn btn-sm btn-outline-secondary rounded-pill px-3" onClick={() => applyPreset('zoho')}>
                  Zoho Preset
                </button>
              </div>
            </div>

            <div className="row g-3 mb-4">
              <div className="col-md-8">
                <label className="form-label small fw-bold text-muted">SMTP Host *</label>
                <input
                  type="text"
                  className="form-control rounded-pill"
                  placeholder="smtp.gmail.com"
                  value={formData.smtpHost}
                  onChange={(e) => setFormData({ ...formData, smtpHost: e.target.value })}
                  required
                />
              </div>

              <div className="col-md-4">
                <label className="form-label small fw-bold text-muted">SMTP Port *</label>
                <input
                  type="number"
                  className="form-control rounded-pill"
                  placeholder="587"
                  value={formData.smtpPort}
                  onChange={(e) => setFormData({ ...formData, smtpPort: e.target.value })}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-bold text-muted">SMTP Username (Sender Email) *</label>
                <input
                  type="email"
                  className="form-control rounded-pill"
                  placeholder="yourstore@gmail.com"
                  value={formData.smtpUsername}
                  onChange={(e) => setFormData({ ...formData, smtpUsername: e.target.value })}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-bold text-muted d-flex justify-content-between">
                  <span>SMTP Password / App Password {hasSavedPassword ? '' : '*'}</span>
                  {hasSavedPassword && (
                    <span className="text-success fw-semibold">Saved</span>
                  )}
                </label>
                <input
                  type="password"
                  className="form-control rounded-pill"
                  placeholder={hasSavedPassword ? 'Leave blank to keep existing password' : '16-character Gmail App Password'}
                  value={formData.smtpPassword}
                  onChange={(e) => setFormData({ ...formData, smtpPassword: e.target.value })}
                  required={!hasSavedPassword}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-bold text-muted">From Email (Optional)</label>
                <input
                  type="email"
                  className="form-control rounded-pill"
                  placeholder="Same as SMTP Username"
                  value={formData.fromEmail}
                  onChange={(e) => setFormData({ ...formData, fromEmail: e.target.value })}
                />
              </div>

              <div className="col-md-6">
                <label className="form-label small fw-bold text-muted">Sender Display Name</label>
                <input
                  type="text"
                  className="form-control rounded-pill"
                  placeholder="OO Toys Inventory Alerts"
                  value={formData.fromName}
                  onChange={(e) => setFormData({ ...formData, fromName: e.target.value })}
                />
              </div>

              <div className="col-12">
                <div className="form-check">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="useTls"
                    checked={formData.useTls}
                    onChange={(e) => setFormData({ ...formData, useTls: e.target.checked })}
                  />
                  <label className="form-check-label small" htmlFor="useTls">
                    Use STARTTLS Encryption (Recommended for Port 587)
                  </label>
                </div>
              </div>
            </div>

            <div className="d-flex justify-content-end pt-3 border-top">
              <button
                type="submit"
                disabled={saving}
                className="btn btn-tw-primary rounded-pill px-4 py-2 d-flex align-items-center gap-2 fw-bold"
              >
                <Save size={16} />
                <span>{saving ? 'Saving Configuration...' : 'Save Email Configuration'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Side: Test Email & Setup Guide */}
        <div className="col-lg-4 d-flex flex-column gap-4">
          <div className="bg-white rounded-4 border shadow-sm p-4">
            <h6 className="fw-bold mb-2 d-flex align-items-center gap-2">
              <Send size={16} className="text-primary" />
              <span>Test Email Delivery</span>
            </h6>
            <p className="text-muted small mb-3">
              Save your SMTP settings first, then send a test email to confirm delivery works.
            </p>
            <div className="mb-3">
              <label className="form-label small fw-bold text-muted">Send Test To (Optional)</label>
              <input
                type="email"
                className="form-control form-control-sm rounded-pill"
                placeholder="Leave blank to use saved recipients"
                value={testRecipient}
                onChange={(e) => setTestRecipient(e.target.value)}
              />
            </div>
            <button
              type="button"
              disabled={testing}
              onClick={handleSendTest}
              className="btn btn-outline-primary w-100 rounded-pill btn-sm py-2 fw-bold"
            >
              {testing ? 'Sending Test Email...' : 'Send Test Email'}
            </button>
            {testFeedback && (
              <div
                className={`alert ${testFeedback.type === 'error' ? 'alert-danger' : 'alert-success'} py-2 px-3 small rounded-3 mt-3 mb-0`}
              >
                {testFeedback.text}
              </div>
            )}
          </div>

          <div className="bg-light rounded-4 border p-4">
            <h6 className="fw-bold mb-2 d-flex align-items-center gap-2">
              <Lock size={16} className="text-success" />
              <span>How to Set Up Gmail SMTP</span>
            </h6>
            <ol className="small text-muted ps-3 mb-0 d-flex flex-column gap-2">
              <li>Enable <strong>2-Step Verification</strong> in your Google Account security settings.</li>
              <li>
                Open{' '}
                <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">
                  Google App Passwords
                </a>
                .
              </li>
              <li>Create an App Password named <code>OO Toys</code> and copy the 16-character code.</li>
              <li>Click <strong>Gmail Preset</strong> (<code>smtp.gmail.com</code>, port <code>587</code>), enter your Gmail address, and paste the 16-character App Password (spaces are handled automatically).</li>
              <li>Click <strong>Save Email Configuration</strong> and run <strong>Send Test Email</strong>.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminEmailSettingsPage;
