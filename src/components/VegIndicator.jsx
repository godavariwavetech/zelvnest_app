import React from 'react';
import { View, StyleSheet } from 'react-native';

// Classify a food item as veg / non-veg from its `filter_one` tag (the value the
// /getitemslist response carries, e.g. "veg" or "non veg"). Returns 'veg',
// 'nonveg', or null when the tag doesn't clearly indicate either.
export const vegTypeOf = filterOne => {
  const s = String(filterOne || '').toLowerCase();
  if (!s) return null;
  if (s.includes('non')) return 'nonveg'; // "non veg", "non-veg", "nonveg"
  if (s.includes('veg')) return 'veg';
  return null;
};

// Standard veg / non-veg marker: a bordered square with a filled center dot —
// green for veg, red for non-veg. Renders nothing when the tag is unknown, so
// it's safe to drop onto any item. Food flow only.
const VegIndicator = ({ filterOne, size = 14, style }) => {
  const type = vegTypeOf(filterOne);
  if (!type) return null;

  const color = type === 'veg' ? '#1FA363' : '#D0021B';
  const dot = size * 0.5;

  return (
    <View
      style={[
        styles.box,
        { width: size, height: size, borderColor: color, borderRadius: size * 0.2 },
        style,
      ]}
    >
      <View
        style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: color }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
});

export default VegIndicator;
