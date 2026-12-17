import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  Animated,
  Easing,
  StyleSheet,
  StatusBar,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

// const logo = require('../assets/appLogo3.png');
const logo1 = require('../assets/appLogo2.png');
const bgIllustration = require('../assets/splashScreenBg6.png');

// Branded splash shown after onboarding. Animates the logo, tagline and
// illustration in, then calls `onDone` (-> Login) after `duration` ms.
const SplashScreen = ({ onDone, duration = 2000 }) => {
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.7)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const taglineY = useRef(new Animated.Value(20)).current;
  const bgOpacity = useRef(new Animated.Value(0)).current;
  const bgY = useRef(new Animated.Value(40)).current;
  
  // Letter animations for "Zel V Nest"
  const letterAnimations = useRef(
    'Zel V Nest'.split('').map(() => ({
      opacity: new Animated.Value(0),
      translateY: new Animated.Value(20),
    }))
  ).current;

  const [letterAnimsInitialized, setLetterAnimsInitialized] = useState(false);

  useEffect(() => {
    Animated.sequence([
      // Logo pops in while the illustration rises from the bottom.
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 5,
          tension: 60,
          useNativeDriver: true,
        }),
        Animated.timing(bgOpacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(bgY, {
          toValue: 0,
          duration: 700,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      // Tagline fades up afterwards.
      Animated.parallel([
        Animated.timing(taglineOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(taglineY, {
          toValue: 0,
          duration: 500,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    // Animate each letter with bounce and cascade
    letterAnimations.forEach((letterAnim, index) => {
      Animated.sequence([
        Animated.delay(1400 + index * 80), // Start after other animations, 80ms between letters
        Animated.parallel([
          Animated.timing(letterAnim.opacity, {
            toValue: 1,
            duration: 300,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.spring(letterAnim.translateY, {
            toValue: 0,
            friction: 4,
            tension: 50,
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    });

    // Animate tagline letters with bounce and cascade
    // taglineLetterAnimations.forEach((letterAnim, index) => {
    //   Animated.sequence([
    //     Animated.delay(500 + index * 30), // Start at 500ms, 30ms between each letter
    //     Animated.parallel([
    //       Animated.timing(letterAnim.opacity, {
    //         toValue: 1,
    //         duration: 250,
    //         easing: Easing.out(Easing.cubic),
    //         useNativeDriver: true,
    //       }),
    //       Animated.spring(letterAnim.translateY, {
    //         toValue: 0,
    //         friction: 4,
    //         tension: 50,
    //         useNativeDriver: true,
    //       }),
    //     ]),
    //   ]).start();
    // });

    const timer = setTimeout(() => onDone && onDone(), duration);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

      <Animated.Image
        source={logo1}
        resizeMode="contain"
        style={[
          styles.logo,
          { opacity: logoOpacity, transform: [{ scale: logoScale }] },
        ]}
      />

      {/* <Animated.View
        style={{ opacity: taglineOpacity, transform: [{ translateY: taglineY }] }}
      >
        <Text style={styles.tagline}>
          A Smarter Way to Get,{'\n'}
          Everything Delivered to{' '}
          <Text style={styles.taglineAccent}>Your Doorsteps.</Text>
        </Text>
      </Animated.View> */}

      {/* <View style={styles.appTitleContainer}>
        {'Zel V Nest'.split('').map((letter, index) => (
          <Animated.Text
            key={index}
            style={[
              styles.appTitle,
              {
                opacity: letterAnimations[index].opacity,
                transform: [
                  { translateY: letterAnimations[index].translateY },
                ],
              },
            ]}
          >
            {letter}
          </Animated.Text>
        ))}
      </View> */}

      <Animated.Image
        source={bgIllustration}
        resizeMode="contain"
        style={[
          styles.illustration,
          { opacity: bgOpacity, transform: [{ translateY: bgY }] },
        ]}
      />
    </View>
  );
};

export default SplashScreen;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#3ae1ffff',
    alignItems: 'center',
  },
  logo: {
    width: wp('65%'),
    height: wp('36%'),
    borderRadius: 18,
    marginTop: hp('34%'),
  },
  tagline: {
    marginTop: hp('3%'),
    fontSize: 18,
    fontStyle: 'italic',
    fontWeight: '600',
    color: '#0E7C9D',
    textAlign: 'center',
    lineHeight: 26,
    paddingHorizontal: wp('8%'),
  },
  taglineAccent: {
    color: '#2E8B4A',
  },

  appTitle: {
    fontSize: wp('10%'),
    marginTop: hp('5%'),
    color: '#0E7C9D',
    // backgroundColor :'#FFFFFF',
    // marginHorizontal: wp('2%')
  },
  appTitleContainer: {
    flexDirection: 'row',
    marginTop: hp('10%'),
    justifyContent: 'center',
    alignItems: 'center',
  },
  illustration: {
    position: 'absolute',
    bottom: 0,
    width: wp('100%'),
    height: hp('38%'),
  },
});
