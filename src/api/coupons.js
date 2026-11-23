import { BASE_URL } from './config';

/**
 * Fetch available coupons for a specific location and shop
 * @param {number} locationId - The service location ID
 * @param {number} couponCategoryId - Category ID (0 for all)
 * @param {number} shopId - Shop ID (0 for all shops)
 * @returns {Promise<Array>} Array of coupon objects
 */
export const getCoupons = async (locationId, couponCategoryId = 0, shopId = 0) => {
  try {
    const response = await fetch(`${BASE_URL}/coupon_list`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        location_id: locationId,
        coupon_category_id: couponCategoryId,
        shop_id: shopId,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data.status === 200 && Array.isArray(data.data)) {
      return data.data;
    }

    // Return empty array if no coupons found or error status
    return [];
  } catch (error) {
    console.error('[COUPONS API] getCoupons error:', error.message);
    throw error;
  }
};

/**
 * Calculate discount amount for a coupon
 * @param {Object} coupon - The coupon object
 * @param {number} subtotal - Order subtotal before discount
 * @returns {number} Calculated discount amount
 */
export const calculateCouponDiscount = (coupon, subtotal) => {
  if (!coupon || subtotal <= 0) return 0;

  // Calculate percentage-based discount
  const percentageDiscount = (subtotal * coupon.coupon_percentage) / 100;

  // Cap the discount at the maximum allowed
  const cappedDiscount = Math.min(percentageDiscount, coupon.coupon_upto_price);

  return Math.round(cappedDiscount * 100) / 100; // Round to 2 decimals
};

/**
 * Check if a coupon can be applied to the current order
 * @param {Object} coupon - The coupon object
 * @param {number} subtotal - Order subtotal
 * @returns {boolean} Whether coupon can be applied
 */
export const canApplyCoupon = (coupon, subtotal) => {
  if (!coupon) return false;

  // Check if order value is within coupon limit
  if (coupon.coupon_max_price_limit && subtotal > coupon.coupon_max_price_limit) {
    return false;
  }

  return true;
};
