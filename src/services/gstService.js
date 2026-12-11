import apiClient from './apiClient';

/**
 * Store GST & Tax Settings Service
 */
export const gstService = {
  async getGstSettings() {
    const response = await apiClient.get('/settings/gst');
    return response.data?.data || response.data;
  },

  async updateGstSettings(payload) {
    const response = await apiClient.put('/admin/settings/gst', {
      enabled: Boolean(payload.enabled),
      gstPercentage: Number(payload.gstPercentage ?? 0),
      gstLabel: payload.gstLabel?.trim() || 'GST',
      applyToAllProducts: payload.applyToAllProducts !== false,
    });
    return response.data?.data || response.data;
  },
};

export default gstService;
