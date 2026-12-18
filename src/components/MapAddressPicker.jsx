import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  StatusBar,
  Platform,
} from 'react-native';
import MapView, { PROVIDER_DEFAULT, PROVIDER_GOOGLE } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import { reverseGeocode } from '../api/geocode';
import { USER_LAT, USER_LNG } from '../api/config';
import {
  requestLocationPermission,
  ensureLocationEnabled,
  getCurrentPosition,
} from '../utils/location';

const TEAL = '#0E7C9D';
const backIcon = require('../assets/icons/back.png');
const pinIcon = require('../assets/icons/location.png');

const DELTA = { latitudeDelta: 0.004, longitudeDelta: 0.004 };

/**
 * Full-screen map address picker. The map pans under a fixed centre pin; the
 * coordinate under the pin is reverse-geocoded into a readable address. Tapping
 * "Confirm Location" hands { lat, lng, address } back to the caller.
 *
 * @param {object}   props
 * @param {boolean}  props.visible
 * @param {function} props.onClose
 * @param {function} props.onConfirm  Called with { lat, lng, address }.
 * @param {object}   [props.initialCoords] { lat, lng } to centre on first.
 */
const MapAddressPicker = ({ visible, onClose, onConfirm, initialCoords }) => {
  const insets = useSafeAreaInsets();
  const mapRef = useRef(null);
  const geoReq = useRef(0); // guards against out-of-order reverse-geocode replies

  const [region, setRegion] = useState(null);
  const [center, setCenter] = useState(null); // { latitude, longitude } under the pin
  const [address, setAddress] = useState('');
  const [resolving, setResolving] = useState(false);

  // On open, draw the map IMMEDIATELY on a sensible default (explicit coords, or
  // the app's default service coordinate) so rendering never blocks on a GPS
  // fix. If no coords were passed, pan to the device location in the background
  // once a fix arrives — the map is already visible meanwhile.
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;

    let lat = Number(initialCoords?.lat);
    let lng = Number(initialCoords?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      lat = USER_LAT;
      lng = USER_LNG;
    }
    setRegion({ latitude: lat, longitude: lng, ...DELTA });
    setCenter({ latitude: lat, longitude: lng });
    setAddress('');
    resolveAddress(lat, lng);

    if (!initialCoords) {
      (async () => {
        try {
          const granted = await requestLocationPermission();
          const enabled = granted && (await ensureLocationEnabled());
          if (!enabled || cancelled) return;
          const pos = await getCurrentPosition();
          if (cancelled) return;
          const next = { latitude: pos.latitude, longitude: pos.longitude, ...DELTA };
          if (mapRef.current) {
            // onRegionChangeComplete refreshes the centre + address after the pan.
            mapRef.current.animateToRegion(next, 600);
          } else {
            setRegion(next);
            setCenter({ latitude: pos.latitude, longitude: pos.longitude });
            resolveAddress(pos.latitude, pos.longitude);
          }
        } catch (e) {
          console.log('[MapPicker] GPS center error:', e.message);
        }
      })();
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialCoords]);

  const resolveAddress = useCallback(async (lat, lng) => {
    const reqId = ++geoReq.current;
    setResolving(true);
    try {
      const geo = await reverseGeocode(lat, lng);
      if (reqId !== geoReq.current) return; // a newer request superseded this one
      setAddress(geo?.formattedAddress || '');
    } catch (e) {
      if (reqId !== geoReq.current) return;
      console.log('[MapPicker] reverseGeocode error:', e.message);
      setAddress('');
    } finally {
      if (reqId === geoReq.current) setResolving(false);
    }
  }, []);

  // Fired when the user stops panning the map.
  const handleRegionChangeComplete = reg => {
    setCenter({ latitude: reg.latitude, longitude: reg.longitude });
    resolveAddress(reg.latitude, reg.longitude);
  };

  // Recenter the map on the current device location.
  const handleLocateMe = async () => {
    try {
      const granted = await requestLocationPermission();
      if (!granted) return;
      const enabled = await ensureLocationEnabled();
      if (!enabled) return;
      const pos = await getCurrentPosition();
      const next = { latitude: pos.latitude, longitude: pos.longitude, ...DELTA };
      mapRef.current?.animateToRegion(next, 500);
    } catch (e) {
      console.log('[MapPicker] locate me error:', e.message);
    }
  };

  const handleConfirm = () => {
    if (!center) return;
    onConfirm &&
      onConfirm({
        lat: String(center.latitude),
        lng: String(center.longitude),
        address,
      });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

        {region && (
          <MapView
            ref={mapRef}
            provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
            style={StyleSheet.absoluteFill}
            initialRegion={region}
            onRegionChangeComplete={handleRegionChangeComplete}
            showsUserLocation
            showsMyLocationButton={false}
          />
        )}

        {/* Fixed centre pin — the coordinate under this is what gets saved. */}
        <View pointerEvents="none" style={styles.centerPin}>
          <Image source={pinIcon} style={styles.centerPinIcon} resizeMode="contain" />
          <View style={styles.centerPinDot} />
        </View>

        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity style={styles.backBtn} activeOpacity={0.7} onPress={onClose}>
            <Image source={backIcon} style={styles.backArrow} resizeMode="contain" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Select Location</Text>
        </View>

        {/* Locate-me button */}
        <TouchableOpacity
          style={[styles.locateBtn, { bottom: insets.bottom + hp('22%') }]}
          activeOpacity={0.85}
          onPress={handleLocateMe}
        >
          <Image source={pinIcon} style={styles.locateIcon} resizeMode="contain" />
        </TouchableOpacity>

        {/* Bottom card: resolved address + confirm */}
        <View style={[styles.bottomCard, { paddingBottom: insets.bottom + hp('2%') }]}>
          <Text style={styles.bottomLabel}>Delivering your order to</Text>
          <View style={styles.addressRow}>
            <Image source={pinIcon} style={styles.addressPin} resizeMode="contain" />
            <View style={styles.addressTextWrap}>
              {resolving ? (
                <ActivityIndicator size="small" color={TEAL} style={{ alignSelf: 'flex-start' }} />
              ) : (
                <Text style={styles.addressText} numberOfLines={3}>
                  {address || 'Move the map to pick your location'}
                </Text>
              )}
            </View>
          </View>

          <TouchableOpacity
            style={[styles.confirmBtn, (!center || resolving) && styles.confirmBtnDisabled]}
            activeOpacity={0.9}
            disabled={!center || resolving}
            onPress={handleConfirm}
          >
            <Text style={styles.confirmText}>Confirm Location</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export default MapAddressPicker;

const PIN_SIZE = wp('9%');

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#E9EEF0' },

  // Header
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    paddingBottom: hp('1.4%'),
  },
  backBtn: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('5%'),
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  backArrow: { width: wp('5%'), height: wp('5%'), tintColor: TEAL },
  headerTitle: {
    marginLeft: wp('3%'),
    fontSize: wp('4.6%'),
    fontWeight: '700',
    color: '#13343B',
    textShadowColor: 'rgba(255,255,255,0.9)',
    textShadowRadius: 3,
  },

  // Fixed centre pin
  centerPin: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -PIN_SIZE / 2,
    // Lift the pin so its tip sits on the exact centre.
    marginTop: -PIN_SIZE,
    alignItems: 'center',
  },
  centerPinIcon: { width: PIN_SIZE, height: PIN_SIZE, tintColor: TEAL },
  centerPinDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.35)',
    marginTop: -2,
  },

  // Locate-me FAB
  locateBtn: {
    position: 'absolute',
    right: wp('5%'),
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('6%'),
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  locateIcon: { width: wp('6%'), height: wp('6%'), tintColor: TEAL },

  // Bottom card
  bottomCard: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: wp('5%'),
    paddingTop: hp('2.2%'),
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -2 },
  },
  bottomLabel: {
    fontSize: wp('3.3%'),
    color: '#8A9298',
    fontWeight: '600',
    marginBottom: hp('1%'),
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: hp('2%'),
  },
  addressPin: {
    width: wp('5%'),
    height: wp('5%'),
    tintColor: TEAL,
    marginRight: wp('2.5%'),
    marginTop: 2,
  },
  addressTextWrap: { flex: 1, minHeight: hp('4%'), justifyContent: 'center' },
  addressText: {
    fontSize: wp('3.8%'),
    color: '#1A1A1A',
    fontWeight: '600',
    lineHeight: wp('5.4%'),
  },
  confirmBtn: {
    backgroundColor: TEAL,
    borderRadius: 14,
    paddingVertical: hp('1.9%'),
    alignItems: 'center',
  },
  confirmBtnDisabled: { opacity: 0.5 },
  confirmText: { color: '#FFFFFF', fontSize: wp('4.3%'), fontWeight: '700' },
});
