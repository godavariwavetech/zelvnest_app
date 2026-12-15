/**
 * The app's availability rules (src/utils/availability.js): the backend's
 * availability_status decides, missing data is never read as available, and the
 * shop's status is part of every product's answer.
 */
import {
  UNAVAILABLE_LABEL,
  isShopOpen,
  isShopClosed,
  isVariantAvailable,
  isItemUnavailable,
  isItemAvailable,
  firstAvailableVariant,
  unavailableReasonOf,
  isShopReason,
  buildShopStatusMap,
} from '../src/utils/availability';

// A variant exactly as /getitemslist returns it.
const variant = (over = {}) => ({
  id: 1,
  measurement_type: '1kg',
  active_status: '0',
  shop_active_status: '0',
  availability_status: '0',
  unavailable_reason: null,
  ...over,
});

describe('label', () => {
  it('is "Currently Unavailable"', () => {
    expect(UNAVAILABLE_LABEL).toBe('Currently Unavailable');
  });
});

describe('required scenarios (backend final status decides)', () => {
  const cases = [
    ['shop on, open, in slot, product on', variant(), true],
    ['shop switched off', variant({ shop_active_status: '1', availability_status: '1', unavailable_reason: 'shop_inactive' }), false],
    ['shop outside hours', variant({ shop_active_status: '1', availability_status: '1', unavailable_reason: 'shop_closed' }), false],
    ['outside product slot', variant({ active_status: '1', availability_status: '1', unavailable_reason: 'outside_slot' }), false],
    ['product switched off', variant({ active_status: '1', availability_status: '1', unavailable_reason: 'product_inactive' }), false],
    ['everything off', variant({ active_status: '1', shop_active_status: '1', availability_status: '1', unavailable_reason: 'shop_inactive' }), false],
  ];
  it.each(cases)('%s', (_label, v, expected) => {
    expect(isVariantAvailable(v)).toBe(expected);
    expect(isItemAvailable({ quantities: [v] })).toBe(expected);
  });

  it('final status wins: a product flag of 0 cannot override a closed shop', () => {
    expect(isVariantAvailable(variant({ active_status: '0', availability_status: '1' }))).toBe(false);
  });

  it('accepts numeric and padded flags', () => {
    expect(isVariantAvailable(variant({ availability_status: 0 }))).toBe(true);
    expect(isVariantAvailable(variant({ availability_status: ' 0 ' }))).toBe(true);
    expect(isVariantAvailable(variant({ availability_status: 1 }))).toBe(false);
  });
});

describe('missing data is never available', () => {
  it('older backend (no availability_status): needs BOTH flags', () => {
    const old = v => {
      const { availability_status, unavailable_reason, ...rest } = variant(v);
      return rest;
    };
    expect(isVariantAvailable(old({}))).toBe(true);
    expect(isVariantAvailable(old({ shop_active_status: '1' }))).toBe(false);
    expect(isVariantAvailable(old({ active_status: '1' }))).toBe(false);
  });

  it('shop status missing -> unavailable', () => {
    expect(isVariantAvailable({ active_status: '0' })).toBe(false);
    expect(isVariantAvailable({ active_status: '0', shop_active_status: null })).toBe(false);
    expect(unavailableReasonOf({ active_status: '0' })).toBe('missing_status');
  });

  it('no data at all -> unavailable', () => {
    expect(isVariantAvailable({})).toBe(false);
    expect(isVariantAvailable(null)).toBe(false);
    expect(isItemUnavailable(null)).toBe(true);
    expect(isItemUnavailable({ name: 'static demo product' })).toBe(true);
  });

  it('shop row without status counts as closed', () => {
    expect(isShopOpen({})).toBe(false);
    expect(isShopClosed({})).toBe(true);
    expect(isShopClosed({ shop_active_status: '0' })).toBe(false);
    expect(isShopClosed({ shop_active_status: 1 })).toBe(true);
  });
});

describe('products with several sizes', () => {
  const on = variant({ id: 1 });
  const off = variant({ id: 2, active_status: '1', availability_status: '1', unavailable_reason: 'product_inactive' });

  it('available when at least one size is', () => {
    expect(isItemAvailable({ quantities: [off, on] })).toBe(true);
    expect(firstAvailableVariant({ quantities: [off, on] })).toBe(on);
  });

  it('unavailable when no size is', () => {
    expect(isItemUnavailable({ quantities: [off, off] })).toBe(true);
    expect(firstAvailableVariant({ quantities: [off] })).toBe(null);
  });
});

describe('reasons', () => {
  it('passes the backend reason through and tells shop from product', () => {
    const shop = variant({ availability_status: '1', unavailable_reason: 'shop_holiday' });
    const product = variant({ availability_status: '1', unavailable_reason: 'outside_slot' });
    expect(unavailableReasonOf(shop)).toBe('shop_holiday');
    expect(isShopReason(unavailableReasonOf(shop))).toBe(true);
    expect(isShopReason(unavailableReasonOf(product))).toBe(false);
    expect(unavailableReasonOf(variant())).toBe(null);
  });
});

describe('buildShopStatusMap', () => {
  it('keys by shop_id and id, open only when the backend says 0', () => {
    const map = buildShopStatusMap([
      { shop_id: 7, shop_name: 'Open', shop_active_status: '0' },
      { id: 8, shop_name: 'Closed', shop_active_status: '1' },
      { shop_id: 9, shop_name: 'No status' },
    ]);
    expect(map['7'].is_active).toBe(true);
    expect(map['8'].is_active).toBe(false);
    expect(map['9'].is_active).toBe(false);
  });
});
