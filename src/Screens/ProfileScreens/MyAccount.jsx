import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import LinearGradient from '../../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import CalendarModal, { parseDate, formatDate } from '../../components/CalendarModal';
import { getProfile, updateCustomerProfile, deleteAccount } from '../../api/profile';
import { resolveImageUrl } from '../../api/config';

const backIcon = require('../../assets/icons/back.png');
const TEAL = '#0E7C9D';

// Normalise any stored DOB into the "DD/MM/YYYY" the UI shows.
const normaliseDob = raw => {
  const d = parseDate(raw);
  return d ? formatDate(d) : raw || '';
};

/**
 * Outlined text field with a notched floating label. Read-only unless `editing`.
 */
const LabeledInput = ({ label, value, onChangeText, keyboardType, editing }) => (
  <View style={[styles.field, editing && styles.fieldActive]}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput
      style={[styles.fieldInput, !editing && styles.fieldInputReadonly]}
      value={value}
      onChangeText={onChangeText}
      keyboardType={keyboardType}
      editable={editing}
      placeholderTextColor="#9AA0A6"
    />
  </View>
);

/**
 * Tappable field that opens a picker (calendar). Disabled unless `editing`.
 */
const LabeledPicker = ({ label, value, placeholder, onPress, editing }) => (
  <TouchableOpacity
    style={[styles.field, editing && styles.fieldActive]}
    activeOpacity={editing ? 0.7 : 1}
    onPress={editing ? onPress : undefined}
  >
    <Text style={styles.fieldLabel}>{label}</Text>
    <View style={styles.pickerRow}>
      <Text
        style={[
          styles.fieldInput,
          !editing && styles.fieldInputReadonly,
          !value && styles.placeholder,
        ]}
      >
        {value || placeholder}
      </Text>
      <Text style={[styles.pickerChevron, !editing && styles.pickerChevronMuted]}>⌄</Text>
    </View>
  </TouchableOpacity>
);

/**
 * My Account screen — view/edit the signed-in customer's profile.
 * Fields are read-only until the header pencil enables edit mode; the Update
 * Profile button (shown only in edit mode) saves via /update_customer_profile.
 *
 * @param {object}   props
 * @param {object}   props.customer          Logged-in customer ({ customer_id, ... }).
 * @param {function} [props.onBack]           Called when the header back arrow is tapped.
 * @param {function} [props.onLogout]         Called on logout or after the account is deleted.
 * @param {function} [props.onCustomerUpdate] Called with the updated customer fields
 *   after a successful save, so the parent can refresh the Profile header.
 */
