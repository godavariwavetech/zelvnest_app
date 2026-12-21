/**
 * Placing an order from the cart: one order per checkout, the cart is kept until
 * the order exists, and each kind of failure says what is wrong.
 */
import React from 'react';
import { Alert, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import DailyNeedsCart from '../src/Screens/DailyNeedsScreens/DailyNeedsCart';
import { CartProvider, useGroceryCart } from '../src/context/CartContext';
import { getShopListFull } from '../src/api/catalog';

jest.setTimeout(60000);

jest.mock('react-native-linear-gradient', () => 'LinearGradient');
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: 'SafeAreaView',
}));
jest.mock('react-native-responsive-screen', () => ({
  widthPercentageToDP: () => 10,
  heightPercentageToDP: () => 10,
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));
jest.mock('../src/Screens/ProfileScreens/Address', () => 'Address');
jest.mock('../src/Screens/DailyNeedsScreens/DNOrderPlaced', () => 'DNOrderPlaced');
jest.mock('../src/Screens/DailyNeedsScreens/ProductDetails', () => 'ProductDetails');
jest.mock('../src/Screens/DailyNeedsScreens/CouponSelectionScreen', () => 'CouponSelectionScreen');
const mockAddress = { current: null };
jest.mock('../src/context/SelectedAddressContext', () => ({
  useSelectedAddress: () => ({ selectedAddress: mockAddress.current, selectAddress: () => {} }),
}));
jest.mock('../src/api/address', () => ({
  getAddresses: jest.fn(async () => (mockAddress.current ? [mockAddress.current] : [])),
}));
jest.mock('../src/api/categories', () => ({ getSubCategories: jest.fn(async () => []) }));
jest.mock('../src/api/catalog', () => ({
  getShopListFull: jest.fn(),
  getShopList: jest.fn(async () => []),
  getItemsList: jest.fn(async () => []),
  getGroceryCategoryItems: jest.fn(async () => []),
}));

const size = { id: 5, shop_id: '79', measurement_type: '1 kg', selling_price: '200', actual_price: '250', active_status: '0', shop_active_status: '0', availability_status: '0' };
const RICE = { item_name: 'Rice', name: 'Rice', shop_id: '79', category_id: 2, sub_category_name: 'grocery', price: 200, mrp: 250, quantities: [size] };

const reply = body => async () => ({ status: 200, json: async () => body });
const OK = reply({ status: 200, id: 7, order_id: 'X7' });
let onOrder; // what /orderplaced answers
let orders; // bodies sent to /orderplaced

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockAddress.current = { id: 1, full_address: '1 Main Road' };
  orders = [];
  onOrder = OK;
  getShopListFull.mockImplementation(async () => ({
    shops: [{ shop_id: 79, minimum_del_charge: 35, packing_charges: 20, minimum_order: 100 }], filters: [],
  }));
  global.fetch = jest.fn(async (url, opts) => {
    if (/orderplaced/.test(url)) {
      orders.push(JSON.parse(opts.body));
      return onOrder();
    }
    return { status: 200, json: async () => ({ status: 200, data: [{ donation_charges: '10', delivery_fixed_charges: '20' }] }) };
  });
});
afterEach(() => jest.restoreAllMocks());

const textOf = n => [].concat(n.props.children).flat(Infinity).filter(c => typeof c !== 'object' && typeof c !== 'boolean').join('');
const openCart = async entriesOverride => {
  const ref = {};
  const Host = () => {
    const cart = useGroceryCart();
    ref.cart = cart;
    return (
      <DailyNeedsCart
        visible
        onClose={() => {}}
        entries={entriesOverride || cart.entries}
        customer={{ customer_id: 1 }}
      />
    );
  };
  let tree;
  await act(async () => {
    tree = renderer.create(<CartProvider customer={{ customer_id: 1 }}><Host /></CartProvider>);
  });
  if (!entriesOverride) {
    await act(async () => { ref.cart.add(RICE); });
  }
  ref.button = label => {
    let node = tree.root.findAllByType(Text).filter(n => textOf(n) === label).pop();
    while (node && !node.props.onPress) node = node.parent;
    return node;
  };
  ref.tap = async label => act(async () => { await ref.button(label).props.onPress(); });
  ref.confirmed = () => tree.root.findAllByType('DNOrderPlaced').length === 1;
  return ref;
};
const lastAlert = () => Alert.alert.mock.calls.pop();

