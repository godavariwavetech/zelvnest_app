import React from 'react';
import { StyleSheet, View } from 'react-native';
import NativeLinearGradient from 'react-native-linear-gradient';

const RADIUS_KEYS = [
  'borderRadius',
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
];

/**
 * Use this instead of importing react-native-linear-gradient directly.
 *
 * On iOS the new architecture lays that library's native view out inside the
 * gradient's own padding, then offsets the children by the same padding again.
 * A header with `paddingTop: insets.top` therefore gets a blank strip behind
 * the status bar, and its title is pushed down or out of view.
 *
 * Here a plain View owns the style and the children, and the gradient is only a
 * padding-free background behind them.
 */
const LinearGradient = ({
  colors,
  start,
  end,
  locations,
  useAngle,
  angle,
  angleCenter,
  style,
  children,
  ...viewProps
}) => {
  const flat = StyleSheet.flatten(style) || {};
  const radii = {};
  RADIUS_KEYS.forEach(key => {
    if (flat[key] != null) radii[key] = flat[key];
  });

  return (
    <View {...viewProps} style={style}>
      <NativeLinearGradient
        colors={colors}
        start={start}
        end={end}
        locations={locations}
        useAngle={useAngle}
        angle={angle}
        angleCenter={angleCenter}
        style={[StyleSheet.absoluteFill, radii]}
        pointerEvents="none"
      />
      {children}
    </View>
  );
};

export default LinearGradient;
