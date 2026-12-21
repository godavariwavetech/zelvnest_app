/**
 * Tapping a wishlist product opens the same details screen the listings use, with
 * live data, and its Add to cart goes through the shared cart and its rules.
 */
import React from 'react';
import { Alert, Image, Modal, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import Wishlist from '../src/Screens/ProfileScreens/Wishlist';
import HeartButton from '../src/components/HeartButton';
import FoodShopItems from '../src/Screens/FoodScreens/FoodShopItems';
import FoodItemDetails from '../src/Screens/FoodScreens/FoodItemDetails';
import { CartProvider, useGroceryCart } from '../src/context/CartContext';
import { WishlistProvider, useWishlist, toWishlistEntry } from '../src/context/WishlistContext';
import { getShopListFull, getItemsList } from '../src/api/catalog';

jest.setTimeout(60000); // the first render is slow on a cold cache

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
jest.mock('../src/Screens/DailyNeedsScreens/DailyNeedsCart', () => 'DailyNeedsCart');
jest.mock('../src/Screens/DailyNeedsScreens/DeliveryFrequency', () => 'DeliveryFrequency');
jest.mock('../src/hooks/useAvailabilityRefresh', () => ({ useAvailabilityRefresh: () => {} }));
jest.mock('../src/api/wishlist', () => ({
  addWishlist: jest.fn(async () => 1),
  deleteWishlist: jest.fn(async () => ({})),
}));
jest.mock('../src/api/slots', () => ({
  getDeliverySlots: jest.fn(async () => []),
  getSubscriptionTerms: jest.fn(async () => ['1. Subscription charges must be paid in advance.']),
}));
jest.mock('../src/api/catalog', () => ({
  getShopListFull: jest.fn(),
  getShopList: jest.fn(),
  getItemsList: jest.fn(),
  getGroceryCategoryItems: jest.fn(),
}));

const TABLE = 'z_daily_essentials_item_lst_t';
const FOOD_TABLE = 'z_food_item_lst_t';
const size = (id, shop, label, price, off = '0', extra = {}) => ({
  id, shop_id: shop, measurement_type: label, selling_price: String(price),
  actual_price: String(price + 10), discount_percentage: '5', water_type: null,
  active_status: off, shop_active_status: '0', availability_status: off, ...extra,
});
const group = (item_name, shop_id, quantities, sub = 'grocery', subId = 88) => ({
  item_name, shop_id, quantities, item_image: '', item_description: `${item_name} details`,
  category_id: 2, category_name: 'daily essentials', sub_category_id: subId, sub_category_name: sub,
  filter_one: '',
});
const ITEMS = [
  group('Milk', '75', [size(1, '75', '500 ml', 30)]),
  group('Milk', '79', [size(2, '79', '500 ml', 35)]),
  group('Rice', '79', [size(3, '79', '1 kg', 80), size(4, '79', '5 kg', 380)]),
  group('Salt', '79', [size(5, '79', '1 kg', 20, '1')]),
  group('normal tin', '78', [size(6, '78', '20 L', 40, '0', { water_type: 'Normal Water' })], 'waterplant', 84),
  group('premium tin', '78', [size(7, '78', '20 L', 60, '0', { water_type: 'Normal Water' })], 'waterplant', 84),
];
const FOOD = [
  group('Cake', '74', [size(9, '74', '500 g', 250)], 'bakeries', 86),
  group('Pizza', '74', [size(10, '74', 'Small', 150), size(11, '74', 'Large', 300)], 'restaurants', 85),
  group('Soup', '74', [size(12, '74', 'Bowl', 90, '1')], 'restaurants', 85),
];
const shop = (shop_id, shop_name, shop_items_tb_nm = TABLE) => ({
  shop_id, shop_name, shop_items_tb_nm, shop_image: '', shop_active_status: '0',
});

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  getShopListFull.mockImplementation(async ({ categoryId }) => ({
    shops: categoryId === 1
      ? [shop('74', 'Bakery', FOOD_TABLE)]
      : [shop('75', 'Shop A'), shop('78', 'Aqua'), shop('79', 'Super Store')],
    filters: [],
  }));
  getItemsList.mockImplementation(async (table, shopId) =>
    (table === FOOD_TABLE ? FOOD : ITEMS).filter(i => !Number(shopId) || i.shop_id === String(shopId)));
});
afterEach(() => jest.restoreAllMocks());

