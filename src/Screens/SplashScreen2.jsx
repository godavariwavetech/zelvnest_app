import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  Image,
  Animated,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const splashScreenBg = require('../assets/splashScreenBg.png');
// The app's existing logo, the same asset the other splash screen and the Home
// header already use.
const appLogo = require('../assets/appLogo2.png');

const SplashScreen2 = ({ onDone, duration = 3000 }) => {
  const insets = useSafeAreaInsets();
  
  // First line text
  const line1Text = "A smarter way to get, everything";
  const line1Array = line1Text.split('');
  
  // Second line text
  const line2Text = "delivered at your doorstep";
  const line2Array = line2Text.split('');
  
  // Create animated values for each letter in both lines
  const [line1AnimatedValues] = useState(() =>
    line1Array.map(() => new Animated.Value(0))
  );
  
  const [line2AnimatedValues] = useState(() =>
    line2Array.map(() => new Animated.Value(0))
  );

  useEffect(() => {
    // Stagger animation for line 1
    const line1Animations = line1AnimatedValues.map((animVal, index) =>
      Animated.timing(animVal, {
        toValue: 1,
        duration: 100,
        delay: index * 30,
        useNativeDriver: true,
      })
    );

    // Stagger animation for line 2 (starts after line 1 completes)
    const line1Duration = line1Array.length * 30 + 100;
    const line2Animations = line2AnimatedValues.map((animVal, index) =>
      Animated.timing(animVal, {
        toValue: 1,
        duration: 100,
        delay: line1Duration + index * 30,
        useNativeDriver: true,
      })
    );

    // Start all animations
    Animated.stagger(0, [...line1Animations, ...line2Animations]).start();
  }, [line1AnimatedValues, line2AnimatedValues, line1Array.length]);

  useEffect(() => {
    // Auto-call onDone after duration
    const timer = setTimeout(() => {
      onDone && onDone();
    }, duration);

    return () => clearTimeout(timer);
  }, [onDone, duration]);

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* Tagline text with letter-by-letter 3D animation */}
      <View style={styles.taglineContainer}>
        {/* App logo, centred directly above the tagline. */}
        <Image source={appLogo} style={styles.logo} resizeMode="contain" />

        <View style={styles.animatedTextWrapper}>
          {/* First line */}
          {line1Array.map((char, index) => (
            <AnimatedLetter
              key={`line1-${index}`}
              char={char}
              animValue={line1AnimatedValues[index]}
            />
          ))}
        </View>
        
        <View style={styles.animatedTextWrapper}>
          {/* Second line */}
          {line2Array.map((char, index) => (
            <AnimatedLetter
              key={`line2-${index}`}
              char={char}
              animValue={line2AnimatedValues[index]}
            />
          ))}
        </View>
      </View>

      {/* Bottom background image */}
      <Image
        source={splashScreenBg}
        style={styles.bottomImage}
        resizeMode="cover"
      />
    </View>
  );
};

// Animated letter component with 3D perspective effect
const AnimatedLetter = ({ char, animValue }) => {
  const opacity = animValue;
  const scale = animValue.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.5, 1.1, 1],
  });
  const rotateZ = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['45deg', '0deg'],
  });
  const translateY = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [40, 0],
  });

  return (
    <Animated.Text
      style={[
        styles.letterText,
        {
          opacity,
          transform: [
            { scale },
            { rotateZ },
            { translateY },
          ],
        },
      ]}
    >
      {char === ' ' ? '\u00A0' : char}
    </Animated.Text>
  );
};

export default SplashScreen2;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'space-between',
    alignItems: 'center',
    position: 'relative',
  },
  taglineContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: wp('5%'),
    marginBottom: hp('10%')
  },
  // Width scales with the screen, but the HEIGHT is in hp() on purpose: the
  // tight dimension on this screen is vertical, because the illustration below
  // is absolutely positioned (bottom: 50, height: 25%) and the tagline block is
  // centred above it. A width-derived height overlapped that illustration on
  // short screens (320x480). `contain` keeps the artwork's aspect ratio inside
  // whatever box this works out to, so it never stretches.
  logo: {
    width: wp('55%'),
    height: hp('12%'),
    marginBottom: hp('2%'),
  },
  animatedTextWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  letterText: {
    fontSize: wp('5.5%'),
    fontWeight: '400',
    color: '#999999',
    lineHeight: wp('8%'),
  },
  bottomImage: {
    width: '100%',
    height: hp('25%'),
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
  },
});
