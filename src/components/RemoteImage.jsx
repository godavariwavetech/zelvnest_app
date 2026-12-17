import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet } from 'react-native';

// Waits before trying a failed image again; after the last one `fallback` is shown.
const RETRY_DELAYS_MS = [2000, 6000];
// Cached images appear at once, so the spinner only shows for a real download.
const SPINNER_DELAY_MS = 300;

const LoadingImage = ({ uri, fallback, style, resizeMode, color }) => {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState('loading'); // loading | loaded | waiting | failed
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    // An <Image> cancels its download when its screen closes, so a large picture would
    // start again from zero on every visit. A prefetch of the same url shares that
    // download and lets it finish into the image cache.
    Image.prefetch(uri).catch(() => {});
    const timer = setTimeout(() => setSlow(true), SPINNER_DELAY_MS);
    return () => clearTimeout(timer);
  }, [uri]);

  useEffect(() => {
    if (status !== 'waiting') return undefined;
    const timer = setTimeout(() => {
      setAttempt(a => a + 1);
      setStatus('loading');
    }, RETRY_DELAYS_MS[attempt]);
    return () => clearTimeout(timer);
  }, [status, attempt]);

  if (status === 'failed' && fallback) {
    return <Image source={fallback} style={style} resizeMode={resizeMode} />;
  }
  return (
    <>
      <Image
        key={attempt}
        source={{ uri }}
        style={[style, status !== 'loaded' && styles.placeholder]}
        resizeMode={resizeMode}
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus(attempt < RETRY_DELAYS_MS.length ? 'waiting' : 'failed')}
      />
      {slow && (status === 'loading' || status === 'waiting') && (
        <ActivityIndicator style={styles.spinner} color={color} pointerEvents="none" />
      )}
    </>
  );
};

/**
 * A backend image that keeps its slot visible while it downloads, retries when the
 * download fails, and ends on the bundled `fallback` if there is no usable image.
 */
export default function RemoteImage({
  uri,
  fallback,
  style,
  resizeMode = 'cover',
  color = '#0E7C9D',
}) {
  if (!uri) {
    return fallback ? <Image source={fallback} style={style} resizeMode={resizeMode} /> : null;
  }
  // Keyed by url, so a new image starts clean.
  return (
    <LoadingImage
      key={uri}
      uri={uri}
      fallback={fallback}
      style={style}
      resizeMode={resizeMode}
      color={color}
    />
  );
}

const styles = StyleSheet.create({
  placeholder: { backgroundColor: '#E9F1F3' },
  spinner: { ...StyleSheet.absoluteFill },
});