const textOf = n => [].concat(n.props.children).flat(Infinity).filter(c => typeof c !== 'object' && typeof c !== 'boolean').join('');
const textsOf = tree => tree.root.findAllByType(Text).map(textOf);
const pressText = async (tree, label, within = tree.root) => {
  let node = within.findAllByType(Text).filter(n => textOf(n) === label).pop();
  if (!node) throw new Error(`"${label}" not on screen: ${textsOf(tree).join(' | ')}`);
  while (!node.props.onPress) node = node.parent;
  if (node.props.disabled) return 'disabled';
  await act(async () => { await node.props.onPress(); });
  return 'pressed';
};
const openModals = tree => tree.root.findAllByType(Modal).filter(m => m.props.visible);
// 'Menu' is the restaurant page's floating button; the details never show it.
const onRestaurantPage = tree => textsOf(tree).includes('Menu');

// Mounts the real screen with `item` already saved from a listing that used `source`.
const open = async (item, source, { strip } = {}) => {
  const ref = {};
  const Probe = () => {
    ref.cart = useGroceryCart();
    ref.wishlist = useWishlist();
    return null;
  };
  let tree;
  await act(async () => {
    tree = renderer.create(
      <CartProvider customer={{ customer_id: 1 }}>
        <WishlistProvider customer={{ customer_id: 1 }}>
          <Probe />
          <Wishlist onBack={() => {}} customer={{ customer_id: 1 }} />
        </WishlistProvider>
      </CartProvider>,
    );
  });
  const entry = toWishlistEntry(item, source);
  if (strip) delete entry.product_shop_id; // saved by an older app version
  await act(async () => { await ref.wishlist.toggle(entry); });
  ref.texts = () => textsOf(tree);
  ref.press = label => pressText(tree, label);
  ref.lines = () => ref.cart.entries.map(e => [e.cartKey, e.qty, Number(e.item.price), e.item.shop_id]);
  ref.tree = tree;
  await ref.press(entry.name);
  return ref;
};
const saved = (name, shopId, price = 1) => ({ name, shop_id: shopId, price });

test('opens the product of the shop it was saved from and adds it to the cart', async () => {
  const s = await open(saved('Milk', '79'), { table_name: TABLE, shop_id: '0' });
  expect(s.texts()).toContain('Milk details');
  await s.press('Add to cart');
  expect(s.lines()).toEqual([['Milk', 1, 35, '79']]);
  await s.press('＋');
  expect(s.lines()[0][1]).toBe(2);
});

test('an entry saved by an older version (no shop) still opens', async () => {
  const s = await open(saved('Milk', undefined), { table_name: TABLE, shop_id: '0' }, { strip: true });
  await s.press('Add to cart');
  expect(s.lines()).toEqual([['Milk', 1, 30, '75']]);
});

test('variants: the chosen size and its price reach the cart', async () => {
  const s = await open(saved('Rice', '79'), { table_name: TABLE, shop_id: '0' });
  await s.press('5 kg');
  await s.press('Add to cart');
  expect(s.lines()).toEqual([['Rice::4', 1, 380, '79']]);
});

test('an unavailable product opens but cannot be added', async () => {
  const s = await open(saved('Salt', '79'), { table_name: TABLE, shop_id: '0' });
  expect(s.texts()).toContain('Salt details');
  expect(await s.press('Currently Unavailable')).toBe('disabled');
  expect(s.lines()).toEqual([]);
});

test('water in the cart: the usual clear-cart question is asked first', async () => {
  const s = await open(saved('Milk', '79'), { table_name: TABLE, shop_id: '0' });
  await act(async () => {
    s.cart.add({ name: 'tin', item_id: 6, category: 'Water', price: 40, quantities: ITEMS[4].quantities });
  });
  await s.press('Add to cart');
  expect(Alert.alert.mock.calls[0][0]).toBe('Clear cart?');
  expect(s.lines().map(l => l[0])).toEqual(['6']);
  await act(async () => Alert.alert.mock.calls[0][2][1].onPress());
  expect(s.lines().map(l => l[0])).toEqual(['Milk']);
});

test('food opens the restaurant item details and adds through its cart rules', async () => {
  const s = await open(saved('Cake', '74'), { table_name: 'food_items', shop_id: '74' });
  expect(s.texts()).toContain('Cake details');
  await s.press('Add to cart');
  expect(s.lines()).toEqual([['Cake::9', 1, 250, '74']]);
});

test('a water tin opens the tins screen with that tin selected', async () => {
  const s = await open(saved('premium tin', '78'), { table_name: TABLE, shop_id: '78' });
  expect(s.texts()).toContain('premium tin details');
  expect(s.texts()).toContain('Delivery Slot');
  expect(s.texts()).toContain('Subscriptions');
  expect(s.texts()).toContain('Terms and Conditions');
  expect(s.texts()).toContain('Subscription charges must be paid in advance.');
});

