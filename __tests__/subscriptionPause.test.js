/**
 * My Subscription: the details screen follows the backend's status, next delivery
 * and can_pause, including after a pause, a refused pause and reopening the app.
 */
import React from 'react';
import { Alert, AppState, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import MySubscription from '../src/Screens/ProfileScreens/MySubscription';
import { getSubscriptionOrders, pauseSubscription } from '../src/api/subscription';

jest.setTimeout(60000);

jest.mock('react-native-linear-gradient', () => 'LinearGradient');
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-responsive-screen', () => ({
  widthPercentageToDP: () => 10,
  heightPercentageToDP: () => 10,
}));
jest.mock('../src/api/subscription', () => ({
  getSubscriptionOrders: jest.fn(),
  pauseSubscription: jest.fn(),
}));
jest.mock('../src/Screens/DailyNeedsScreens/ChangeSubscription', () => 'ChangeSubscription');
jest.mock('../src/Screens/DailyNeedsScreens/DeliveryHistory', () => 'DeliveryHistory');

const row = over => ({
  id: 30, customer_id: 1, item_name: 'Normal Tin', subscription_status: 0, status_text: 'Active',
  next_delivery_date: '2026-12-17', pause_until: null, can_pause: 1, item_price: 60, ...over,
});
const PAUSED = { status_text: 'Paused', next_delivery_date: '2026-12-24', pause_until: '2026-12-23', can_pause: 0 };

let tree;
let onAppState;
const textOf = n => [].concat(n.props.children).join('');
const has = s => tree.root.findAllByType(Text).some(t => textOf(t).includes(s));
const press = async label => {
  let node = tree.root.findAllByType(Text).filter(t => textOf(t) === label).pop();
  while (!node.props.onPress) node = node.parent;
  if (node.props.disabled) return false;
  await act(async () => { await node.props.onPress(); });
  return true;
};
const open = async first => {
  getSubscriptionOrders.mockResolvedValue([first]);
  await act(async () => { tree = renderer.create(<MySubscription customer={{ customer_id: 1 }} />); });
  await press('Normal Tin');
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, cb) => {
    onAppState = cb;
    return { remove: jest.fn() };
  });
});
afterEach(async () => { await act(async () => tree.unmount()); });

test('a pause shows the dates the backend returned', async () => {
  await open(row());
  expect(await press('Pause Next Delivery')).toBe(true);
  pauseSubscription.mockResolvedValue({ next_delivery_date: '2026-12-24', pause_from: '2026-12-17', pause_until: '2026-12-23' });
  getSubscriptionOrders.mockResolvedValue([row(PAUSED)]);
  await press('Pause');
  expect(has('Already paused till Wed, 23 Dec')).toBe(true);
  expect(has('Thu, 24 Dec')).toBe(true);
  expect(await press('Pause Next Delivery')).toBe(false);
});

test('reopening the app updates an open details screen', async () => {
  await open(row());
  getSubscriptionOrders.mockResolvedValue([row({ can_pause: 0 })]);
  await act(async () => onAppState('active'));
  expect(has('cutoff was 12 AM')).toBe(true);
  expect(await press('Pause Next Delivery')).toBe(false);
  getSubscriptionOrders.mockResolvedValue([row({ next_delivery_date: '2026-12-18' })]);
  await act(async () => onAppState('active'));
  expect(has('Fri, 18 Dec')).toBe(true);
  expect(await press('Pause Next Delivery')).toBe(true);
});

test('a refused pause reloads the real status', async () => {
  await open(row());
  await press('Pause Next Delivery');
  pauseSubscription.mockRejectedValue(new Error('Subscription is already paused'));
  getSubscriptionOrders.mockResolvedValue([row(PAUSED)]);
  await press('Pause');
  expect(Alert.alert).toHaveBeenCalledWith('Could not pause', 'Subscription is already paused');
  expect(has('Already paused till Wed, 23 Dec')).toBe(true);
});
