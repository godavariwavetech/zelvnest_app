/**
 * Confirm Subscription: a plan that is not applicable (409) shows the backend's own
 * message, and real server/network failures keep their own separate alerts.
 */
import React from 'react';
import { Alert, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import SubscriptionSummary from '../src/Screens/DailyNeedsScreens/SubscriptionSummar';

// The first render loads most of React Native, which is slow on a cold cache.
jest.setTimeout(60000);

jest.mock('react-native-linear-gradient', () => 'LinearGradient');
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-responsive-screen', () => ({
  widthPercentageToDP: () => 10,
  heightPercentageToDP: () => 10,
}));
jest.mock('../src/utils/session', () => ({ loadSession: jest.fn(async () => null) }));
jest.mock('../src/Screens/DailyNeedsScreens/SubscriptionActivated', () => 'SubscriptionActivated');

const NOT_APPLICABLE =
  'You have already subscribed to this type of plan. You cannot subscribe to the same type of plan again. Please choose a different subscription plan.';
const SERVER_ALERT = [
  'Something went wrong',
  'We could not create your subscription right now. Please try again later.',
];
const reply = (httpStatus, body) => async () => ({
  ok: httpStatus >= 200 && httpStatus < 300,
  status: httpStatus,
  json: async () => {
    if (typeof body === 'string') throw new SyntaxError('Unexpected token <');
    return body;
  },
});

// Presses Confirm with fetch answering as given; returns the onConfirm spy.
const DATA = {
  itemId: 6,
  timelineId: 1,
  tinType: 'Normal',
  waterType: 'Normal Water',
  deliverySlot: '7 AM - 9 AM',
  deliveryAddress: '2-130, Main Road, Rajahmundry',
};

const confirmWith = async (fetchImpl, data = DATA) => {
  global.fetch = jest.fn(fetchImpl);
  const onConfirm = jest.fn();
  let tree;
  await act(async () => {
    tree = renderer.create(
      <SubscriptionSummary
        visible
        onClose={() => {}}
        onConfirm={onConfirm}
        customer={{ customer_id: 1 }}
        data={data}
      />,
    );
  });
  let node = tree.root
    .findAllByType(Text)
    .find(t => t.props.children === 'Confirm Subscription');
  while (!node.props.onPress) node = node.parent;
  await act(async () => {
    await node.props.onPress();
  });
  await act(async () => tree.unmount());
  return onConfirm;
};

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test('success: no alert, flow continues', async () => {
  const onConfirm = await confirmWith(reply(200, { status: 200, data: { id: 5 } }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(Alert.alert).not.toHaveBeenCalled();
  // Saved with what the customer chose, not the store's address or a default slot.
  const body = JSON.parse(global.fetch.mock.calls[0][1].body);
  expect(body.delivery_address).toBe(DATA.deliveryAddress);
  expect(body.delivery_slot).toBe(DATA.deliverySlot);
});

test.each([
  ['no delivery address', { ...DATA, deliveryAddress: null }, 'Add a delivery address'],
  ['no delivery slot', { ...DATA, deliverySlot: null }, 'No delivery slot available'],
])('%s: nothing is sent', async (_name, data, title) => {
  const onConfirm = await confirmWith(reply(200, { status: 200, data: { id: 5 } }), data);
  expect(global.fetch).not.toHaveBeenCalled();
  expect(onConfirm).not.toHaveBeenCalled();
  expect(Alert.alert.mock.calls[0][0]).toBe(title);
});

test.each([
  ['409 not applicable', reply(409, { status: 409, msg: NOT_APPLICABLE }), ['Subscription Not Available', NOT_APPLICABLE]],
  ['other validation', reply(400, { status: 400, msg: 'Invalid delivery frequency' }), ['Could not create subscription', 'Invalid delivery frequency']],
  ['500', reply(500, { status: 500, msg: 'Something went wrong' }), SERVER_ALERT],
  ['502 HTML page', reply(502, '<html>'), SERVER_ALERT],
  ['200 without data', reply(200, { status: 200 }), SERVER_ALERT],
  ['network failure', async () => { throw new TypeError('Network request failed'); }, ['No connection', 'Please check your internet connection and try again.']],
])('%s', async (_name, fetchImpl, expected) => {
  const onConfirm = await confirmWith(fetchImpl);
  expect(onConfirm).not.toHaveBeenCalled();
  expect(Alert.alert.mock.calls).toEqual([expected]);
});
