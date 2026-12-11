import apiClient from './apiClient';

/**
 * Coupon & Promo Code Service
 * Connects Storefront and Admin Console to Spring Boot /api/v1/coupons & /api/v1/admin/coupons
 */
export const couponService = {
  /**
   * Public: List currently active non-expired coupons
   */
  async getPublicActiveCoupons() {
    try {
      const response = await apiClient.get('/coupons/active');
      const data = response.data?.data ?? response.data;
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  /**
   * Validate coupon against cart subtotal: POST /api/v1/coupons/validate
   */
  async validateCoupon(code, subtotal) {
    const response = await apiClient.post('/coupons/validate', {
      code,
      subtotal,
    });
    return response.data?.data || response.data;
  },

  /**
   * Admin: List all coupons: GET /api/v1/admin/coupons
   */
  async getAdminCoupons() {
    const response = await apiClient.get('/admin/coupons');
    const data = response.data?.data ?? response.data;
    return Array.isArray(data) ? data : [];
  },

  /**
   * Admin: Generate unique coupon code: GET /api/v1/admin/coupons/generate-code
   */
  async generateCouponCode(prefix = 'OOTOY') {
    const response = await apiClient.get(`/admin/coupons/generate-code?prefix=${encodeURIComponent(prefix)}`);
    const payload = response.data?.data || response.data;
    return payload?.code || '';
  },

  /**
   * Admin: Create new coupon: POST /api/v1/admin/coupons
   */
  async createCoupon(couponData) {
    const response = await apiClient.post('/admin/coupons', couponData);
    return response.data?.data || response.data;
  },

  /**
   * Admin: Update coupon: PUT /api/v1/admin/coupons/{id}
   */
  async updateCoupon(id, couponData) {
    const response = await apiClient.put(`/admin/coupons/${id}`, couponData);
    return response.data?.data || response.data;
  },

  /**
   * Admin: Toggle coupon active/inactive status: PATCH /api/v1/admin/coupons/{id}/toggle
   */
  async toggleCouponStatus(id) {
    const response = await apiClient.patch(`/admin/coupons/${id}/toggle`);
    return response.data?.data || response.data;
  },

  /**
   * Admin: Delete or deactivate coupon: DELETE /api/v1/admin/coupons/{id}
   */
  async deleteCoupon(id) {
    await apiClient.delete(`/admin/coupons/${id}`);
    return true;
  },
};

export default couponService;
