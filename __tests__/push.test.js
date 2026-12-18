/**
 * Push service: the signed-in customer's token reaches the backend, pushes are
 * shown while the app is open, and a tap opens the order.
 */
const mockMsg = {};
const mockNotifee = {};
jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: () => ({}),
  getToken: jest.fn(async () => 'TOKEN-1'),
  deleteToken: jest.fn(async () => {}),
  getInitialNotification: jest.fn(async () => null),
  onMessage: (_, cb) => { mockMsg.message = cb; return jest.fn(); },
  onTokenRefresh: (_, cb) => { mockMsg.refresh = cb; return jest.fn(); },
  onNotificationOpenedApp: (_, cb) => { mockMsg.opened = cb; return jest.fn(); },
  setBackgroundMessageHandler: (_, cb) => { mockMsg.background = cb; },
}));
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  AndroidImportance: { HIGH: 4 },
  AndroidStyle: { BIGTEXT: 1 },
  EventType: { PRESS: 1 },
  default: {
    getChannel: jest.fn(async () => null),
    createChannel: jest.fn(async () => {}),
    deleteChannel: jest.fn(async () => {}),
    requestPermission: jest.fn(async () => {}),
    displayNotification: jest.fn(async () => {}),
    getInitialNotification: jest.fn(async () => null),
    onForegroundEvent: cb => { mockNotifee.foreground = cb; return jest.fn(); },
    onBackgroundEvent: cb => { mockNotifee.background = cb; },
  },
}));

const flush = () => new Promise(resolve => setImmediate(resolve));
let push, messaging, notifee, log;

beforeEach(() => {
  jest.resetModules();
  require('react-native').Platform.OS = 'android';
  jest.clearAllMocks();
  log = jest.spyOn(console, 'log').mockImplementation(() => {});
  messaging = require('@react-native-firebase/messaging');
  notifee = require('@notifee/react-native').default;
  push = require('../src/services/push');
  global.fetch = jest.fn(async () => ({ status: 200, json: async () => ({ status: 200 }) }));
});
afterEach(() => log.mockRestore());

const sent = i => JSON.parse(global.fetch.mock.calls[i][1].body);

test('registers the token for the signed-in customer without logging it', async () => {
  await push.registerDevice(3331);
  expect(global.fetch.mock.calls[0][0]).toMatch(/\/postplayer_id$/);
  expect(sent(0)).toEqual({ user_id: 3331, player_id: 'TOKEN-1' });
  expect(JSON.stringify(log.mock.calls)).not.toContain('TOKEN-1');
});

test('a refreshed token replaces the old one, but not after logout', async () => {
  await push.registerDevice(3331);
  push.startPushListeners(3331, jest.fn());
  mockMsg.refresh('TOKEN-2');
  await flush();
  expect(sent(1)).toEqual({ user_id: 3331, player_id: 'TOKEN-2' });
  await push.unregisterDevice();
  expect(messaging.deleteToken).toHaveBeenCalled();
  mockMsg.refresh('TOKEN-3');
  await flush();
  expect(global.fetch).toHaveBeenCalledTimes(2);
});

const DATA = { title: 'T', short: 'Order #X1 received', body: 'Your order #X1 has been received.', order_id: '7' };
const DRAWN = {
  id: 'm1',
  title: 'T',
  body: DATA.short,
  data: { order_id: '7' },
  android: { channelId: 'order_updates_v2', sound: 'order_chime', style: { type: 1, text: DATA.body } },
};

test('draws the same expandable notification with the app open and in the background', async () => {
  push.registerBackgroundHandler();
  push.startPushListeners(3331, jest.fn());
  await mockMsg.message({ messageId: 'm1', data: DATA });
  await mockMsg.background({ messageId: 'm1', data: DATA });
  expect(notifee.displayNotification).toHaveBeenCalledTimes(2);
  expect(notifee.displayNotification.mock.calls[0][0]).toMatchObject(DRAWN);
  expect(notifee.displayNotification.mock.calls[1][0]).toMatchObject(DRAWN);
});

test('a message Android draws itself is only drawn here while the app is open', async () => {
  push.registerBackgroundHandler();
  push.startPushListeners(3331, jest.fn());
  const message = { messageId: 'm1', notification: { title: 'T', body: 'B' } };
  await mockMsg.background(message);
  expect(notifee.displayNotification).not.toHaveBeenCalled();
  await mockMsg.message(message);
  expect(notifee.displayNotification.mock.calls[0][0]).toMatchObject({ title: 'T', body: 'B' });
});

test('the channel is created once, and not again when it already exists', async () => {
  push.startPushListeners(3331, jest.fn());
  await mockMsg.message({ messageId: 'm1', data: DATA });
  await mockMsg.message({ messageId: 'm2', data: DATA });
  expect(notifee.createChannel).toHaveBeenCalledTimes(1);
  expect(notifee.createChannel.mock.calls[0][0]).toMatchObject({ id: 'order_updates_v2', sound: 'order_chime' });

  jest.resetModules();
  require('react-native').Platform.OS = 'android';
  const later = require('@notifee/react-native').default;
  later.getChannel.mockResolvedValueOnce({ id: 'order_updates_v2' });
  later.createChannel.mockClear();
  require('../src/services/push').startPushListeners(3331, jest.fn());
  await mockMsg.message({ messageId: 'm3', data: DATA });
  expect(later.createChannel).not.toHaveBeenCalled();
});

test('taps open the order, from either kind of notification', () => {
  const open = jest.fn();
  push.startPushListeners(3331, open);
  mockMsg.opened({ data: { order_id: '7' } });
  mockNotifee.foreground({ type: 1, detail: { notification: { data: { order_id: '8' } } } });
  mockNotifee.foreground({ type: 0, detail: { notification: { data: { order_id: '9' } } } });
  expect(open.mock.calls).toEqual([['7'], ['8']]);
});

test('a tap that comes before the app is ready is kept', async () => {
  push.registerBackgroundHandler();
  await mockNotifee.background({ type: 1, detail: { notification: { data: { order_id: '8' } } } });
  const open = jest.fn();
  push.startPushListeners(3331, open);
  expect(open).toHaveBeenCalledWith('8');
});

test('a tap that started the app opens the order', async () => {
  messaging.getInitialNotification.mockResolvedValueOnce({ data: { order_id: '7' } });
  const open = jest.fn();
  push.startPushListeners(3331, open);
  await flush();
  expect(open).toHaveBeenCalledWith('7');
});

test('iOS: push is off, so nothing is registered and no permission is asked', async () => {
  jest.resetModules();
  require('react-native').Platform.OS = 'ios';
  const iosNotifee = require('@notifee/react-native').default;
  const iosPush = require('../src/services/push');
  mockMsg.background = undefined;
  iosPush.registerBackgroundHandler();
  await iosPush.registerDevice(3331);
  iosPush.startPushListeners(3331, jest.fn())();
  await iosPush.unregisterDevice();
  expect(mockMsg.background).toBeUndefined();
  expect(iosNotifee.requestPermission).not.toHaveBeenCalled();
  expect(global.fetch).not.toHaveBeenCalled();
});
