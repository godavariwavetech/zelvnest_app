import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  Image,
  ImageBackground,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  PanResponder,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

// Gradient backgrounds (teal / orange / blue) for the three intro slides.
const bg1 = require('../assets/splashScreenBg1.png');
const bg2 = require('../assets/splashScreenBg2.png');
const bg3 = require('../assets/splashScreenBg3.png');

// Hero illustrations — stand-ins reusing existing assets until final art is added.
const groceryHero = require('../assets/groceriesImg.png');
const foodHero = require('../assets/foodOnboarding.png');
const waterHero = require('../assets/waterStoreImg.png');

const SLIDES = [
  {
    key: 'grocery',
    bg: bg1,
    bgColor: '#0AA0AE', // teal — matches splashScreenBg1
    hero: groceryHero,
    title: 'Fresh Groceries at\nYour Fingertips',
    subtitle: 'Shop daily essentials and fresh items with quick delivery.',
    accent: '#0E7C9D',
  },
  {
    key: 'food',
    bg: bg2,
    bgColor: '#F2994A', // orange — matches splashScreenBg2
    hero: foodHero,
    title: 'Find The Best Food\nNear You',
    subtitle: 'Browse delicious dishes from local restaurants.',
    accent: '#EC7A1C',
  },
  {
    key: 'water',
    bg: bg3,
    bgColor: '#1E88C7', // blue — matches splashScreenBg3
    hero: waterHero,
    title: 'Pure & Safe Drinking\nWater',
    subtitle:
      'Order water cans anytime or choose a subscription plan for regular doorstep delivery.',
    accent: '#1E88C7',
  },
];

// A 3-slide first-run intro. `onDone` is called when the user taps Skip (any
// slide) or the next arrow on the last slide.
const OnboardingScreen = ({ onDone }) => {
  const [index, setIndex] = useState(0);
  const indexRef = useRef(index);
  
  // Create panResponder ref with lazy initialization
  const panResponder = useRef(null);
  
  // Initialize panResponder if not already done
  if (!panResponder.current) {
    panResponder.current = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderRelease: (evt, { dx }) => {
        const threshold = 40; // Minimum swipe distance in pixels
        
        // Swipe right (dx > 0) -> go to previous slide
        if (dx > threshold && indexRef.current > 0) {
          setIndex(i => Math.max(0, i - 1));
        }
        // Swipe left (dx < 0) -> go to next slide
        else if (dx < -threshold && indexRef.current < SLIDES.length - 1) {
          setIndex(i => Math.min(SLIDES.length - 1, i + 1));
        }
      },
    });
  }

  // Update the ref whenever index changes
  React.useEffect(() => {
    indexRef.current = index;
  }, [index]);

  // Ensure index stays within bounds
  const safeIndex = Math.max(0, Math.min(index, SLIDES.length - 1));
  const slide = SLIDES[safeIndex];
  const isLast = safeIndex === SLIDES.length - 1;

  const handleNext = () => {
    if (isLast) onDone && onDone();
    else setIndex(i => Math.min(SLIDES.length - 1, i + 1));
  };

  return (
    <SafeAreaView
      // The artwork is shifted up, so its colour has to continue below it.
      style={[styles.safeContainer, { backgroundColor: slide.bgColor }]}
      edges={['left', 'right']}
    >
      <ImageBackground
        source={slide.bg}
        style={[styles.bg, { backgroundColor: slide.bgColor }]}
        resizeMode="cover"
        {...panResponder.current.panHandlers}
      >
        <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

        {/* Skip -> straight out of onboarding */}
        <TouchableOpacity
          style={[styles.skipBtn, { top: hp('1.5%') }]}
          activeOpacity={0.8}
          onPress={() => onDone && onDone()}
        >
          <Text style={[styles.skipText, { color: slide.accent }]}>Skip</Text>
        </TouchableOpacity>

        {/* Hero illustration */}
        <View style={styles.heroWrap}>
          <Image source={slide.hero} style={styles.hero} resizeMode="contain" />
        </View>

        {/* Title + subtitle */}
        <View style={styles.textWrap}>
          <Text style={styles.title}>{slide.title}</Text>
          <Text style={styles.subtitle}>{slide.subtitle}</Text>
        </View>

        {/* Page indicator */}
        <View style={styles.dotsRow}>
          {SLIDES.map((s, i) => (
            <View
              key={s.key}
              style={[
                styles.dot,
                i === index
                  ? { backgroundColor: slide.accent, width: wp('6%') }
                  : styles.dotInactive,
              ]}
            />
          ))}
        </View>

        {/* Next arrow (sits in the bottom safe area) */}
        <View style={[styles.nextWrap, { paddingBottom: hp('4%') }]}>
          <TouchableOpacity
            style={[styles.nextBtn, { backgroundColor: slide.accent }]}
            activeOpacity={0.85}
            onPress={handleNext}
          >
            <Text style={styles.nextArrow}>→</Text>
          </TouchableOpacity>
        </View>
      </ImageBackground>
    </SafeAreaView>
  );
};

export default OnboardingScreen;

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: '#0aa0ae04',
  },
  bg: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0AA0AE',
    paddingVertical: hp('2%'),
    position: 'relative',
    top: hp('-6%'),
  },
  skipBtn: {
    marginTop: hp('10%'),
    // marginRight: wp('0%'),
    position: 'absolute',
    right: wp('5%'),
    // top: hp('1-1.5%'),
    backgroundColor: 'rgba(255,255,255,0.75)',
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('0.7%'),
    borderRadius: 20,
    zIndex: 2,
  },
  skipText: {
    fontSize: 14,
    fontWeight: '700',
  },
  heroWrap: {
    flex: 0.5,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: hp('46%')
  },
  hero: {
    width: wp('70%'),
    height: wp('70%'),
    marginBottom: hp('15%')
  },
  textWrap: {
    paddingHorizontal: wp('8%'),
    alignItems: 'center',
    marginVertical: hp('1%'),
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1A1A1A',
    textAlign: 'center',
    lineHeight: 32,
  },
  subtitle: {
    fontSize: 14,
    color: '#5A5A5A',
    textAlign: 'center',
    marginTop: hp('1.5%'),
    lineHeight: 20,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: hp('1%'),
  },
  dot: {
    width: wp('2%'),
    height: wp('2%'),
    borderRadius: wp('1%'),
    marginHorizontal: 4,
  },
  dotInactive: {
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  nextWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: hp('5%'),
  },
  nextBtn: {
    width: wp('15%'),
    height: wp('15%'),
    borderRadius: wp('7.5%'),
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    marginBottom: hp('-2.8%'),
    marginRight: wp('1%')
  },
  nextArrow: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '700',
    marginTop: hp('-0.5%'),
  },
});
