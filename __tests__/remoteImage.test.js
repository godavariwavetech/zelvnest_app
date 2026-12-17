/** RemoteImage: visible slot while loading, retry on failure, bundled fallback last. */
import React from 'react';
import { ActivityIndicator, Image } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import RemoteImage from '../src/components/RemoteImage';

const FALLBACK = 7;
let tree;
const image = () => tree.root.findByType(Image);
const spinners = () => tree.root.findAllByType(ActivityIndicator).length;
const wait = ms => act(() => jest.advanceTimersByTime(ms));
const render = uri => {
  const el = <RemoteImage uri={uri} fallback={FALLBACK} />;
  act(() => {
    if (tree) tree.update(el);
    else tree = renderer.create(el);
  });
};

beforeEach(() => {
  tree = undefined;
  jest.useFakeTimers();
  jest.spyOn(Image, 'prefetch').mockResolvedValue(true);
});
afterEach(() => jest.useRealTimers());

test('slow image shows a spinner until it arrives; a quick one never does', () => {
  render('https://x/a.png');
  expect(Image.prefetch).toHaveBeenCalledWith('https://x/a.png');
  expect(spinners()).toBe(0);
  wait(300);
  expect(spinners()).toBe(1);
  act(() => image().props.onLoad());
  expect(spinners()).toBe(0);
});

test('retries twice, then shows the fallback; a new url starts clean', () => {
  render('https://x/a.png');
  act(() => image().props.onError());
  wait(2000);
  expect(image().props.source).toEqual({ uri: 'https://x/a.png' });
  act(() => image().props.onError());
  wait(6000);
  act(() => image().props.onError());
  expect(image().props.source).toBe(FALLBACK);
  expect(spinners()).toBe(0);
  render('https://x/b.png');
  expect(image().props.source).toEqual({ uri: 'https://x/b.png' });
});

test('no url shows the fallback', () => {
  render(null);
  expect(image().props.source).toBe(FALLBACK);
});
