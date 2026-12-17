/**
 * Change Subscription: slots come from the backend, the current one is preselected,
 * and changing only the slot keeps the price and frequency.
 */
import React from 'react';
import { Alert, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import ChangeSubscription from '../src/Screens/DailyNeedsScreens/ChangeSubscription';
import { changeSubscription, getSubscriptionSlots } from '../src/api/subscription';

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
  getSubscriptionTimeline: jest.fn(async () => [{ id: 1, timeline: 'Daily' }, { id: 2, timeline: 'Every 2 Days' }]),
  getSubscriptionSlots: jest.fn(),
  changeSubscription: jest.fn(async () => ({ subscription_type: 'Every 2 Days' })),
}));

const SLOTS = ['06AM - 07AM', '07AM - 08AM', '06PM - 07PM', '07PM - 08PM'];
const sheet = over => (
  <ChangeSubscription
    visible
    onClose={() => {}}
    customer={{ customer_id: 1 }}
    subscription={{
      id: 30, tinType: 'Normal', waterType: 'Normal Water', price: 80,
      deliveryFrequency: 'Every 2 Days', deliverySlot: '06PM - 07PM', ...over,
    }}
  />
);

let tree;
const texts = () => tree.root.findAllByType(Text).map(t => [].concat(t.props.children).join(''));
const press = async label => {
  let node = tree.root.findAllByType(Text).find(t => [].concat(t.props.children).join('') === label);
  while (!node.props.onPress) node = node.parent;
  await act(async () => { await node.props.onPress(); });
};
const open = async (slots, over) => {
  getSubscriptionSlots.mockResolvedValue({ slots, tinTypes: ['Normal', 'Premium'], waterTypes: ['Normal Water', 'Cooling Water'] });
  await act(async () => { tree = renderer.create(sheet(over)); });
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(async () => { await act(async () => tree.unmount()); });

test('shows every backend slot with the right label', async () => {
  await open(SLOTS);
  const t = texts();
  ['06AM – 07AM', '07AM – 08AM', '06PM – 07PM', '07PM – 08PM'].forEach(s => expect(t).toContain(s));
  expect(t.filter(x => x === 'Evening')).toHaveLength(2);
  expect(t.filter(x => x === 'Morning')).toHaveLength(2);
});

test('keeps the current slot, price and frequency by default', async () => {
  await open(SLOTS);
  await press('Update Subscription');
  expect(changeSubscription).toHaveBeenCalledWith(
    expect.objectContaining({ deliverySlot: '06PM - 07PM', itemPrice: 80, timelineId: 2 }),
  );
});

test('sends a newly chosen slot, even if the parent redraws meanwhile', async () => {
  await open(SLOTS);
  await press('07PM – 08PM');
  await act(async () => tree.update(sheet()));
  await press('Update Subscription');
  expect(changeSubscription).toHaveBeenCalledWith(
    expect.objectContaining({ deliverySlot: '07PM - 08PM', itemPrice: 80, timelineId: 2 }),
  );
});

test('asks for another slot when the current one is no longer offered', async () => {
  await open(SLOTS, { deliverySlot: '08PM - 09PM' });
  expect(texts()).toContain('Your current slot is no longer available. Please choose another.');
  await press('Update Subscription');
  expect(changeSubscription).not.toHaveBeenCalled();
});