test('COD order: charges add up, the cart is emptied and the confirmation opens', async () => {
  const c = await openCart();
  await c.tap('Place Order');
  expect(orders).toHaveLength(1);
  expect(orders[0]).toMatchObject({
    payment_type: 'COD', total_amount: 200, delivery_charges: 35, packing_charges: 20,
    donation_charges: 0, grand_total: 255, delivery_address: '1 Main Road', shop_id: 79,
  });
  expect(orders[0].sub_order_array).toMatchObject([{ item_id: 5, sub_item_count: 1, shop_id: 79 }]);
  expect(c.cart.entries).toHaveLength(0);
  expect(c.confirmed()).toBe(true);
});

test('Food & Treats can be checked out with Daily Needs', async () => {
  const c = await openCart();
  const foodItem = {
    ...RICE,
    id: 11,
    item_id: 11,
    item_name: 'Biryani',
    name: 'Biryani',
    category: 'Food',
    category_id: 1,
  };

  await act(async () => { c.cart.add(foodItem); });
  expect(c.cart.entries).toHaveLength(2);
  await c.tap('Place Order');

  expect(orders).toHaveLength(1);
  expect(c.confirmed()).toBe(true);
});

test('Water cannot be checked out together with Food & Treats', async () => {
  const mixedEntries = [
    { item: { ...RICE, category: 'Food', category_id: 1 }, qty: 1, cartKey: 'food-item' },
    { item: { ...RICE, category: 'Water', sub_category_name: 'waterplant' }, qty: 1, cartKey: 'water-item' },
  ];
  const c = await openCart(mixedEntries);

  await c.tap('Place Order');

  expect(orders).toHaveLength(0);
  expect(lastAlert()[0]).toBe('Order Water separately');
});

test('taps in the same instant send one order', async () => {
  const c = await openCart();
  const { onPress } = c.button('Place Order').props;
  await act(async () => { await Promise.all([onPress(), onPress(), onPress()]); });
  expect(orders).toHaveLength(1);
});

test('no connection: the cart stays, and the retry repeats the request id', async () => {
  const c = await openCart();
  onOrder = async () => { throw new TypeError('Network request failed'); };
  await c.tap('Place Order');
  expect(lastAlert()[0]).toBe('Could not confirm your order');
  expect(c.cart.entries).toHaveLength(1);
  onOrder = OK;
  await c.tap('Place Order');
  expect(orders).toHaveLength(2);
  expect(orders[0].client_request_id).toBeTruthy();
  expect(orders[1].client_request_id).toBe(orders[0].client_request_id);
  expect(c.confirmed()).toBe(true);
});

test('each failure has its own message, and database details are never shown', async () => {
  const c = await openCart();
  const cases = [
    [{ status: 409, code: 'ITEMS_UNAVAILABLE', message: 'Rice is currently unavailable.' }, 'Some items are unavailable', 'Rice is currently unavailable.'],
    [{ status: 400, code: 'MIN_ORDER', message: 'The minimum order is 500.' }, 'Minimum order not met', 'The minimum order is 500.'],
    [{ status: 400, code: 'INVALID_PAYMENT', message: 'Pick one.' }, 'Choose a payment method', 'Pick one.'],
    [{ status: 400, msg: 'This coupon is not valid for this order' }, 'Order not placed', 'This coupon is not valid for this order'],
    [{ status: 500, message: "Unknown column 'x'" }, 'Order not placed', expect.stringMatching(/problem on our side/)],
  ];
  for (const [body, title, message] of cases) {
    onOrder = reply(body);
    await c.tap('Place Order');
    expect(lastAlert()).toEqual([title, message]);
  }
  onOrder = async () => ({ status: 502, json: async () => { throw new SyntaxError('<html>'); } });
  await c.tap('Place Order');
  expect(lastAlert()[1]).toMatch(/problem on our side/);
  expect(c.cart.entries).toHaveLength(1);
});

test('no address: nothing is sent', async () => {
  mockAddress.current = null;
  const c = await openCart();
  await c.tap('Place Order');
  expect(lastAlert()[0]).toBe('Add a delivery address');
  expect(orders).toHaveLength(0);
});

test('delivery charges not loaded: nothing is sent', async () => {
  getShopListFull.mockRejectedValue(new TypeError('Network request failed'));
  const c = await openCart();
  await c.tap('Place Order');
  expect(lastAlert()[0]).toBe('Could not load delivery charges');
  expect(orders).toHaveLength(0);
});
