import React from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const footer = require('../assets/LoginFooterImg.png');
const FOOTER_RATIO = 1572 / 900;
// Share of the artwork at each edge that has no icons or text in it.
const EDGE = 0.04;

/** Artwork pinned to the bottom of the login and OTP screens. */
const LoginFooter = () => {
  const { width } = useWindowDimensions();
  // On a tablet the artwork is narrower than the screen. Its edges are mirrored
  // and stretched outwards, so the waves carry on to the sides of the screen.
  const gap = (width - hp('26%') * FOOTER_RATIO) / 2;
  const stretched = { width: gap / EDGE };

  return (
    <View style={styles.wrap} pointerEvents="none">
      {gap > 1 && (
        <>
          <View style={[styles.side, styles.left, { width: gap + 1 }]}>
            <Image source={footer} style={[styles.edge, styles.left, stretched]} resizeMode="stretch" />
          </View>
          <View style={[styles.side, styles.right, { width: gap + 1 }]}>
            <Image source={footer} style={[styles.edge, styles.right, stretched]} resizeMode="stretch" />
          </View>
        </>
      )}
      <Image source={footer} style={styles.image} resizeMode="contain" />
    </View>
  );
};

export default LoginFooter;

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: wp('100%'),
    height: hp('26%'),
    overflow: 'hidden',
  },
  side: { position: 'absolute', top: 0, bottom: 0, overflow: 'hidden', transform: [{ scaleX: -1 }] },
  edge: { position: 'absolute', top: 0, height: '100%' },
  left: { left: 0 },
  right: { right: 0 },
  image: { width: '100%', height: '100%' },
});
