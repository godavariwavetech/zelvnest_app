import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  ImageBackground,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Alert,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import {
  requestLocationPermission,
  ensureLocationEnabled,
  getCurrentPosition,
} from '../utils/location';
import { getUserLocation } from '../api/location';
import { reverseGeocode } from '../api/geocode';
import { saveAddress } from '../api/address';
import { DEFAULT_LOCATION_ID } from '../api/config';

const mapPin = require('../assets/mapPin.png');
const locationBg = require('../assets/locationBg.png');

// Location prompt shown after OTP. "Turn on Device Location" asks for the OS
// location permission, reads the device GPS, reverse-geocodes it into a readable
// address, saves it as the customer's delivery address, and hands it up to the
// app so the HomeScreen shows it.
const LocationScreen = ({ onContinue, customer }) => {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  const handleDeviceLocation = async () => {
    console.log('[LOCATION] Turn on Device Location pressed');
    if (busy) return;
    setBusy(true);
    try {
      const allowed = await requestLocationPermission();
      if (!allowed) {
        Alert.alert(
          'Location permission needed',
          'Please allow location access, or enter your delivery location manually.',
        );
        return;
      }

      // Make sure GPS is actually on — shows the system "turn on location" dialog.
      const enabled = await ensureLocationEnabled();
      if (!enabled) {
        Alert.alert(
          'Turn on location',
          'Device location is off. Please turn on location to continue, or enter your delivery location manually.',
        );
        return;
      }

      const coords = await getCurrentPosition();
      // Resolve the serviceable area for these coordinates (null if out of area).
      const location = await getUserLocation(coords.latitude, coords.longitude);
      if (!location) {
        Alert.alert(
          'Out of service area',
          "We don't deliver to your current location yet. You can still browse the app.",
        );
      }

      // Reverse-geocode the GPS fix into a human-readable address for the saved
      // record / Home header. Fall back to the serviceable area name or raw
      // coordinates if Google returns nothing.
      let fullAddress = '';
      try {
        const geo = await reverseGeocode(coords.latitude, coords.longitude);
        fullAddress = geo?.formattedAddress || '';
      } catch (e) {
        console.log('[LOCATION] reverseGeocode error:', e.message);
      }
      if (!fullAddress) {
        fullAddress = location?.location_name
          ? `Current location • ${location.location_name}`
          : `Lat ${coords.latitude.toFixed(5)}, Lng ${coords.longitude.toFixed(5)}`;
      }

      // Persist it as the customer's delivery address so it appears in the
      // Address screen and on the Home header.
      let savedAddress = null;
      if (customer?.customer_id) {
        const payload = {
          customer_id: customer.customer_id,
          customer_name: customer.customer_name || '',
          customer_mobile_number: customer.customer_mobile_number || '',
          address_type: 'Home',
          full_address: fullAddress,
          customer_latitude: String(coords.latitude),
          customer_longitude: String(coords.longitude),
          location_id: location?.id || DEFAULT_LOCATION_ID,
        };
        try {
          await saveAddress(payload);
          savedAddress = payload;
        } catch (e) {
          console.log('[LOCATION] saveAddress error:', e.message);
        }
      }

      onContinue && onContinue({ location, coords, address: savedAddress });
    } catch (e) {
      console.log('[LOCATION] device location error:', e.message);
      Alert.alert(
        'Could not get your location',
        'Make sure location/GPS is turned on, then try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleManual = () => {
    console.log('[LOCATION] Enter Delivery Location Manually pressed');
    // Hand off to the manual address-entry screen (LocationDetails).
    onContinue && onContinue({ manual: true, location: null, coords: null });
  };

  return (
    <ImageBackground
      source={locationBg}
      style={[styles.root, { paddingTop: insets.top + hp('3%') }]}
      resizeMode="cover"
    >
      <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

      <Text style={styles.title}>
        Set your location to explore nearby food and enjoy faster, accurate food
        delivery
      </Text>

      <View style={styles.illustrationWrap}>
        <Image source={mapPin} style={styles.illustration} resizeMode="contain" />
      </View>

      <View style={[styles.actions, { paddingBottom: insets.bottom + hp('2%') }]}>
        <TouchableOpacity activeOpacity={0.85} onPress={handleDeviceLocation} disabled={busy}>
          <LinearGradient
            colors={['#17A2C4', '#0E7C9D']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.primaryBtn}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryText}>Turn on Device Location</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtn}
          activeOpacity={0.85}
          onPress={handleManual}
          disabled={busy}
        >
          <Text style={styles.secondaryText}>Enter Delivery Location Manually</Text>
        </TouchableOpacity>
      </View>
    </ImageBackground>
  );
};

export default LocationScreen;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F6FBFC',
    paddingHorizontal: wp('6%'),
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1A3A42',
    textAlign: 'center',
    lineHeight: 24,
  },
  illustrationWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  illustration: {
    width: wp('70%'),
    height: wp('70%'),
  },
  actions: {
    width: '100%',
  },
  primaryBtn: {
    height: hp('6.5%'),
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#0E7C9D',
    shadowOpacity: 0.3,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryBtn: {
    height: hp('6.5%'),
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#17A2C4',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: hp('1.6%'),
  },
  secondaryText: {
    color: '#0E7C9D',
    fontSize: 15,
    fontWeight: '600',
  },
});