test('a deleted product and a network failure each say so', async () => {
  await open(saved('Gone', '79'), { table_name: TABLE, shop_id: '0' });
  expect(Alert.alert.mock.calls[0][0]).toBe('Product not available');
  Alert.alert.mockClear();
  getShopListFull.mockRejectedValue(new TypeError('Network request failed'));
  await open(saved('Milk', '79'), { table_name: TABLE, shop_id: '0' });
  expect(Alert.alert.mock.calls[0][0]).toBe('Could not open product');
});

test('the heart removes the product without opening it', async () => {
  const s = await open(saved('Gone', '79'), { table_name: TABLE, shop_id: '0' });
  Alert.alert.mockClear();
  getShopListFull.mockClear();
  getItemsList.mockClear();
  // The innermost touchable is the one that takes the tap: the heart, not the card.
  let node = s.tree.root.findByType(HeartButton).findByType(Image);
  while (!node.props.onPress) node = node.parent;
  await act(async () => { await node.props.onPress(); });
  expect(s.wishlist.items).toEqual([]);
  expect(s.texts()).toContain('Your wishlist is empty.');
  expect(getShopListFull).not.toHaveBeenCalled();
  expect(getItemsList).not.toHaveBeenCalled();
  expect(Alert.alert).not.toHaveBeenCalled();
});

test('a restaurant product opens on its own, without the restaurant page', async () => {
  const s = await open(saved('Pizza', '74'), { table_name: 'food_items', shop_id: '74' });
  expect(s.tree.root.findByType(FoodItemDetails).props.item.item_name).toBe('Pizza');
  expect(s.texts()).toContain('Pizza details');
  expect(openModals(s.tree)).toHaveLength(1);
  expect(onRestaurantPage(s.tree)).toBe(false);
  // Back (Android back button) returns to the Wishlist, not to the restaurant.
  await act(async () => { openModals(s.tree)[0].props.onRequestClose(); });
  expect(openModals(s.tree)).toHaveLength(0);
  expect(s.tree.root.findAllByType(FoodShopItems)).toHaveLength(0);
  expect(s.texts()).toContain('Wishlist');
});

test('a restaurant product with sizes: the chosen size reaches the cart', async () => {
  const s = await open(saved('Pizza', '74'), { table_name: 'food_items', shop_id: '74' });
  await s.press('Add to cart');
  expect(s.lines()).toEqual([]);
  expect(openModals(s.tree)).toHaveLength(2); // size picker over the details
  // The details behind it show the same size names, so press inside the picker.
  const picker = openModals(s.tree).find(m => m.props.transparent);
  await pressText(s.tree, 'Large', picker);
  await pressText(s.tree, 'Add to Cart', picker);
  expect(s.lines()).toEqual([['Pizza::11', 1, 300, '74']]);
  expect(openModals(s.tree)).toHaveLength(1);
  expect(onRestaurantPage(s.tree)).toBe(false);
});

test('an unavailable restaurant product opens but cannot be added', async () => {
  const s = await open(saved('Soup', '74'), { table_name: 'food_items', shop_id: '74' });
  expect(s.texts()).toContain('Soup details');
  expect(await s.press('Currently Unavailable')).toBe('disabled');
});

test('the normal restaurant page lists every product and opens details over it', async () => {
  const onClose = jest.fn();
  let tree;
  await act(async () => {
    tree = renderer.create(
      <CartProvider customer={{ customer_id: 1 }}>
        <FoodShopItems shop={shop('74', 'Bakery', FOOD_TABLE)} onClose={onClose} />
      </CartProvider>,
    );
  });
  expect(onRestaurantPage(tree)).toBe(true);
  expect(openModals(tree)).toHaveLength(1);
  expect(textsOf(tree)).toEqual(expect.arrayContaining(['Cake', 'Pizza', 'Soup']));
  await pressText(tree, 'Pizza');
  expect(tree.root.findByType(FoodItemDetails).props.item.item_name).toBe('Pizza');
  expect(openModals(tree)).toHaveLength(2);
  // Back from the details returns to the restaurant page.
  await act(async () => { openModals(tree).pop().props.onRequestClose(); });
  expect(openModals(tree)).toHaveLength(1);
  expect(onRestaurantPage(tree)).toBe(true);
  expect(onClose).not.toHaveBeenCalled();
});