const MyAccount = ({ customer, onBack, onLogout, onCustomerUpdate }) => {
  const insets = useSafeAreaInsets();
  const customerId = customer?.customer_id;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [profileImage, setProfileImage] = useState('');
  // Fields the screen doesn't expose but must round-trip on save, so the update
  // preserves them instead of blanking them (and never sends `undefined`).
  const [meta, setMeta] = useState({ gender: '', anniversary: '' });
  const [header, setHeader] = useState({
    name: customer?.customer_name || '',
    phone: customer?.customer_mobile_number || '',
  });
  const [form, setForm] = useState({
    name: '',
    mobile: '',
    email: '',
    dob: '',
  });
  // Snapshot of the loaded values, so "Save Changes" stays muted until the user
  // actually edits a field.
  const [pristine, setPristine] = useState({
    name: '',
    mobile: '',
    email: '',
    dob: '',
  });

  const set = key => text => setForm(prev => ({ ...prev, [key]: text }));

  // True once any field differs from what was loaded (or last saved).
  const dirty =
    form.name !== pristine.name ||
    form.mobile !== pristine.mobile ||
    form.email !== pristine.email ||
    form.dob !== pristine.dob;

  // Load the current profile on mount.
  useEffect(() => {
    let cancelled = false;
    if (!customerId) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    if (refreshKey === 0) setLoading(true);
    getProfile(customerId)
      .then(row => {
        if (cancelled || !row) return;
        const loaded = {
          name: row.customer_name || '',
          mobile: row.customer_mobile_number || '',
          email: row.customer_email || '',
          dob: normaliseDob(row.customer_dob),
        };
        setForm(loaded);
        setPristine(loaded);
        setProfileImage(row.profile_image || '');
        setMeta({
          gender: row.gender || '',
          anniversary: row.anniversary || '',
        });
        setHeader({
          name: row.customer_name || '',
          phone: row.customer_mobile_number || '',
        });
      })
      .catch(e => console.log('[MY_ACCOUNT] getProfile error:', e.message))
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [customerId, refreshKey]);

  const onRefresh = () => {
    if (refreshing || editing || dirty) return;
    setRefreshing(true);
    setRefreshKey(key => key + 1);
  };

  const handleUpdate = async () => {
    if (!customerId) {
      Alert.alert('Not signed in', 'Please sign in again to update your profile.');
      return;
    }

    const name = form.name.trim();
    const mobile = form.mobile.trim();
    const email = form.email.trim();
    const dob = form.dob.trim();

    if (name && !/^\p{L}[\p{L}\p{M} ]*$/u.test(name)) {
      Alert.alert('Invalid name', 'Name should contain only letters and spaces.');
      return;
    }
    if (mobile && !/^\d{10}$/.test(mobile)) {
      Alert.alert('Invalid mobile number', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    if (email && !/^[A-Z0-9_%+-]+(?:\.[A-Z0-9_%+-]+)*@gmail\.com$/i.test(email)) {
      Alert.alert('Invalid email', 'Please enter a valid Gmail address ending with @gmail.com.');
      return;
    }
    try {
      setSaving(true);
      const res = await updateCustomerProfile({
        customerId,
        name,
        mobile,
        email,
        dob,
        gender: meta.gender,
        anniversary: meta.anniversary,
        previousImage: profileImage,
      });
      if (res && res.status === 200) {
        setHeader({ name: form.name, phone: form.mobile });
        // New baseline, so re-entering edit mode requires a fresh change.
        setPristine({
          name: form.name,
          mobile: form.mobile,
          email: form.email,
          dob: form.dob,
        });
        // Push the saved values up so the Profile menu header updates without
        // needing an app refresh.
        onCustomerUpdate?.({
          customer_name: form.name,
          customer_mobile_number: form.mobile,
          customer_email: form.email,
          customer_dob: form.dob,
        });
        setEditing(false);
        Alert.alert('Profile updated', 'Your details have been saved.');
      } else {
        Alert.alert('Update failed', 'Something went wrong. Please try again.');
      }
    } catch (e) {
      console.log('[MY_ACCOUNT] update error:', e.message);
      Alert.alert('Network error', 'Could not reach the server. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // Fields stay muted until the button is tapped (enters edit mode); tapping it
  // again while editing saves the changes.
  const onPrimaryPress = () => {
    if (editing) {
      // Muted until a field actually changes — nothing to save otherwise.
      if (dirty) handleUpdate();
    } else {
      setEditing(true);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete account',
      'This permanently deletes your account and data. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: handleDelete },
      ],
    );
  };

  // Logout is client-side only: the backend is stateless (no server session /
  // token to invalidate), so the parent just clears the saved session and sends
  // the user back to the login flow.
  const confirmLogout = () => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => onLogout?.() },
    ]);
  };

  const handleDelete = async () => {
    if (!customerId) return;
    try {
      setDeleting(true);
      const res = await deleteAccount(customerId);
      if (res && res.status === 200) {
        Alert.alert('Account deleted', 'Your account has been removed.');
        onLogout?.();
      } else {
        Alert.alert('Delete failed', 'Something went wrong. Please try again.');
      }
    } catch (e) {
      console.log('[MY_ACCOUNT] delete error:', e.message);
      Alert.alert('Network error', 'Could not reach the server. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  const avatarUri = profileImage ? resolveImageUrl(profileImage) : null;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={['#bdeefa', '#26afd1']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.topGradient, { paddingTop: insets.top + 8 }]}
      >
        <View style={styles.header}>
          <TouchableOpacity activeOpacity={0.7} onPress={onBack}>
            <Image source={backIcon} style={styles.backArrow} resizeMode="contain" />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            My Account
          </Text>
        </View>
      </LinearGradient>

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={TEAL} />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.scroll}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
        >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={!editing && !dirty ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}
        >
          <View style={styles.card}>
            {/* Avatar + name + phone */}
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
            ) : (
              <LinearGradient colors={['#3BA7CC', '#1E6F96']} style={styles.avatar}>
                <View style={styles.avatarHead} />
                <View style={styles.avatarBody} />
              </LinearGradient>
            )}
            <Text style={styles.name}>{header.name || 'Your Name'}</Text>
            <Text style={styles.phone}>{header.phone}</Text>

            {/* Editable fields */}
            <LabeledInput label="Name" value={form.name} onChangeText={set('name')} editing={editing} />
            <LabeledInput
              label="Mobile Number"
              value={form.mobile}
              onChangeText={set('mobile')}
              keyboardType="number-pad"
              editing={editing}
            />
            <LabeledInput
              label="Email"
              value={form.email}
              onChangeText={set('email')}
              keyboardType="email-address"
              editing={editing}
            />
            <LabeledPicker
              label="Date of Birth"
              value={form.dob}
              placeholder="Select date"
              onPress={() => setCalendarOpen(true)}
              editing={editing}
            />
          </View>

          {/* Update / Save button below the fields */}
          <TouchableOpacity
            style={[styles.updateBtn, (saving || (editing && !dirty)) && styles.updateBtnDisabled]}
            activeOpacity={0.85}
            onPress={onPrimaryPress}
            disabled={saving || (editing && !dirty)}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.updateText}>
                {editing ? 'Save Changes' : 'Update Profile'}
              </Text>
            )}
          </TouchableOpacity>

          {/* Log out */}
          <TouchableOpacity
            style={styles.logoutBtn}
            activeOpacity={0.85}
            onPress={confirmLogout}
            disabled={saving || deleting}
          >
            <Text style={styles.logoutText}>Log Out</Text>
          </TouchableOpacity>

          {/* Delete account */}
          <TouchableOpacity
            style={styles.deleteBtn}
            activeOpacity={0.7}
            onPress={confirmDelete}
            disabled={deleting}
          >
            {deleting ? (
              <ActivityIndicator color="#D64545" />
            ) : (
              <Text style={styles.deleteText}>Delete Account</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* Date of birth calendar */}
      <CalendarModal
        visible={calendarOpen}
        value={form.dob}
        onSelect={value => setForm(prev => ({ ...prev, dob: value }))}
        onClose={() => setCalendarOpen(false)}
      />
    </View>
  );
};

