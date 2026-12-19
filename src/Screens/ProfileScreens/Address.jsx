import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import LinearGradient from '../../components/LinearGradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const backIcon = require('../../assets/icons/back.png');
import ScreenHeader from '../../components/ScreenHeader';
import AddressFormModal from '../../components/AddressFormModal';
import MapAddressPicker from '../../components/MapAddressPicker';
import { getAddresses, deleteAddress } from '../../api/address';

const TEAL = '#0E7C9D';

const Address = ({ onBack, customer, location, address: selectedAddress, onSelectAddress }) => {
  const insets = useSafeAreaInsets();
  const customerId = customer?.customer_id;

  const [addresses, setAddresses] = useState(null); // null = loading
  const [pickerOpen, setPickerOpen] = useState(false); // choice modal
  const [mapOpen, setMapOpen] = useState(false); // map address picker
  const [formOpen, setFormOpen] = useState(false); // manual-entry form
  const [formCoords, setFormCoords] = useState(null); // coords to prefill the form, if any
  const [formAddress, setFormAddress] = useState(''); // full address to prefill the form, if any
  const [editAddress, setEditAddress] = useState(null); // address being edited, if any
  const [refreshing, setRefreshing] = useState(false);

  // Returns the server rows so callers can act on them (null when the request
  // failed, which must not be mistaken for "the customer has no addresses").
  const loadAddresses = useCallback(async () => {
    if (!customerId) {
      setAddresses([]);
      setRefreshing(false);
      return [];
    }
    try {
      setAddresses(current => current == null ? null : current);
      const rows = await getAddresses(customerId);
      setAddresses(rows);
      return rows;
    } catch (e) {
      console.log('[Address] getAddresses error:', e.message);
      setAddresses(current => current || []);
      return null;
    } finally {
      setRefreshing(false);
    }
  }, [customerId]);

  const onRefresh = useCallback(() => {
    if (refreshing) return;
    setRefreshing(true);
    loadAddresses();
  }, [loadAddresses, refreshing]);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  // Keep App's active delivery address in step with the rows the server just
  // returned: adopt an edited copy, and drop one whose row is gone. The upsert
  // behind /post_customer_delivery_address is keyed on
  // (customer_id, address_type) and keeps the row id, so an edit is the same id
  // carrying new values — which is why this matches on id and compares fields.
  //
  // It runs on mount, on pull-to-refresh and after every save/delete, so the
  // Home header is already correct by the time the customer navigates back.
  useEffect(() => {
    if (!Array.isArray(addresses)) return; // still loading, or the fetch failed
    const activeId = selectedAddress?.id;
    if (activeId == null) return; // nothing selected — never auto-pick one here
    const server = addresses.find(a => Number(a.id) === Number(activeId));
    if (!server) {
      onSelectAddress && onSelectAddress(null);
      return;
    }
    // Only hand App a new object when a field it actually renders changed;
    // otherwise every refetch would replace the object and loop forever.
    const changed = [
      'full_address',
      'address_type',
      'customer_name',
      'customer_mobile_number',
      'customer_latitude',
      'customer_longitude',
    ].some(k => String(server[k] ?? '') !== String(selectedAddress[k] ?? ''));
    if (changed) onSelectAddress && onSelectAddress(server);
  }, [addresses, selectedAddress, onSelectAddress]);

  // After a save, the row the customer just entered becomes the active delivery
  // address — both for a brand-new address and for an edit of an existing one.
  // The upsert is keyed on address_type, so that type identifies the saved row.
  const handleSaved = useCallback(
    async payload => {
      const rows = await loadAddresses();
      if (!Array.isArray(rows)) return;
      const saved = rows.find(a => a.address_type === payload?.address_type);
      if (saved) onSelectAddress && onSelectAddress(saved);
    },
    [loadAddresses, onSelectAddress],
  );

  const openForm = ({ coords = null, address = '' } = {}) => {
    setEditAddress(null);
    setFormCoords(coords);
    setFormAddress(address);
    setFormOpen(true);
  };

  const handleEdit = addr => {
    setEditAddress(addr);
    setFormCoords(null);
    setFormAddress('');
    setFormOpen(true);
  };

  // "Use this address": make it the active delivery address everywhere (Home
  // header + cart) by handing it up to App's selected-address state.
  const handleUse = addr => {
    onSelectAddress && onSelectAddress(addr);
  };

  const handleEnterManually = () => {
    setPickerOpen(false);
    openForm();
  };

  // "Select on maps": open the full-screen map picker so the user can drop a
  // pin on their location.
  const handleSelectOnMap = () => {
    setPickerOpen(false);
    setMapOpen(true);
  };

  // The map picker returns the chosen point + its reverse-geocoded address.
  // Hand them to the address form (prefilled) so the user confirms name / type.
  const handleMapConfirm = ({ lat, lng, address }) => {
    setMapOpen(false);
    openForm({ coords: { lat, lng }, address });
  };

  const handleDelete = addr => {
    Alert.alert('Delete address', `Remove this ${addr.address_type} address?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteAddress(addr.id, customerId);
            // The deleted row may be the one App is using as the active
            // delivery address. App owns that state (and persists it to the
            // session), so without clearing it the Home header keeps showing a
            // deleted address and restores it on the next app start. Cleared to
            // null rather than auto-picking another address: the customer
            // chooses which one is active.
            if (
              selectedAddress?.id != null &&
              Number(selectedAddress.id) === Number(addr.id)
            ) {
              onSelectAddress && onSelectAddress(null);
            }
            loadAddresses();
          } catch (e) {
            console.log('[Address] deleteAddress error:', e.message);
          }
        },
      },
    ]);
  };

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
            Address
          </Text>
        </View>
      </LinearGradient>

      {addresses == null ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={TEAL} />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {addresses.length === 0 ? (
            <View style={styles.center}>
              <Text style={styles.emptyText}>No saved addresses yet.</Text>
              <Text style={styles.emptySub}>Tap the + button to add one.</Text>
            </View>
          ) : addresses.map(addr => {
            const isSelected = selectedAddress?.id === addr.id;
            return (
              <View key={addr.id} style={[styles.card, isSelected && styles.cardSelected]}>
                <View style={styles.cardTop}>
                  <View style={styles.cardTopLeft}>
                    <View style={styles.typeChip}>
                      <Text style={styles.typeChipText}>{addr.address_type || 'Address'}</Text>
                    </View>
                    {isSelected && (
                      <View style={styles.selectedBadge}>
                        <Text style={styles.selectedBadgeText}>✓ Selected</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => handleEdit(addr)}
                      style={styles.editBtn}
                    >
                      <Text style={styles.editBtnText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity activeOpacity={0.7} onPress={() => handleDelete(addr)}>
                      <Text style={styles.deleteBtn}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <Text style={styles.cardName}>{addr.customer_name}</Text>
                <Text style={styles.cardAddress}>{addr.full_address}</Text>
                {!!addr.customer_mobile_number && (
                  <Text style={styles.cardPhone}>📞 {addr.customer_mobile_number}</Text>
                )}

                <TouchableOpacity
                  style={[styles.useBtn, isSelected && styles.useBtnSelected]}
                  activeOpacity={0.85}
                  disabled={isSelected}
                  onPress={() => handleUse(addr)}
                >
                  <Text style={[styles.useBtnText, isSelected && styles.useBtnTextSelected]}>
                    {isSelected ? 'Currently selected' : 'Use this address'}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
      )}

      {/* Floating add button — fixed to the bottom-right corner. */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.85}
        onPress={() => setPickerOpen(true)}
      >
        <Text style={styles.fabPlus}>＋</Text>
      </TouchableOpacity>

      {/* Choice modal: current location vs manual entry. */}
      <Modal
        visible={pickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerOpen(false)}
      >
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          // Lets VoiceOver reach the options instead of reading the sheet as one button.
          accessible={false}
          onPress={() => setPickerOpen(false)}
        >
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Add a new address</Text>

            <TouchableOpacity
              style={styles.sheetOption}
              activeOpacity={0.8}
              onPress={handleSelectOnMap}
            >
              <Text style={styles.sheetOptionIcon}>🗺️</Text>
              <View style={styles.sheetOptionInfo}>
                <Text style={styles.sheetOptionTitle}>Select on maps</Text>
                <Text style={styles.sheetOptionSub}>Pick your location on the map</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sheetOption}
              activeOpacity={0.8}
              onPress={handleEnterManually}
            >
              <Text style={styles.sheetOptionIcon}>✏️</Text>
              <View style={styles.sheetOptionInfo}>
                <Text style={styles.sheetOptionTitle}>Enter location manually</Text>
                <Text style={styles.sheetOptionSub}>Type your full address</Text>
              </View>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Map address picker. */}
      <MapAddressPicker
        visible={mapOpen}
        onClose={() => setMapOpen(false)}
        onConfirm={handleMapConfirm}
      />

      {/* Shared add / edit form. */}
      <AddressFormModal
        visible={formOpen}
        onClose={() => setFormOpen(false)}
        customer={customer}
        location={location}
        initialCoords={formCoords}
        initialAddress={formAddress}
        editAddress={editAddress}
        existingTypes={Array.isArray(addresses) ? addresses.map(a => a.address_type) : []}
        onSaved={handleSaved}
      />
    </View>
  );
};

export default Address;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4FBFD' },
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: wp('4%'), color: '#6B7378', fontWeight: '600' },
  emptySub: { fontSize: wp('3.4%'), color: '#9AA0A6', marginTop: 6 },

  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: wp('4%'),
    paddingTop: hp('2%'),
    paddingBottom: hp('14%'),
  },

  // ---- Address cards ----
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: wp('4%'),
    marginBottom: hp('1.5%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  cardSelected: {
    borderWidth: 1.5,
    borderColor: '#1FA363',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: hp('1%'),
  },
  typeChip: {
    backgroundColor: '#E8F4F8',
    borderRadius: 8,
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.4%'),
  },
  typeChipText: { fontSize: wp('3.2%'), fontWeight: '700', color: TEAL },
  cardTopLeft: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  selectedBadge: {
    backgroundColor: '#1FA363',
    borderRadius: 8,
    paddingHorizontal: wp('2.2%'),
    paddingVertical: hp('0.3%'),
    marginLeft: wp('2%'),
  },
  selectedBadgeText: { fontSize: wp('2.9%'), fontWeight: '700', color: '#FFFFFF' },
  useBtn: {
    marginTop: hp('1.4%'),
    borderWidth: 1.5,
    borderColor: TEAL,
    borderRadius: 10,
    paddingVertical: hp('1.2%'),
    alignItems: 'center',
  },
  useBtnSelected: { backgroundColor: '#E8F4F8', borderColor: '#BFE1EC' },
  useBtnText: { fontSize: wp('3.7%'), fontWeight: '700', color: TEAL },
  useBtnTextSelected: { color: '#5A8B99' },
  cardActions: { flexDirection: 'row', alignItems: 'center' },
  editBtn: {
    borderWidth: 1,
    borderColor: TEAL,
    borderRadius: 6,
    paddingHorizontal: wp('2%'),
    paddingVertical: hp('0.2%'),
    marginRight: wp('2%'),
  },
  editBtnText: { fontSize: wp('3.4%'), fontWeight: '700', color: TEAL },
  deleteBtn: {
    fontSize: wp('3.4%'), 
    fontWeight: '700', 
    color: '#E0583B', 
    borderWidth: 1, 
    borderColor: '#E0583B', 
    borderRadius: 6, 
    paddingHorizontal: wp('2%'), 
    paddingVertical: hp('0.2%') 
  },
  cardName: { fontSize: wp('3.9%'), fontWeight: '700', color: '#1A1A1A' },
  cardAddress: { fontSize: wp('3.5%'), color: '#49535A', marginTop: 4, lineHeight: wp('5.2%') },
  cardPhone: { fontSize: wp('3.4%'), color: '#6B7378', marginTop: 6 },

  // ---- Floating add button ----
  fab: {
    position: 'absolute',
    right: wp('5%'),
    bottom: hp('3.5%'),
    width: wp('15%'),
    height: wp('15%'),
    borderRadius: wp('7.5%'),
    backgroundColor: TEAL,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 8,
  },
  fabPlus: { color: '#FFFFFF', fontSize: wp('8%'), fontWeight: '400', marginTop: -2 },

  // ---- Choice modal ----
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
    paddingTop: hp('1.2%'),
    paddingBottom: hp('4%'),
  },
  sheetHandle: {
    alignSelf: 'center',
    width: wp('12%'),
    height: 5,
    borderRadius: 3,
    backgroundColor: '#E2E6E8',
    marginBottom: hp('1.6%'),
  },
  sheetTitle: {
    fontSize: wp('4.4%'),
    fontWeight: '800',
    color: '#1A1A1A',
    marginBottom: hp('1.6%'),
  },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp('1.6%'),
    paddingHorizontal: wp('3%'),
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EDEFF0',
    marginBottom: hp('1.2%'),
  },
  sheetOptionIcon: { fontSize: wp('6%'), marginRight: wp('3.5%') },
  sheetOptionInfo: { flex: 1 },
  sheetOptionTitle: { fontSize: wp('4%'), fontWeight: '700', color: '#1A1A1A' },
  sheetOptionSub: { fontSize: wp('3.2%'), color: '#9AA0A6', marginTop: 2 },
});
