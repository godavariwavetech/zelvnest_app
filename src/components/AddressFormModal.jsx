import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { saveAddress } from '../api/address';
import { DEFAULT_LOCATION_ID, USER_LAT, USER_LNG } from '../api/config';

const TEAL = '#0E7C9D';
const ADDRESS_TYPES = ['Home', 'Work', 'Other'];

/**
 * Reusable bottom-sheet form to add / update a customer delivery address.
 * Used by the Address screen and the cart's "Add Address" empty state.
 *
 * @param {object}   props
 * @param {boolean}  props.visible
 * @param {function} props.onClose
 * @param {object}   props.customer       Signed-in customer (prefills name/mobile).
 * @param {object}   [props.location]     Resolved serviceable location (location_id + coord fallback).
 * @param {object}   [props.initialCoords] { lat, lng } captured from GPS, if any.
 * @param {function} [props.onSaved]      Called after a successful save.
 */
// Make a new address type unique so saving a NEW address never upserts over an
// existing one (the backend keys on (customer_id, address_type)). 'Home' becomes
// 'Home 2', 'Home 3', … if already taken.
const uniqueType = (base, taken) => {
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base} ${n}`)) n++;
  return `${base} ${n}`;
};

const AddressFormModal = ({
  visible,
  onClose,
  customer,
  location,
  initialCoords,
  initialAddress,
  editAddress,
  existingTypes = [],
  onSaved,
}) => {
  const customerId = customer?.customer_id;
  const isEdit = !!editAddress;

  const [addressType, setAddressType] = useState('Home');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [coords, setCoords] = useState({ lat: '', lng: '' });
  const [saving, setSaving] = useState(false);

  // Reset / prefill each time the sheet opens.
  useEffect(() => {
    if (!visible) return;
    if (editAddress) {
      // Edit mode: prefill from the row being edited; keep its address_type so
      // the save updates that same row in place.
      setAddressType(editAddress.address_type || 'Home');
      setName(editAddress.customer_name || customer?.customer_name || '');
      setMobile(editAddress.customer_mobile_number || customer?.customer_mobile_number || '');
      setFullAddress(editAddress.full_address || '');
      setCoords({
        lat: String(editAddress.customer_latitude || USER_LAT),
        lng: String(editAddress.customer_longitude || USER_LNG),
      });
      return;
    }
    setAddressType('Home');
    setName(customer?.customer_name || '');
    setMobile(customer?.customer_mobile_number || '');
    setFullAddress(initialAddress || '');
    setCoords(
      initialCoords || {
        lat: String(location?.location_latitude || USER_LAT),
        lng: String(location?.location_longitude || USER_LNG),
      },
    );
  }, [visible, initialCoords, initialAddress, editAddress, customer, location]);

  const handleSave = async () => {
    if (!customerId) {
      Alert.alert('Please log in', 'We could not find your account.');
      return;
    }
    if (!name.trim()) return Alert.alert('Missing name', 'Please enter the receiver name.');
    if (!/^\d{10}$/.test(mobile.trim())) {
      return Alert.alert('Invalid mobile', 'Please enter a valid 10-digit mobile number.');
    }
    if (!fullAddress.trim()) return Alert.alert('Missing address', 'Please enter the full address.');

    // Edit keeps the existing type (updates that row); a new address gets a
    // collision-free type so it is inserted instead of replacing another.
    const finalType = isEdit ? editAddress.address_type : uniqueType(addressType, existingTypes);

    const payload = {
      customer_id: customerId,
      customer_name: name.trim(),
      customer_mobile_number: mobile.trim(),
      address_type: finalType,
      full_address: fullAddress.trim(),
      customer_latitude: coords.lat || '0',
      customer_longitude: coords.lng || '0',
      location_id: location?.id || location?.location_id || DEFAULT_LOCATION_ID,
    };

    try {
      setSaving(true);
      await saveAddress(payload);
      onClose && onClose();
      onSaved && onSaved(payload);
    } catch (e) {
      console.log('[AddressForm] saveAddress error:', e.message);
      Alert.alert('Save failed', 'Could not save your address. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{isEdit ? 'Edit Address' : 'Enter Address'}</Text>
            <TouchableOpacity activeOpacity={0.7} onPress={onClose}>
              <Text style={styles.close}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={styles.fieldLabel}>Address type</Text>
            {isEdit ? (
              // Type is locked while editing so the update targets this same row.
              <View style={styles.typeRow}>
                <View style={[styles.typeOption, styles.typeOptionActive]}>
                  <Text style={[styles.typeOptionText, styles.typeOptionTextActive]}>
                    {addressType}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.typeRow}>
                {ADDRESS_TYPES.map(t => {
                  const active = addressType === t;
                  return (
                    <TouchableOpacity
                      key={t}
                      style={[styles.typeOption, active && styles.typeOptionActive]}
                      activeOpacity={0.8}
                      onPress={() => setAddressType(t)}
                    >
                      <Text style={[styles.typeOptionText, active && styles.typeOptionTextActive]}>
                        {t}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <Text style={styles.fieldLabel}>Receiver name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Full name"
              placeholderTextColor="#AAB2B6"
            />

            <Text style={styles.fieldLabel}>Mobile number</Text>
            <TextInput
              style={styles.input}
              value={mobile}
              onChangeText={setMobile}
              placeholder="10-digit mobile number"
              placeholderTextColor="#AAB2B6"
              keyboardType="phone-pad"
              maxLength={10}
            />

            <Text style={styles.fieldLabel}>Full address</Text>
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              value={fullAddress}
              onChangeText={setFullAddress}
              placeholder="House/Flat no, street, area, landmark, city, pincode"
              placeholderTextColor="#AAB2B6"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />

            {!!(coords.lat && coords.lng) && (
              <Text style={styles.coordsNote}>
                📍 Location captured: {Number(coords.lat).toFixed(5)}, {Number(coords.lng).toFixed(5)}
              </Text>
            )}
          </ScrollView>

          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            activeOpacity={0.9}
            disabled={saving}
            onPress={handleSave}
          >
            <Text style={styles.saveBtnText}>
              {saving ? 'Saving…' : isEdit ? 'Update Address' : 'Save Address'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export default AddressFormModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: wp('5%'),
    paddingTop: hp('2%'),
    paddingBottom: hp('3%'),
    maxHeight: hp('85%'),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp('1.5%'),
  },
  title: { fontSize: wp('5%'), fontWeight: '800', color: '#1A1A1A' },
  close: { fontSize: wp('5%'), color: '#8A9298', paddingHorizontal: 4 },

  fieldLabel: {
    fontSize: wp('3.5%'),
    fontWeight: '600',
    color: '#5A6469',
    marginTop: hp('1.4%'),
    marginBottom: hp('0.7%'),
  },
  typeRow: { flexDirection: 'row' },
  typeOption: {
    paddingVertical: hp('0.9%'),
    paddingHorizontal: wp('5%'),
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DDE3E5',
    marginRight: wp('2.5%'),
  },
  typeOptionActive: { borderColor: TEAL, backgroundColor: '#E9F6FA' },
  typeOptionText: { fontSize: wp('3.5%'), fontWeight: '600', color: '#5A6469' },
  typeOptionTextActive: { color: TEAL, fontWeight: '700' },

  input: {
    borderWidth: 1,
    borderColor: '#DDE3E5',
    borderRadius: 10,
    paddingHorizontal: wp('3.5%'),
    paddingVertical: hp('1.3%'),
    fontSize: wp('3.8%'),
    color: '#1A1A1A',
    backgroundColor: '#FBFCFD',
  },
  inputMultiline: { height: hp('12%'), paddingTop: hp('1.3%') },
  coordsNote: { fontSize: wp('3.2%'), color: '#2E8B4A', marginTop: hp('1.2%') },

  saveBtn: {
    backgroundColor: TEAL,
    borderRadius: 14,
    paddingVertical: hp('1.7%'),
    alignItems: 'center',
    marginTop: hp('2%'),
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#FFFFFF', fontSize: wp('4.2%'), fontWeight: '700' },
});
