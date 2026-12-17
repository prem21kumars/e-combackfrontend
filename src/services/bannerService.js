import apiClient from './apiClient';

/**
 * Shared visual theme presets reused by Storefront Hero Slider,
 * Seasonal Offer Cards, and Admin Banners live preview.
 */
export const BANNER_THEMES = {
  'ocean-blue': {
    label: 'Ocean Blue',
    heroBg: 'radial-gradient(circle at 10% 20%, #eff6ff 0%, #f0fdf4 40%, #fff7ed 90%)',
    cardGradient: 'linear-gradient(135deg, #0284c7 0%, #0369a1 55%, #0f172a 100%)',
    accent: '#0284c7',
    badgeBg: '#e0f2fe',
    badgeColor: '#0369a1',
  },
  'festive-purple': {
    label: 'New Year Violet',
    heroBg: 'radial-gradient(circle at 15% 20%, #f5f3ff 0%, #fdf2f8 48%, #eff6ff 95%)',
    cardGradient: 'linear-gradient(135deg, #7c3aed 0%, #db2777 60%, #4338ca 100%)',
    accent: '#7c3aed',
    badgeBg: '#ede9fe',
    badgeColor: '#6d28d9',
  },
  'sunrise-orange': {
    label: 'Pongal Harvest Gold',
    heroBg: 'radial-gradient(circle at 12% 18%, #fff7ed 0%, #fefce8 45%, #fef2f2 92%)',
    cardGradient: 'linear-gradient(135deg, #ea580c 0%, #f59e0b 60%, #b45309 100%)',
    accent: '#ea580c',
    badgeBg: '#ffedd5',
    badgeColor: '#c2410c',
  },
  emerald: {
    label: 'Emerald Toyland',
    heroBg: 'radial-gradient(circle at 12% 20%, #ecfdf5 0%, #f0f9ff 50%, #fefce8 95%)',
    cardGradient: 'linear-gradient(135deg, #059669 0%, #0d9488 55%, #0284c7 100%)',
    accent: '#059669',
    badgeBg: '#d1fae5',
    badgeColor: '#047857',
  },
  'crimson-rose': {
    label: 'Festive Coral',
    heroBg: 'radial-gradient(circle at 15% 20%, #fff1f2 0%, #fff7ed 50%, #fdf4ff 95%)',
    cardGradient: 'linear-gradient(135deg, #e11d48 0%, #f97316 65%, #be123c 100%)',
    accent: '#e11d48',
    badgeBg: '#ffe4e6',
    badgeColor: '#be123c',
  },
};

export const getBannerTheme = (key) => BANNER_THEMES[key] || BANNER_THEMES['ocean-blue'];

export const bannerService = {
  /**
   * Public: Fetch active hero slider slides & seasonal offers within schedule window
   */
  async getStorefrontBanners() {
    const response = await apiClient.get('/home-banners');
    const data = response.data?.data || response.data || {};
    return {
      heroSlides: Array.isArray(data.heroSlides) ? data.heroSlides : [],
      seasonalOffers: Array.isArray(data.seasonalOffers) ? data.seasonalOffers : [],
    };
  },

  /**
   * Admin: Fetch all hero slides & seasonal offers (including inactive & scheduled)
   */
  async getAllAdminBanners() {
    const response = await apiClient.get('/admin/home-banners');
    const data = response.data?.data || response.data;
    return Array.isArray(data) ? data : [];
  },

  /**
   * Admin: Create a new hero slide or seasonal offer
   */
  async createBanner(payload) {
    const response = await apiClient.post('/admin/home-banners', payload);
    return response.data?.data || response.data;
  },

  /**
   * Admin: Update an existing hero slide or seasonal offer
   */
  async updateBanner(id, payload) {
    const response = await apiClient.put(`/admin/home-banners/${id}`, payload);
    return response.data?.data || response.data;
  },

  /**
   * Admin: Toggle banner/offer active status
   */
  async toggleStatus(id, active) {
    const response = await apiClient.patch(`/admin/home-banners/${id}/status`, { active: Boolean(active) });
    return response.data?.data || response.data;
  },

  /**
   * Admin: Delete banner/offer
   */
  async deleteBanner(id) {
    const response = await apiClient.delete(`/admin/home-banners/${id}`);
    return response.data;
  },
};

export default bannerService;
