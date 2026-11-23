import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from 'react-native';

// How long each banner stays on screen before auto-advancing.
const AUTO_SCROLL_MS = 3000;

// A single remote banner image that falls back to a bundled asset when the URL
// is empty or fails to load (mirrors the CategoryCard fallback pattern).
const BannerSlide = ({ uri, fallback, style, resizeMode = 'cover' }) => {
  const [error, setError] = useState(false);
  const source = uri && !error ? { uri } : fallback;
  return (
    <Image
      source={source}
      style={style}
      resizeMode={resizeMode}
      onError={() => setError(true)}
    />
  );
};

// Auto-scrolling, one-at-a-time banner carousel with a dot per banner.
//   banners    - list of { id, banner_image } from /getbannerslist
//   fallback   - bundled asset shown when the list is empty (slot never blank)
//   imageStyle - the screen's own banner style (keeps per-screen look)
//   onPress    - optional; called with the banner row (or null for the fallback)
//   dotColor   - active dot / accent color (defaults to a neutral dark)
export default function BannerCarousel({
  banners = [],
  fallback,
  imageStyle,
  onPress,
  dotColor = '#333',
  resizeMode = 'cover',
}) {
  // Viewport width drives both the per-slide width (one banner at a time) and
  // the auto-scroll offset. Seed from the window; refine via onLayout.
  const [width, setWidth] = useState(Dimensions.get('window').width);
  const [index, setIndex] = useState(0);
  const scrollRef = useRef(null);
  const count = banners.length;

  // Auto-advance one banner at a time, looping back to the first after the last.
  useEffect(() => {
    if (count <= 1) return undefined;
    const timer = setInterval(() => {
      setIndex(prev => {
        const next = (prev + 1) % count;
        scrollRef.current?.scrollTo({ x: next * width, animated: true });
        return next;
      });
    }, AUTO_SCROLL_MS);
    return () => clearInterval(timer);
  }, [count, width]);

  // Keep the active dot in sync when the user swipes manually.
  const onMomentumEnd = e => {
    const x = e.nativeEvent.contentOffset.x;
    setIndex(width ? Math.round(x / width) : 0);
  };

  // No banners yet (loading / none for this location) -> show the static fallback.
  if (!count) {
    const slide = (
      <BannerSlide fallback={fallback} style={imageStyle} resizeMode={resizeMode} />
    );
    return onPress ? (
      <TouchableOpacity activeOpacity={0.9} onPress={() => onPress(null)}>
        {slide}
      </TouchableOpacity>
    ) : (
      slide
    );
  }

  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumEnd}
      >
        {banners.map(b => {
          // Each slide fills the viewport so exactly one banner shows at a time.
          const slide = (
            <View key={b.id} style={[styles.slide, { width }]}>
              <BannerSlide
                uri={b.banner_image}
                fallback={fallback}
                style={imageStyle}
                resizeMode={resizeMode}
              />
            </View>
          );
          return onPress ? (
            <TouchableOpacity key={b.id} activeOpacity={0.9} onPress={() => onPress(b)}>
              {slide}
            </TouchableOpacity>
          ) : (
            slide
          );
        })}
      </ScrollView>

      {count > 1 && (
        <View style={styles.dotsRow}>
          {banners.map((b, i) => (
            <View
              key={b.id}
              style={[
                styles.dot,
                i === index
                  ? { backgroundColor: dotColor, width: 18 }
                  : { backgroundColor: '#CBD5E1' },
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  dot: {
    height: 6,
    width: 6,
    borderRadius: 3,
    marginHorizontal: 3,
  },
});
