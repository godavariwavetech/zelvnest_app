import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import MapView, { PROVIDER_DEFAULT, PROVIDER_GOOGLE, Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import { getUserLocation } from '../api/location';
import { saveAddress } from '../api/address';
import { USER_LAT, USER_LNG, DEFAULT_LOCATION_ID } from '../api/config';

const TEAL = '#0E7C9D';

const mapPin = require('../assets/icons/location.png');
const homeIcon = require('../assets/icons/home.png');
const storeIcon = require('../assets/icons/store.png');
const chevronRight = require('../assets/icons/chevron-right.png');

// Address-type chips shown as the Home / Office / Others selector (see design).
// These labels are stored as-is in customer_delivery_address_t.address_type.
const ADDRESS_TYPES = [
  { key: 'Home', label: 'Home', icon: homeIcon },
  { key: 'Office', label: 'Office', icon: storeIcon },
  { key: 'Others', label: 'Others', icon: chevronRight },
];

/**
 * Address details entry screen — the third step of onboarding, reached from the
 * LocationScreen's "Enter Delivery Location Manually" button.
 *
 * Layout: the selected location's map fills the screen as a non-interactive
 * backdrop, with a white rounded panel over it carrying the form. The map is
 * display-only (no pan/zoom/tap) so this screen never becomes a second location
 * picker — the location itself is chosen on the previous screen.
 *
 * On mount it resolves the serviceable area for our default coordinates
 * (USER_LAT / USER_LNG) via /getuserlocation, so we get a real location_id and
 * location_name instead of a hard-coded id. The individual fields (door no, pin,
 * landmark) are composed into the single full_address column the backend stores,
 * and the resolved location's coordinates are sent as the lat/long defaults.
 *
 * @param {object}   props
 * @param {object}   props.customer          Signed-in customer (prefills name/mobile).
 * @param {function} props.onSaved           Called with { location, address } after a save.
 * @param {function} [props.onBack]          Optional back handler (the panel's X).
 * @param {object}   [props.location]        Location already resolved by the caller.
 * @param {object}   [props.initialCoords]   { latitude, longitude } already picked.
 */
const LocationDetails = ({ customer, onSaved, onBack, location: locationProp, initialCoords }) => {
  const insets = useSafeAreaInsets();
  const customerId = customer?.customer_id;

  // Serviceable location. When the previous screen already resolved one we keep
  // it instead of looking it up again, so the coordinates shown on the map and
  // saved with the address are the ones the customer selected.
  const [location, setLocation] = useState(locationProp || null);
  const [resolving, setResolving] = useState(!locationProp);

  const [addressType, setAddressType] = useState('Home');
  const [name, setName] = useState(customer?.customer_name || '');
  const [mobile, setMobile] = useState(customer?.customer_mobile_number || '');
  const [building, setBuilding] = useState('');
  const [pincode, setPincode] = useState('');
  const [landmark, setLandmark] = useState('');
  const [saving, setSaving] = useState(false);
  // "Add More Details" — optional extras, folded into the same full_address.
  const [moreOpen, setMoreOpen] = useState(false);
  const [floor, setFloor] = useState('');
  const [directions, setDirections] = useState('');

  // Resolve the serviceable area once, so we can save the real location_id.
  // Skipped entirely when the caller already passed a location.
  useEffect(() => {
    if (locationProp) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const loc = await getUserLocation(
          initialCoords?.latitude || USER_LAT,
          initialCoords?.longitude || USER_LNG,
        );
        if (!cancelled) setLocation(loc);
      } catch (e) {
        console.log('[LocationDetails] getUserLocation error:', e.message);
      } finally {
        if (!cancelled) setResolving(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locationProp, initialCoords]);

  const locationName = location?.location_name || 'Rajahmundry';

  // Coordinates behind the map and saved with the address. Priority: the coords
  // the caller passed, then the resolved serviceable location, then the config
  // default — never a value the customer did not implicitly choose.
  const latitude = Number(initialCoords?.latitude || location?.location_latitude || USER_LAT);
  const longitude = Number(initialCoords?.longitude || location?.location_longitude || USER_LNG);
  const mapRegion = {
    latitude,
    longitude,
    latitudeDelta: 0.012,
    longitudeDelta: 0.012,
  };

  const handleSave = async () => {
    if (!customerId) {
      Alert.alert('Please log in', 'We could not find your account.');
      return;
    }
    if (name.trim() && !/^\p{L}[\p{L}\p{M} ]*$/u.test(name.trim())) {
      return Alert.alert('Invalid name', 'Name should contain only letters and spaces.');
    }
    if (mobile.trim() && !/^\d{10}$/.test(mobile.trim())) {
      return Alert.alert('Invalid mobile', 'Please enter a valid 10-digit mobile number.');
    }
    if (!building.trim()) {
      return Alert.alert('Missing address', 'Please enter your door / flat / building.');
    }

    // Compose the single full_address the backend stores from the detail fields.
    const fullAddress = [
      building.trim(),
      floor.trim(),
      landmark.trim() ? `Near ${landmark.trim()}` : '',
      directions.trim(),
      locationName,
      pincode.trim() ? `- ${pincode.trim()}` : '',
    ]
      .filter(Boolean)
      .join(', ')
      .replace(', -', ' -'); // tidy the pincode separator

    const payload = {
      customer_id: customerId,
      customer_name: name.trim(),
      customer_mobile_number: mobile.trim(),
      address_type: addressType,
      full_address: fullAddress,
      // Lat/long are required (customer_longitude is NOT NULL); default to the
      // resolved serviceable location's coordinates.
      customer_latitude: String(latitude),
      customer_longitude: String(longitude),
      // Real location_id from /getuserlocation instead of a static id.
      location_id: location?.id || DEFAULT_LOCATION_ID,
    };

    try {
      setSaving(true);
      await saveAddress(payload);
      onSaved && onSaved({ location, address: payload });
    } catch (e) {
      console.log('[LocationDetails] saveAddress error:', e.message);
      Alert.alert('Save failed', 'Could not save your address. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

      {/* The selected location's map, as a non-interactive backdrop. Every
          gesture is disabled so this can never become a second location picker. */}
      <View style={styles.mapWrap} pointerEvents="none">
        <MapView
          style={StyleSheet.absoluteFill}
          provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
          region={mapRegion}
          liteMode={Platform.OS === 'android'}
          scrollEnabled={false}
          zoomEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          toolbarEnabled={false}
        >
          <Marker coordinate={{ latitude, longitude }} />
        </MapView>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {/* White rounded form panel sitting over the map */}
        <View style={[styles.panel, { marginTop: insets.top + hp('20%') }]}>
          <View style={styles.panelHeader}>
            <Text style={styles.panelTitle}>Add Address</Text>
            {onBack && (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={onBack}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <Text style={styles.panelClose}>✕</Text>
              </TouchableOpacity>
            )}
          </View>

        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: hp('2%') },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          scrollEnabled={true}
        >
        {/* Which serviceable area this address falls in */}
        <View style={styles.locHeader}>
          <Image source={mapPin} style={styles.pin} resizeMode="contain" />
          <View style={styles.locHeaderText}>
            {resolving ? (
              <ActivityIndicator color={TEAL} style={styles.locSpinner} />
            ) : (
              <Text style={styles.locTitle} numberOfLines={1}>
                {locationName}
              </Text>
            )}
          </View>
        </View>

        {/* Address type selector */}
        <View style={styles.typeRow}>
          {ADDRESS_TYPES.map(t => {
            const active = addressType === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.typeChip, active && styles.typeChipActive]}
                activeOpacity={0.85}
                onPress={() => setAddressType(t.key)}
              >
                <Image
                  source={t.icon}
                  style={[styles.typeIcon, { tintColor: active ? TEAL : '#8A9298' }]}
                  resizeMode="contain"
                />
                <Text style={[styles.typeLabel, active && styles.typeLabelActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.typeUnderline} />

        {/* Name */}
        <Text style={styles.fieldLabel}>Name</Text>
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Name"
            placeholderTextColor="#AAB2B6"
          />
          {!!name && (
            <TouchableOpacity onPress={() => setName('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.clear}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Contact number */}
        <Text style={styles.fieldLabel}>Contact number</Text>
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            value={mobile}
            onChangeText={setMobile}
            placeholder="10-digit mobile number"
            placeholderTextColor="#AAB2B6"
            keyboardType="number-pad"
            maxLength={10}
          />
          {!!mobile && (
            <TouchableOpacity onPress={() => setMobile('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.clear}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Door no / Flat no / Building */}
        <Text style={styles.fieldLabel}>Door no/Flat no/ Building</Text>
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            value={building}
            onChangeText={setBuilding}
            placeholder="301, JSR Enclave"
            placeholderTextColor="#AAB2B6"
          />
          {!!building && (
            <TouchableOpacity onPress={() => setBuilding('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.clear}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Pin number */}
        <Text style={styles.fieldLabel}>Pin number</Text>
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            value={pincode}
            onChangeText={setPincode}
            placeholder="533125"
            placeholderTextColor="#AAB2B6"
            keyboardType="number-pad"
            maxLength={6}
          />
          {!!pincode && (
            <TouchableOpacity onPress={() => setPincode('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.clear}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Near by Landmark */}
        <Text style={styles.fieldLabel}>Near by Landmark</Text>
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            value={landmark}
            onChangeText={setLandmark}
            placeholder="Near by landmark"
            placeholderTextColor="#AAB2B6"
          />
          {!!landmark && (
            <TouchableOpacity onPress={() => setLandmark('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.clear}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Add More Details — optional extras, folded into the same
            full_address the backend stores. No new API field. */}
        <TouchableOpacity
          style={styles.moreRow}
          activeOpacity={0.7}
          onPress={() => setMoreOpen(o => !o)}
        >
          <Text style={styles.moreText}>Add More Details</Text>
          <Text style={styles.moreChevron}>{moreOpen ? '⌃' : '⌄'}</Text>
        </TouchableOpacity>

        {moreOpen && (
          <>
            <Text style={styles.fieldLabel}>Floor / Tower</Text>
            <View style={styles.inputWrap}>
              <TextInput
                style={styles.input}
                value={floor}
                onChangeText={setFloor}
                placeholder="2nd floor, Tower B"
                placeholderTextColor="#AAB2B6"
              />
              {!!floor && (
                <TouchableOpacity onPress={() => setFloor('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={styles.clear}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            <Text style={styles.fieldLabel}>Directions to reach</Text>
            <View style={[styles.inputWrap, styles.inputWrapMultiline]}>
              <TextInput
                style={[styles.input, styles.inputMultiline]}
                value={directions}
                onChangeText={setDirections}
                placeholder="Gate code, which entrance to use, etc."
                placeholderTextColor="#AAB2B6"
                multiline
                textAlignVertical="top"
              />
            </View>
          </>
        )}
        </ScrollView>

        {/* Save button */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + hp('1.2%') }]}>
          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            activeOpacity={0.9}
            disabled={saving}
            onPress={handleSave}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveBtnText}>Save Address</Text>
            )}
          </TouchableOpacity>
        </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

export default LocationDetails;

const styles = StyleSheet.create({
  // ---- Map backdrop + form panel ----
  mapWrap: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#E8EEF0',
  },
  panel: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 10,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
    paddingTop: hp('2.2%'),
    paddingBottom: hp('1%'),
  },
  panelTitle: {
    fontSize: wp('5.2%'),
    fontWeight: '800',
    color: '#1A1A1A',
  },
  panelClose: {
    fontSize: wp('5%'),
    color: '#8A9298',
    paddingHorizontal: 4,
  },
  locSpinner: { alignSelf: 'flex-start' },

  // ---- Add More Details ----
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: hp('1.6%'),
    marginTop: hp('0.5%'),
    borderTopWidth: 1,
    borderTopColor: '#EDF1F2',
  },
  moreText: {
    fontSize: wp('3.8%'),
    fontWeight: '700',
    color: TEAL,
  },
  moreChevron: {
    fontSize: wp('5%'),
    color: TEAL,
    marginTop: -2,
  },
  inputWrapMultiline: {
    height: hp('11%'),
    alignItems: 'flex-start',
  },
  inputMultiline: {
    height: '100%',
    paddingTop: hp('1.2%'),
  },

  root: {
    flex: 1,
    backgroundColor: '#E8EEF0',
  },
  keyboardAvoid: {
    flex: 1,
    // transparent: the map backdrop shows through above the panel
    backgroundColor: 'transparent',
  },
  content: {
    paddingHorizontal: wp('6%'),
  },

  // Resolved-location header
  locHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp('2%'),
  },
  pin: {
    width: wp('5.5%'),
    height: wp('5.5%'),
    marginTop: hp('1%'),
    marginRight: wp('2.5%'),
  },
  locHeaderText: {
    flex: 1,
  },
  locTitle: {
    fontSize: wp('5%'),
    fontWeight: '800',
    color: '#1A1A1A',
  },
  locSubtitle: {
    fontSize: wp('3.3%'),
    color: '#6B7378',
    marginTop: 2,
  },
  close: {
    fontSize: wp('5%'),
    color: '#8A9298',
    paddingLeft: wp('2%'),
  },

  // Address type selector
  typeRow: {
    flexDirection: 'row',
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp('1%'),
    paddingHorizontal: wp('3.5%'),
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DDE3E5',
    marginRight: wp('2.5%'),
  },
  typeChipActive: {
    borderColor: TEAL,
    backgroundColor: '#E9F6FA',
  },
  typeIcon: {
    width: wp('4%'),
    height: wp('4%'),
    marginRight: wp('1.5%'),
  },
  typeLabel: {
    fontSize: wp('3.6%'),
    fontWeight: '600',
    color: '#5A6469',
  },
  typeLabelActive: {
    color: TEAL,
    fontWeight: '700',
  },
  typeUnderline: {
    height: 1,
    backgroundColor: '#E3E8EA',
    marginTop: hp('1.6%'),
  },

  // Fields
  fieldLabel: {
    fontSize: wp('3.5%'),
    fontWeight: '600',
    color: '#4A5459',
    marginTop: hp('2%'),
    marginBottom: hp('0.9%'),
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DDE3E5',
    borderRadius: 10,
    paddingHorizontal: wp('3.5%'),
    backgroundColor: '#FBFCFD',
  },
  input: {
    flex: 1,
    paddingVertical: hp('1.5%'),
    fontSize: wp('3.9%'),
    color: '#1A1A1A',
  },
  inputDisabled: {
    color: '#AAB2B6',
  },
  inputWrapDisabled: {
    backgroundColor: '#F0F3F4',
    borderColor: '#E3E8EA',
  },
  clear: {
    fontSize: wp('4%'),
    color: '#AAB2B6',
    paddingLeft: wp('2%'),
  },

  // Footer
  footer: {
    paddingHorizontal: wp('6%'),
    paddingVertical: hp('1.2%'),
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F0F3F4',
  },
  saveBtn: {
    backgroundColor: TEAL,
    borderRadius: 14,
    paddingVertical: hp('1.9%'),
    alignItems: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: wp('4.3%'),
    fontWeight: '700',
  },
});