export default MyAccount;

const AVATAR = wp('18%');

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F4FBFD',
  },
  topGradient: {
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: wp('4%'),
    paddingBottom: hp('3%'),
    paddingTop: hp('2%'),
  },
  backArrow: {
    height: wp('5%'),
    width: wp('8%'),
    tintColor: TEAL,
  },
  headerTitle: {
    flex: 1,
    fontSize: wp('5%'),
    fontWeight: '700',
    color: TEAL,
    marginLeft: 14,
  },
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: wp('4%'),
    paddingTop: hp('2%'),
    paddingBottom: hp('6%'),
  },

  // White profile card
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: wp('4%'),
    paddingTop: hp('2%'),
    paddingBottom: hp('2.5%'),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E6EEF1',
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  avatarImg: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
  },
  avatarHead: {
    width: AVATAR * 0.3,
    height: AVATAR * 0.3,
    borderRadius: AVATAR * 0.15,
    backgroundColor: '#FFFFFF',
    marginBottom: AVATAR * 0.06,
  },
  avatarBody: {
    width: AVATAR * 0.6,
    height: AVATAR * 0.34,
    borderTopLeftRadius: AVATAR * 0.3,
    borderTopRightRadius: AVATAR * 0.3,
    backgroundColor: '#FFFFFF',
  },
  name: {
    marginTop: hp('1%'),
    fontSize: wp('4.6%'),
    fontWeight: '700',
    color: '#15323B',
  },
  phone: {
    marginTop: 2,
    marginBottom: hp('1.5%'),
    fontSize: wp('3.2%'),
    color: '#8A9AA0',
  },

  // Notched outlined field
  field: {
    alignSelf: 'stretch',
    borderWidth: 1,
    borderColor: '#D5DEE2',
    borderRadius: 10,
    marginTop: hp('2%'),
    paddingHorizontal: wp('3%'),
    paddingBottom: hp('0.4%'),
  },
  fieldActive: {
    borderColor: TEAL,
  },
  fieldLabel: {
    position: 'absolute',
    top: -hp('1%'),
    left: wp('3%'),
    paddingHorizontal: 4,
    backgroundColor: '#FFFFFF',
    fontSize: wp('3%'),
    color: '#6B7A80',
  },
  fieldInput: {
    flex: 1,
    fontSize: wp('4%'),
    color: '#1C2A2F',
    paddingVertical: hp('0.8%'),
    paddingTop: hp('1.2%'),
  },
  fieldInputReadonly: {
    color: '#55656B',
  },
  placeholder: {
    color: '#9AA0A6',
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pickerChevron: {
    fontSize: wp('5%'),
    color: TEAL,
    marginLeft: wp('2%'),
    marginTop: -hp('0.4%'),
  },
  pickerChevronMuted: {
    color: '#B8C2C7',
  },

  // Delete account
  deleteBtn: {
    alignSelf: 'center',
    marginTop: hp('1.5%'),
    paddingVertical: hp('1%'),
    paddingHorizontal: wp('6%'),
  },
  deleteText: {
    color: '#D64545',
    fontSize: wp('3.8%'),
    fontWeight: '600',
  },

  // Update / Save button
  updateBtn: {
    marginTop: hp('2.5%'),
    backgroundColor: TEAL,
    borderRadius: 10,
    paddingVertical: hp('1.8%'),
    alignItems: 'center',
  },
  updateBtnDisabled: {
    opacity: 0.45,
  },

  // Log out (outlined secondary button)
  logoutBtn: {
    marginTop: hp('1.5%'),
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: TEAL,
    paddingVertical: hp('1.6%'),
    alignItems: 'center',
  },
  logoutText: {
    color: TEAL,
    fontSize: wp('4.2%'),
    fontWeight: '700',
  },
  updateText: {
    color: '#FFFFFF',
    fontSize: wp('4.2%'),
    fontWeight: '700',
  },
});
