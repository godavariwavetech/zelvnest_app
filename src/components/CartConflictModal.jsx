import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const TEAL = '#0E7C9D';

// A plain function (guardedCartAdd.js) has to open this, so the modal is driven
// by a tiny module-level registry instead of React state. Every mounted
// <CartConflictHost /> registers itself and the most recently mounted one shows
// the prompt. That matters on iOS: a Modal can only be presented from the
// topmost modal, so a host is also mounted inside full-screen Modals (the
// restaurant page) to appear above them.
const hosts = [];

export const showCartConflict = options => {
  const host = hosts[hosts.length - 1];
  if (!host) return false;
  host(options);
  return true;
};

const KIND_ICON = { water: '💧', food: '🍽️', other: '🛒' };

export const CartConflictHost = () => {
  const [state, setState] = useState(null);
  const openRef = useRef(null);
  openRef.current = setState;

  useEffect(() => {
    const open = options => openRef.current(options);
    hosts.push(open);
    return () => {
      const i = hosts.indexOf(open);
      if (i >= 0) hosts.splice(i, 1);
    };
  }, []);

  const close = useCallback(() => setState(null), []);
  const confirm = () => {
    const run = state?.onConfirm;
    setState(null);
    run && run();
  };

  return (
    <Modal
      visible={!!state}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={close}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <LinearGradient colors={['#CDEFFA', '#9AD6E8']} style={styles.iconWrap}>
            <Text style={styles.icon}>{KIND_ICON[state?.inCart] || '🛒'}</Text>
          </LinearGradient>

          <Text style={styles.title}>Order separately</Text>
          <Text style={styles.message}>{state?.message}</Text>

          <View style={styles.swap}>
            <View style={styles.pill}>
              <Text style={styles.pillText}>{state?.inCartLabel}</Text>
            </View>
            <Text style={styles.swapSign}>≠</Text>
            <View style={[styles.pill, styles.pillIncoming]}>
              <Text style={[styles.pillText, styles.pillIncomingText]}>{state?.incomingLabel}</Text>
            </View>
          </View>

          <TouchableOpacity activeOpacity={0.9} onPress={confirm}>
            <LinearGradient
              colors={['#1E8FB5', TEAL]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryText}>Clear cart & add</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={0.7} style={styles.secondaryBtn} onPress={close}>
            <Text style={styles.secondaryText}>Keep my cart</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: wp('7%'),
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingHorizontal: wp('6%'),
    paddingTop: hp('3.5%'),
    paddingBottom: hp('2.5%'),
    alignItems: 'center',
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  iconWrap: {
    width: wp('20%'),
    height: wp('20%'),
    borderRadius: wp('10%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: hp('1.8%'),
  },
  icon: { fontSize: wp('9.5%') },
  title: { fontSize: wp('5.2%'), fontWeight: '800', color: '#1A1A1A' },
  message: {
    fontSize: wp('3.6%'),
    color: '#5A5A5A',
    textAlign: 'center',
    lineHeight: wp('5.4%'),
    marginTop: hp('1%'),
  },
  swap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: hp('2%'),
    marginBottom: hp('2.6%'),
  },
  pill: {
    backgroundColor: '#DCF1F8',
    borderRadius: 20,
    paddingVertical: hp('0.8%'),
    paddingHorizontal: wp('4%'),
  },
  pillText: { color: TEAL, fontWeight: '700', fontSize: wp('3.4%') },
  pillIncoming: { backgroundColor: '#FDEBD9' },
  pillIncomingText: { color: '#C25E12' },
  swapSign: { marginHorizontal: wp('2.5%'), fontSize: wp('5%'), color: '#9AA0A6', fontWeight: '700' },
  primaryBtn: {
    width: wp('76%'),
    height: hp('6.2%'),
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: '#FFFFFF', fontWeight: '800', fontSize: wp('4%') },
  secondaryBtn: { paddingVertical: hp('1.6%') },
  secondaryText: { color: '#5A5A5A', fontWeight: '700', fontSize: wp('3.8%') },
});
