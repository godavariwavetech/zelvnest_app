/** Settings -> Clear Cache: confirm, clear once behind a spinner, then report honestly. */
import React from 'react';
import { Alert, Image, NativeModules, Platform, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.setTimeout(60000);
jest.mock('react-native-linear-gradient', () => 'LinearGradient');
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0 }) }));
jest.mock('react-native-responsive-screen', () => ({
  widthPercentageToDP: () => 10,
  heightPercentageToDP: () => 10,
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => {}),
    removeItem: jest.fn(async () => {}),
    clear: jest.fn(async () => {}),
  },
}));
jest.mock('../src/api/categories', () => ({ getSubCategories: jest.fn() }));
jest.mock('../src/api/banners', () => ({ getBanners: jest.fn() }));

Platform.OS = 'android';
const Settings = require('../src/Screens/ProfileScreens/Settings').default;
const { getSubCategories } = require('../src/api/categories');
const { getBanners } = require('../src/api/banners');
const { getCategoryName, setCategoryMap } = require('../src/context/CategoryContext');

let tree;
const texts = () => tree.root.findAllByType(Text).map(n => [].concat(n.props.children).join(''));
const tapRow = () => {
  let node = tree.root.findAllByType(Text).find(n => n.props.children === 'Clear Cache');
  while (!node.props.onPress) node = node.parent;
  act(() => node.props.onPress());
};
const mount = async () => {
  await act(async () => {
    tree = renderer.create(<Settings onBack={() => {}} />);
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(Image, 'prefetch').mockResolvedValue(true);
  getBanners.mockResolvedValue([{ banner_image: 'https://x/b.png' }]);
  getSubCategories.mockResolvedValue([
    { sub_category_id: 85, sub_category_name: 'poultry', sub_category_image: 'https://x/c.png' },
  ]);
  setCategoryMap([{ sub_category_id: 85, sub_category_name: 'meat' }]);
  NativeModules.AppCache = {
    getSize: jest.fn(async () => 39 * 1024 * 1024),
    clear: jest.fn(async () => 39 * 1024 * 1024),
  };
});

test('shows the real size; Cancel does nothing', async () => {
  await mount();
  expect(texts()).toContain('39.0 MB');
  tapRow();
  const [title, , buttons] = Alert.alert.mock.calls[0];
  expect(title).toBe('Clear App Cache?');
  expect(buttons.map(b => b.text)).toEqual(['Cancel', 'Clear Cache']);
  expect(buttons[0].onPress).toBeUndefined();
  expect(NativeModules.AppCache.clear).not.toHaveBeenCalled();
});

test('clears once behind the spinner, refreshes, keeps stored data', async () => {
  let finish;
  NativeModules.AppCache.clear.mockImplementation(() => new Promise(r => { finish = r; }));
  await mount();
  tapRow();
  const confirm = Alert.alert.mock.calls[0][2][1].onPress;
  await act(async () => { confirm(); confirm(); });
  expect(texts()).toContain('Clearing cache...');
  tapRow();
  expect(Alert.alert).toHaveBeenCalledTimes(1);

  NativeModules.AppCache.getSize.mockResolvedValue(0);
  await act(async () => finish(1));
  expect(NativeModules.AppCache.clear).toHaveBeenCalledTimes(1);
  expect(texts()).not.toContain('Clearing cache...');
  expect(texts()).toContain('0 KB');
  expect(Alert.alert.mock.calls[1][1]).toBe('Cache cleared successfully!');
  expect(getCategoryName({ sub_category_id: 85 })).toBe('Poultry');
  expect(Image.prefetch.mock.calls.flat().sort()).toEqual(['https://x/b.png', 'https://x/c.png']);
  ['setItem', 'removeItem', 'clear'].forEach(m => expect(AsyncStorage[m]).not.toHaveBeenCalled());
});

test('failure shows a friendly message and allows another try', async () => {
  NativeModules.AppCache.clear.mockRejectedValue(new Error('EACCES'));
  await mount();
  tapRow();
  await act(async () => Alert.alert.mock.calls[0][2][1].onPress());
  expect(Alert.alert.mock.calls[1]).toEqual([
    'Could not clear the cache',
    expect.stringContaining('Your saved data is safe'),
  ]);
  tapRow();
  expect(Alert.alert.mock.calls[2][0]).toBe('Clear App Cache?');
});

test('a failed refresh keeps the old data and still reports success', async () => {
  getSubCategories.mockRejectedValue(new TypeError('Network request failed'));
  await mount();
  tapRow();
  await act(async () => Alert.alert.mock.calls[0][2][1].onPress());
  expect(Alert.alert.mock.calls[1][1]).toBe('Cache cleared successfully!');
  expect(getCategoryName({ sub_category_id: 85 })).toBe('Meat');
});
