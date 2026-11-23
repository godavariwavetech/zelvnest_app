import React from 'react';
import {
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const backIcon = require('../assets/icons/back.png');

/**
 * Reusable teal gradient header with a back arrow and title.
 * Used across the Profile sub-screens (My Account, Settings, ...).
 *
 * @param {object}   props
 * @param {string}   props.title          Title shown next to the back arrow.
 * @param {function} props.onBack         Called when the back arrow is tapped.
 * @param {string}   [props.actionIcon]   Optional right-side glyph (e.g. '✏️').
 * @param {function} [props.onActionPress] Called when the right action is tapped.
 * @param {boolean}  [props.actionActive] Highlights the action (e.g. edit mode on).
 */
const ScreenHeader = ({ title, onBack, actionIcon, onActionPress, actionActive }) => {
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient
      colors={['#6FD0E0', '#2E9CB8']}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={[styles.header, { paddingTop: insets.top + hp('1%') }]}
    >
      <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />
      <TouchableOpacity style={styles.backBtn} activeOpacity={0.7} onPress={onBack}>
        <Image source={backIcon} style={styles.backIcon} resizeMode="contain" />
      </TouchableOpacity>
      <Text style={styles.title}>{title}</Text>
      {actionIcon ? (
        <TouchableOpacity
          style={[styles.actionBtn, actionActive && styles.actionBtnActive]}
          activeOpacity={0.7}
          onPress={onActionPress}
        >
          <Text style={styles.actionIcon}>{actionIcon}</Text>
        </TouchableOpacity>
      ) : null}
    </LinearGradient>
  );
};

export default ScreenHeader;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    paddingBottom: hp('2%'),
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  backBtn: {
    width: wp('9%'),
    height: wp('9%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: {
    width: wp('4.5%'),
    height: wp('4.5%'),
    tintColor: '#FFFFFF',
  },
  title: {
    flex: 1,
    marginLeft: wp('1%'),
    fontSize: wp('5%'),
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionBtn: {
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: wp('4.5%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnActive: {
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  actionIcon: {
    fontSize: wp('4.6%'),
  },
});
