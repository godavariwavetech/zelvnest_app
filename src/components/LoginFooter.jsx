import React from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const footer = require('../assets/LoginFooterImg.png');
const FOOTER_RATIO = 1572 / 900;

/** Artwork pinned to the bottom of the login and OTP screens. */
const LoginFooter = () => {
  const { width } = useWindowDimensions();
  // On a tablet the artwork is narrower than the screen. A blurred, stretched
  // copy behind it carries the colours out to the edges.
  const leavesSideGaps = hp('26%') * FOOTER_RATIO < width - 1;

  return (
    <View style={styles.wrap} pointerEvents="none">
      {leavesSideGaps && (
        <Image source={footer} style={StyleSheet.absoluteFill} resizeMode="stretch" blurRadius={40} />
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
  image: { width: '100%', height: '100%' },
});
