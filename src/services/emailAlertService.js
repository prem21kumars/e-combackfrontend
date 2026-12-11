import apiClient from './apiClient';

/**
 * Email Alert Settings Service
 * Connects Admin Email Configuration page to /api/v1/admin/settings/email-alerts
 */
export const emailAlertService = {
  async getSettings() {
    const response = await apiClient.get('/admin/settings/email-alerts');
    return response.data?.data || response.data;
  },

  async updateSettings(payload) {
    const response = await apiClient.put('/admin/settings/email-alerts', payload);
    return response.data?.data || response.data;
  },

  async sendTestEmail(recipientEmail = null) {
    const response = await apiClient.post('/admin/settings/email-alerts/test', {
      recipientEmail: recipientEmail || undefined,
    });
    return response.data;
  },

  async sendLowStockDigestNow() {
    const response = await apiClient.post('/admin/settings/email-alerts/send-low-stock-digest');
    return response.data;
  },
};

export default emailAlertService;
