// What the customer sees when placeOrder() (src/api/orders.js) fails, by error code.
const TITLES = {
  ADDRESS_REQUIRED: 'Add a delivery address',
  ITEMS_UNAVAILABLE: 'Some items are unavailable',
  INVALID_CART: 'Please check your cart',
  MIN_ORDER: 'Minimum order not met',
  INVALID_PAYMENT: 'Choose a payment method',
  INVALID_CUSTOMER: 'Please log in',
  COUPON_INVALID: 'Coupon not applied',
  TOTAL_MISMATCH: 'Your bill has changed',
  REJECTED: 'Order not placed', // a rejection from a backend without codes
};

export const orderErrorAlert = err => {
  // Only these codes carry a message written for the customer.
  if (TITLES[err?.code]) return { title: TITLES[err.code], message: err.message };
  if (err?.code === 'NETWORK') {
    return {
      title: 'Could not confirm your order',
      message:
        'We could not reach our server. Your cart is saved. Check your internet connection and My Orders before trying again.',
    };
  }
  return {
    title: 'Order not placed',
    message:
      'There was a problem on our side, not with your order. Your cart is saved. Please try again in a few minutes.',
  };
};
