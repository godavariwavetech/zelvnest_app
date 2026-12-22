import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  ImageBackground,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  StatusBar,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  RefreshControl,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import { getItemsList } from '../../api/catalog';
import { getDeliverySlots, getSubscriptionTerms } from '../../api/slots';
import DeliveryFrequency from './DeliveryFrequency';
import { WishlistHeart, toWishlistEntry } from '../../context/WishlistContext';
import { isItemUnavailable, isVariantAvailable, UNAVAILABLE_LABEL } from '../../utils/availability';
import { useAvailabilityRefresh } from '../../hooks/useAvailabilityRefresh';

const backIcon = require('../../assets/icons/back.png');
const tinImg = require('../../assets/waterStore3.png');

const TEAL = '#0E7C9D';

const TinCard = ({ item, tinSelected, selectedQtyIndex, onSelectQty, onSelectTin, source }) => {
  // Get quantities from API item
  const quantities = Array.isArray(item.quantities) ? item.quantities : [];
  // No tin type can be ordered (switched off / outside its window, or shop closed).
  const unavailable = isItemUnavailable(item);
  
  // Safely handle image
  let image = tinImg;
  if (item.item_image && typeof item.item_image === 'string' && item.item_image.trim()) {
    image = { uri: item.item_image };
  }

  return (
    <View style={styles.tinCard}>
      {/* Left Section: Image (50%) */}
      <View style={styles.tinImageSection}>
        <Image source={image} style={styles.tinImage} resizeMode="contain" />
        <WishlistHeart
          entry={toWishlistEntry(item, source)}
          buttonStyle={styles.tinHeart}
          iconStyle={styles.tinHeartIcon}
        />
      </View>

      {/* Right Section: Info + Button (50%) */}
      <View style={styles.tinRightSection}>
        {/* Tin Title (item_name) */}
        <Text style={styles.tinTitle}>{item.item_name}</Text>

        {/* Item Description */}
        {item.item_description && (
          <Text style={styles.tinDescription}>{item.item_description}</Text>
        )}

        {/* Filter options with prices */}
        {quantities.length > 0 && (
          <View style={styles.filterListSection}>
            {quantities.map((qty, idx) => {
              const active = selectedQtyIndex === idx;
              // A tin type that is unavailable stays visible but cannot be picked.
              const typeAvailable = isVariantAvailable(qty);
              return (
                <TouchableOpacity
                  key={idx}
                  style={[styles.filterCheckboxRow, !typeAvailable && styles.filterRowDisabled]}
                  activeOpacity={0.7}
                  disabled={!typeAvailable}
                  onPress={() => onSelectQty(idx)}
                >
                  <View style={[styles.checkbox, active && styles.checkboxActive]}>
                    {active && <View style={styles.checkboxDot} />}
                  </View>
                  <Text style={[styles.filterName, active && styles.filterNameActive]}>
                    {qty.water_type || 'Water type unavailable'}
                  </Text>
                  {!!qty.measurement_type && (
                    <Text style={[styles.filterMeasure, active && styles.filterMeasureActive]}>
                      {qty.measurement_type}
                    </Text>
                  )}
                  <Text style={[styles.filterPrice, active && styles.filterPriceActive]}>
                    ₹{parseInt(qty.selling_price, 10) || 0}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
        {unavailable && <Text style={styles.unavailableTag}>{UNAVAILABLE_LABEL}</Text>}

        {/* Bottom Section: Select/Selected Button */}
        <TouchableOpacity
          style={[styles.tinBtn, tinSelected ? styles.tinBtnSelected : styles.tinBtnSelect, unavailable && styles.filterRowDisabled]}
          activeOpacity={0.85}
          disabled={unavailable}
          onPress={() => {
            // Check if a filter is selected
            if (selectedQtyIndex === null) {
              Alert.alert('Select Water Type', 'Please select one water tin type first');
              return;
            }
            onSelectTin();
          }}
        >
          <Text style={tinSelected ? styles.tinBtnSelectedText : styles.tinBtnSelectText}>
            {tinSelected ? 'Selected' : 'Select'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// initialTinName: tin to preselect (a tin opened from the Wishlist).
const WaterTins = ({ visible, onClose, store, onAddToCart, customer, initialTinName }) => {
  const insets = useSafeAreaInsets();

  // Every tin the shop sells. getitemslistCtrl groups the flat rows by item_name,
  // so one entry per tin type ("normal tin", "premium tin") and its `quantities`
  // hold that tin's water-type variants.
  const [items, setItems] = useState([]);
  const [selectedTinIndex, setSelectedTinIndex] = useState(null);
  const [selectedQtyIndex, setSelectedQtyIndex] = useState(null);
  const [tinSelected, setTinSelected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deliveryTypeModal, setDeliveryTypeModal] = useState(false);
  const [selectedDeliveryType, setSelectedDeliveryType] = useState('subscribe');
  const [deliveryFrequencyModal, setDeliveryFrequencyModal] = useState(false);
  // Delivery slots loaded from the backend (slot_timings_t), + the chosen one.
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  // Notes/terms under the slots, loaded from GET /getsubscriptionterms.
  const [terms, setTerms] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  // Silent reload every minute (and on returning to the app) so availability
  // that changes while this screen is open is picked up from the backend.
  useAvailabilityRefresh(visible, () => setRefreshKey(key => key + 1));
  const refreshPending = useRef(0);
  const finishRefresh = useCallback(() => {
    if (refreshPending.current > 0) {
      refreshPending.current -= 1;
      if (refreshPending.current === 0) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      setItems([]);
      setSelectedTinIndex(null);
      setSelectedQtyIndex(null);
      setTinSelected(false);
    }
  }, [visible, store?.shop_id]);

  // Load the upcoming delivery slots whenever the screen opens.
  useEffect(() => {
    if (!visible) return undefined;
    let cancelled = false;
    getDeliverySlots(store?.location_id || 1)
      .then(list => {
        if (cancelled) return;
        setSlots(list);
        // Keep the current selection when it remains available after refresh.
        setSelectedSlot(previous => list.some(slot => slot.slot_timings === previous)
          ? previous : (list[0]?.slot_timings || null));
      })
      .catch(e => {
        console.log('[WaterTins] getDeliverySlots error:', e.message);
        if (!cancelled) setSlots([]);
      })
      .finally(() => {
        if (!cancelled) finishRefresh();
      });
    return () => {
      cancelled = true;
    };
  }, [visible, store, refreshKey, finishRefresh]);

  // Load the dynamic notes/terms whenever the screen opens.
  useEffect(() => {
    if (!visible) return undefined;
    let cancelled = false;
    getSubscriptionTerms()
      .then(list => {
        if (cancelled) return;
        if (!list.length) console.log('[WaterTins] getSubscriptionTerms: no data');
        setTerms(list);
      })
      .catch(e => {
        console.log('[WaterTins] getSubscriptionTerms error:', e.message);
        if (!cancelled) setTerms([]);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, refreshKey]);

  // Load water item from API when screen opens
  useEffect(() => {
    if (!visible || !store) {
      setItems([]);
      setSelectedTinIndex(null);
      return;
    }
    
    let cancelled = false;
    // Only the first load shows the spinner; refreshes (pull-down or the
    // periodic availability refresh) update the tin in place.
    if (refreshKey === 0) setLoading(true);

    const tableName = store?.shop_items_tb_nm;
    const shopId = store?.shop_id;

    if (!tableName || shopId == null) {
      console.log('[WaterTins] Missing tableName or shopId:', { tableName, shopId });
      setLoading(false);
      finishRefresh();
      return;
    }

    console.log('[WaterTins] Fetching items for:', { tableName, shopId });

    getItemsList(tableName, shopId)
      .then(list => {
        if (cancelled) return;
        
        if (!Array.isArray(list) || list.length === 0) {
          console.log('[WaterTins] No items returned from API');
          setItems([]);
          setSelectedTinIndex(null);
          setLoading(false);
          return;
        }

        // Keep every tin. This used to take list[0] only, which silently dropped
        // "premium tin" (and any other tin the shop sells) before it ever rendered.
        console.log('[WaterTins] Loaded tins:', list.length, list);
        setItems(list);
        // Auto-select when there is nothing to choose between.
        const initialIndex = list.findIndex(it => it.item_name === initialTinName);
        setSelectedTinIndex(list.length === 1 ? 0 : initialIndex >= 0 ? initialIndex : null);
        setSelectedQtyIndex(null);
        setLoading(false);
      })
      .catch(e => {
        if (!cancelled) {
          console.log('[WaterTins] getItemsList error:', e.message);
          setLoading(false);
        }
      })
      .finally(() => {
        if (!cancelled) finishRefresh();
      });

    return () => {
      cancelled = true;
    };
  }, [visible, store, refreshKey, finishRefresh, initialTinName]);

  const onRefresh = () => {
    if (refreshing) return;
    refreshPending.current = 2;
    setRefreshing(true);
    setRefreshKey(key => key + 1);
  };

  // Derived from the tin the user picked, so the rest of the screen keeps working
  // off `selectedItem` exactly as before.
  const selectedItem = selectedTinIndex != null ? items[selectedTinIndex] || null : null;
  const selectedQuantity = selectedItem?.quantities?.[selectedQtyIndex] || null;
  // The backend validates tin_type against ['Normal','Premium'] and stores item_name
  // as "<tin_type> Tin", so derive it from the group's name rather than its position.
  const selectedTinType = /premium/i.test(selectedItem?.item_name || '') ? 'Premium' : 'Normal';
  // 'Normal Water' / 'Cooling Water', taken only from the row itself. Deliberately
  // left null when the API omits the field: defaulting it to 'Normal Water' is what
  // made every Cooling Water row read, and get stored, as Normal Water.
  const selectedWaterType = selectedQuantity?.water_type || null;
  const price = selectedQuantity ? parseInt(selectedQuantity.selling_price) : 0;
  const mrp = selectedQuantity ? parseInt(selectedQuantity.actual_price) : price;
  const termRows = terms.flatMap((term, termIndex) =>
    term
      .split(/\r?\n/)
      .map((line, lineIndex) => {
        const cleanedLine = line.trim();
        if (!cleanedLine) return null;
        const numberedLine = cleanedLine.match(/^(\d+)[.)]\s*(.+)$/);
        return {
          key: `${termIndex}-${lineIndex}`,
          number: numberedLine?.[1] || null,
          text: numberedLine?.[2] || cleanedLine,
        };
      })
      .filter(Boolean),
  );

  const handleSelectTinIndex = index => {
    setSelectedTinIndex(prev => {
      if (prev !== index) setSelectedQtyIndex(null);
      return index;
    });
    setTinSelected(false);
  };

  // The backend requires water_type ('Normal Water' / 'Cooling Water') and stores it on
  // the order/subscription, so a variant without it must not be sent at all.
  const ensureWaterType = () => {
    if (selectedWaterType) return true;
    Alert.alert(
      'Water type unavailable',
      'This water tin is missing its water type, so it cannot be ordered yet. Please refresh and try again.',
    );
    return false;
  };

  const handleSelectTin = () => {
    setTinSelected(true);
  };

  // Safely handle hero image - can be either an object {uri: ...} or a string URL
  let heroImage = tinImg;
  if (store?.image) {
    if (typeof store.image === 'object' && store.image.uri) {
      heroImage = store.image;
    } else if (typeof store.image === 'string' && store.image.trim()) {
      heroImage = { uri: store.image };
    }
  }

  const name = store?.name || store?.shop_name || 'Water Store';
  const meta = store
    ? `${store.time || '24 mins'} | ${store.distance || '3.0 km'} | ${store.area || 'Locality'}`
    : '24 mins | 3.0 km | Rajahmundry Locality';
  const ratingCount = store?.rating_count || '600+';

  const hasSelection = !!selectedQuantity;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <SafeAreaView style={styles.root}>
        <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* Hero */}
          <ImageBackground
            source={heroImage}
            style={styles.hero}
            imageStyle={styles.heroImageStyle}
            resizeMode="cover"
          >
            <LinearGradient
              colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.85)']}
              style={styles.heroOverlay}
            />

            <View style={[styles.heroContent, { paddingTop: insets.top + 10 }]}>
              <View style={styles.heroTopRow}>
                <TouchableOpacity activeOpacity={0.7} onPress={onClose}>
                  <Image source={backIcon} style={styles.heroBack} resizeMode="contain" />
                </TouchableOpacity>
                <Text style={styles.heroTitle}>
                  {name}
                </Text>
                {/* <TouchableOpacity style={styles.heroKebabBtn} activeOpacity={0.7}>
                  <Text style={styles.heroKebab}>⋮</Text>
                </TouchableOpacity> */}
              </View>

              <Text style={styles.heroMeta}>{meta}</Text>

              <View style={styles.heroRatingRow}>
                <Text style={styles.heroStars}>★★★★★</Text>
                <Text style={styles.heroRatingText}>( {ratingCount} ratings )</Text>
              </View>
            </View>
          </ImageBackground>

          {/* Water Quantity Header */}
          <Text style={styles.sectionTitle}>Water Quantity</Text>

          {/* Loading or Water Tin Card */}
          {loading ? (
            <View style={styles.loaderWrap}>
              <ActivityIndicator size="large" color={TEAL} />
            </View>
          ) : items.length ? (
            <>
              {/* Pick the tin first; its water types appear inside the chosen card. */}
              {items.length > 1 && (
                <View style={styles.tinPicker}>
                  {items.map((tin, idx) => {
                    const active = selectedTinIndex === idx;
                    const prices = (tin.quantities || [])
                      .map(q => parseInt(q.selling_price, 10))
                      .filter(n => !isNaN(n));
                    const from = prices.length ? Math.min(...prices) : null;
                    return (
                      <TouchableOpacity
                        key={tin.item_name || idx}
                        style={[styles.tinPickerChip, active && styles.tinPickerChipActive]}
                        activeOpacity={0.8}
                        onPress={() => handleSelectTinIndex(idx)}
                      >
                        <Text
                          style={[styles.tinPickerName, active && styles.tinPickerNameActive]}
                          numberOfLines={1}
                        >
                          {tin.item_name}
                        </Text>
                        {from != null && (
                          <Text
                            style={[styles.tinPickerPrice, active && styles.tinPickerPriceActive]}
                          >
                            from ₹{from}
                          </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {selectedItem ? (
                <View style={styles.tinRow}>
                  <TinCard
                    item={selectedItem}
                    tinSelected={tinSelected}
                    selectedQtyIndex={selectedQtyIndex}
                    onSelectQty={setSelectedQtyIndex}
                    onSelectTin={handleSelectTin}
                    source={{ table_name: store?.shop_items_tb_nm, shop_id: store?.shop_id }}
                  />
                </View>
              ) : (
                <Text style={styles.emptyText}>Select a tin to see its water types</Text>
              )}
            </>
          ) : (
            <Text style={styles.emptyText}>No water items available</Text>
          )}

          {/* Delivery Slot Section — upcoming slots from the backend (slot_timings_t) */}
          <Text style={styles.sectionTitle}>Delivery Slot</Text>
          <View style={styles.slotsContainer}>
            {slots.length ? (
              slots.map((s, idx) => {
                const label = s.slot_timings;
                const active = selectedSlot === label;
                return (
                  <TouchableOpacity
                    key={`${label}-${idx}`}
                    style={[styles.slot, active && styles.slotActive]}
                    activeOpacity={0.7}
                    onPress={() => setSelectedSlot(label)}
                  >
                    <Text style={styles.slotText}>{label}</Text>
                  </TouchableOpacity>
                );
              })
            ) : (
              <Text style={styles.slotEmpty}>No delivery slots available right now.</Text>
            )}
          </View>
          <Text style={styles.sectionTitle}>Subscriptions</Text>
          <View style={styles.subscriptionInfoCard}>
            <Text style={styles.termsHeading}>Terms and Conditions</Text>
            {/* Fixed-height box: the heading stays put and only the terms scroll. */}
            <ScrollView
              style={styles.termsScroll}
              nestedScrollEnabled
              showsVerticalScrollIndicator
            >
              {termRows.length ? (
                termRows.map(row => (
                  <View key={row.key} style={styles.termRow}>
                    {row.number ? (
                      <Text style={styles.termNumber}>{row.number}.</Text>
                    ) : (
                      <View style={styles.termBullet} />
                    )}
                    <Text style={styles.termText}>{row.text}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.termsEmpty}>
                  Subscription information is not available right now.
                </Text>
              )}
            </ScrollView>
          </View>
        </ScrollView>

        {/* Bottom bar */}
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 }]}>
          <View>
            <Text style={styles.bottomPrice}>₹{price}/Can</Text>
            <Text style={styles.bottomQty}>
              {selectedQuantity?.measurement_type || '(Normal)'}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.addBtn, !tinSelected && styles.addBtnDisabled]}
            activeOpacity={0.9}
            disabled={!tinSelected}
            onPress={() => {
              if (!tinSelected) return;
              setDeliveryTypeModal(true);
            }}
          >
            <Text style={styles.addBtnText}>Continue</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

        {/* Delivery Type Modal */}
        <Modal
          visible={deliveryTypeModal}
          animationType="slide"
          transparent={true}
          statusBarTranslucent
          navigationBarTranslucent
          onRequestClose={() => setDeliveryTypeModal(false)}
        >
          <View style={styles.deliveryModalOverlay}>
            <View
              style={[
                styles.deliveryModalContent,
                { paddingBottom: insets.bottom + 20 },
              ]}
            >
              {/* Close Button */}
              <TouchableOpacity
                style={styles.deliveryModalClose}
                onPress={() => setDeliveryTypeModal(false)}
              >
                <Text style={styles.deliveryModalCloseText}>✕</Text>
              </TouchableOpacity>

              {/* Title */}
              <Text style={styles.deliveryModalTitle}>Choose Delivery Type</Text>

              {/* Subscribe & Save Option */}
              <TouchableOpacity
                style={[
                  styles.deliveryOption,
                  selectedDeliveryType === 'subscribe' && styles.deliveryOptionActive,
                ]}
                activeOpacity={0.75}
                onPress={() => setSelectedDeliveryType('subscribe')}
              >
                <View style={styles.deliveryOptionLeft}>
                  <View style={styles.deliveryOptionIcon}>
                    <Text style={styles.deliveryIconText}>📅</Text>
                  </View>
                  <View style={styles.deliveryOptionText}>
                    <Text style={styles.deliveryOptionTitle}>Subscribe & Save</Text>
                    <Text style={styles.deliveryOptionDesc}>
                      Get regular water delivery as per your schedule.
                    </Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.deliveryRadio,
                    selectedDeliveryType === 'subscribe' && styles.deliveryRadioActive,
                  ]}
                >
                  {selectedDeliveryType === 'subscribe' && (
                    <View style={styles.deliveryRadioInner} />
                  )}
                </View>
              </TouchableOpacity>

              {/* Instant Delivery Option */}
              <TouchableOpacity
                style={[
                  styles.deliveryOption,
                  selectedDeliveryType === 'instant' && styles.deliveryOptionActive,
                ]}
                activeOpacity={0.75}
                onPress={() => setSelectedDeliveryType('instant')}
              >
                <View style={styles.deliveryOptionLeft}>
                  <View style={styles.deliveryOptionIcon}>
                    <Text style={styles.deliveryIconText}>⚡</Text>
                  </View>
                  <View style={styles.deliveryOptionText}>
                    <Text style={styles.deliveryOptionTitle}>Instant Delivery (Normal Tin Only)</Text>
                    <Text style={styles.deliveryOptionDesc}>
                      Get water delivered as soon as possible.
                    </Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.deliveryRadio,
                    selectedDeliveryType === 'instant' && styles.deliveryRadioActive,
                  ]}
                >
                  {selectedDeliveryType === 'instant' && (
                    <View style={styles.deliveryRadioInner} />
                  )}
                </View>
              </TouchableOpacity>

              {/* Continue Button */}
              <TouchableOpacity
                style={styles.deliveryModalBtn}
                activeOpacity={0.85}
                onPress={() => {
                  if (!ensureWaterType()) return;
                  if (selectedDeliveryType === 'subscribe') {
                    // Navigate to delivery frequency screen
                    setDeliveryTypeModal(false);
                    setDeliveryFrequencyModal(true);
                  } else if (selectedDeliveryType === 'instant') {
                    // Instant delivery: add the tin to the daily-needs cart so the
                    // user checks out via DailyNeedsCart (/orderplaced). Carry the
                    // backend identifiers so the order row lands on the correct
                    // water shop/item/category and shows up in OrdersScreen.

                    //
                    // The parent (CategoryShops.handleWaterAddToCart) owns what
                    // happens next: it reuses the shared cart's clear-cart
                    // confirmation, closes this sheet and opens DailyNeedsCart.
                    // This used to close the modal whether or not anything was
                    // added, so a missing selection or an unwired cart looked
                    // exactly like a working tap that did nothing.
                    // Validate selection before adding to cart.
                    if (!selectedItem || selectedQtyIndex === null || !selectedQuantity) {
                      Alert.alert(
                        'Select a water tin',
                        'Please choose a tin and its water type before continuing.',
                      );
                      return;
                    }

                    if (typeof onAddToCart !== 'function') {
                      Alert.alert(
                        'Instant delivery unavailable',
                        'The cart is not available from this screen. Please go back and open the store again.',
                      );
                      return;
                    }

                    // Add the selected water tin to the daily-needs cart.
                    onAddToCart({
                      id: `water-${store?.shop_id}-${selectedItem.item_name}-${selectedQtyIndex}`,
                      name: `${selectedItem.item_name} (${selectedWaterType})`,
                      sub: `${name} • ${selectedQuantity.measurement_type || '10L'}`,
                      price,
                      mrp,
                      image: selectedItem.item_image ? { uri: selectedItem.item_image } : tinImg,
                      category: 'Water',
                      quantity: selectedQuantity.measurement_type || '10L',
                      deliveryType: 'instant',
                      deliverySlot: selectedSlot,
                      item_id: selectedQuantity.id,
                      quantities: [selectedQuantity],
                      item_image: selectedItem.item_image || '',
                      item_description: selectedItem.item_description || '',
                      category_id: selectedItem.category_id,
                      category_name: selectedItem.category_name || 'daily essentials',
                      sub_category_id: selectedItem.sub_category_id,
                      sub_category_name: selectedItem.sub_category_name || 'waterplant',
                      shop_id: store?.shop_id ?? selectedItem.shop_id,
                      shop_name: name,
                      shop_image: store?.shop_image || '',
                      filter_one: selectedItem.filter_one || '',
                      water_type: selectedWaterType,
                      admin_percentage: selectedItem.admin_percentage,
                    });

                    setDeliveryTypeModal(false);
                  }
                }}
              >
                <Text style={styles.deliveryModalBtnText}>Continue</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Delivery Frequency Modal */}
        <DeliveryFrequency
          visible={deliveryFrequencyModal}
          onClose={() => setDeliveryFrequencyModal(false)}
          customer={customer}
          data={{
            storeName: name,
            storeArea: store?.area || 'Locality',
            // Canonical values the backend expects ('Normal'/'Premium' tin,
            // 'Normal Water'/'Cooling Water'); the backend stores item_name as
            // "<tin_type> Tin", so this shows as "Normal Tin"/"Premium Tin".
            tinType: selectedTinType,
            waterType: selectedWaterType,
            deliverySlot: selectedSlot || '10 AM - 11 AM',
            deliveryAddress: store?.address || 'D.No 12-34, Locality',
            price,
            measurement: selectedQuantity?.measurement_type || 'Normal',
            // Backend create needs the item's DB row id (the chosen variant row) +
            // its MRP; threaded through to SubscriptionSummary's /subscription_order_placed.
            itemId: selectedQuantity?.id,
            actualPrice: mrp,
          }}
          onSelectFrequency={() => {
            // A subscription is created in SubscriptionSummary (/subscription_order_placed)
            // and lives in My Subscription — it must NOT be added to the cart.
            // Just reset the local tin selection so the sheet is clean on reopen.
            setTinSelected(false);
            setSelectedQtyIndex(null);
          }}
        />
    </Modal>
  );
};

export default WaterTins;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: hp('14%'),
  },

  // ---- Hero ----
  hero: {
    height: hp('30%'),
    backgroundColor: '#022138',
  },
  heroImageStyle: {
    opacity: 0.55,
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  heroContent: {
    paddingHorizontal: wp('4%'),
    justifyContent: 'flex-start',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: hp('2%'),
    marginBottom: hp('2%'),
  },
  heroBack: {
    width: wp('5%'),
    height: wp('5%'),
    tintColor: '#FFFFFF',
  },
  heroTitle: {
    flex: 1,
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    marginLeft: 14,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  heroKebabBtn: {
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: wp('9%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroKebab: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2E8B4A',
    lineHeight: 18,
  },
  heroMeta: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    marginBottom: hp('1%'),
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  heroRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroStars: {
    fontSize: 16,
    color: '#FFC107',
    letterSpacing: 2,
  },
  heroRatingText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    marginLeft: 10,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },

  // ---- Sections ----
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: hp('2.4%'),
    marginBottom: hp('1.4%'),
    paddingHorizontal: wp('4%'),
  },

  // ---- Tin card ----
  tinRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: wp('4%'),
    marginTop: hp('1%'),
  },
  // Tin type chips, shown only when the shop sells more than one tin.
  tinPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: wp('4%'),
    marginTop: hp('1%'),
  },
  tinPickerChip: {
    minWidth: wp('36%'),
    paddingVertical: hp('1.1%'),
    paddingHorizontal: wp('4%'),
    marginRight: wp('2.5%'),
    marginBottom: hp('1%'),
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#D6E9F0',
    backgroundColor: '#FFFFFF',
  },
  tinPickerChipActive: {
    borderColor: TEAL,
    backgroundColor: '#EAF6FA',
  },
  tinPickerName: {
    fontSize: wp('3.6%'),
    fontWeight: '700',
    color: '#334155',
    textTransform: 'capitalize',
  },
  tinPickerNameActive: {
    color: TEAL,
  },
  tinPickerPrice: {
    marginTop: hp('0.3%'),
    fontSize: wp('3.1%'),
    color: '#64748B',
  },
  tinPickerPriceActive: {
    color: TEAL,
  },
  tinCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 2,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  tinImageSection: {
    width: '40%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: '#FAFAFA',
    position: 'relative',
  },
  tinImage: {
    width: '85%',
    height: 120,
    resizeMode: 'contain',
  },
  tinHeart: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: wp('7%'),
    height: wp('7%'),
    borderRadius: wp('7%') / 2,
    borderWidth: 1,
    borderColor: '#E6E6E6',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tinHeartIcon: {
    width: wp('3.6%'),
    height: wp('3.6%'),
    tintColor: '#9E9E9E',
  },
  tinRightSection: {
    width: '50%',
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  tinTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  tinDescription: {
    fontSize: 11,
    fontWeight: '400',
    color: '#9E9E9E',
    marginBottom: 8,
    lineHeight: 14,
  },
  tinSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#9E9E9E',
    marginBottom: 10,
    textAlign: 'center',
  },
  filterListSection: {
    flex: 1,
  },
  filterRowDisabled: { opacity: 0.45 },
  unavailableTag: { fontSize: 12, fontWeight: '700', color: '#C2410C', marginBottom: 6 },
  filterCheckboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    paddingVertical: 4,
    paddingHorizontal: 0,
  },
  checkbox: {
    width: wp('4%'),
    height: wp('4%'),
    borderRadius: wp('4%') / 2,
    borderWidth: 1.5,
    borderColor: '#D0D0D0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  checkboxActive: {
    borderColor: TEAL,
    backgroundColor: TEAL,
  },
  checkboxDot: {
    width: wp('1.8%'),
    height: wp('1.8%'),
    borderRadius: wp('1.8%') / 2,
    backgroundColor: '#FFFFFF',
  },
  filterName: {
    fontSize: 11,
    fontWeight: '500',
    color: '#7A7A7A',
    flex: 1,
  },
  filterNameActive: {
    color: TEAL,
    fontWeight: '600',
  },
  filterMeasure: {
    fontSize: 11,
    fontWeight: '600',
    color: '#9E9E9E',
    marginRight: 8,
  },
  filterMeasureActive: {
    color: TEAL,
  },
  filterPrice: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  filterPriceActive: {
    color: TEAL,
  },
  filterOptionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 0,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  filterOptionRowActive: {
    // borderBottomColor: TEAL,
  },
  filterLeftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  radio: {
    width: wp('5%'),
    height: wp('5%'),
    borderRadius: wp('5%') / 2,
    borderWidth: 1.5,
    borderColor: '#D0D0D0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  radioActive: {
    // borderColor: TEAL,
  },
  radioDot: {
    width: wp('2.5%'),
    height: wp('2.5%'),
    borderRadius: wp('2.5%') / 2,
    backgroundColor: '#9b9b9bff',
  },
  filterOptionLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#7A7A7A',
  },
  filterOptionLabelActive: {
    // color: TEAL,
    fontWeight: '600',
  },
  filterOptionPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  filterOptionPriceActive: {
    // color: TEAL,
  },
  tinBtn: {
    height: hp('4.6%'),
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },
  tinBtnSelected: {
    backgroundColor: '#E8F6FA',
    borderWidth: 1.5,
    borderColor: TEAL,
  },
  tinBtnSelect: {
    backgroundColor: TEAL,
  },
  tinBtnSelectedText: {
    fontSize: 15,
    fontWeight: '700',
    color: TEAL,
  },
  tinBtnSelectText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // ---- Delivery Slots ----
  slotsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: wp('4%'),
    marginBottom: hp('2%'),
  },
  slot: {
    width: '48%',
    borderWidth: 1.5,
    borderColor: '#D9DDE2',
    borderRadius: 10,
    paddingVertical: 12,
    marginBottom: hp('1.2%'),
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  slotEmpty: {
    width: '100%',
    textAlign: 'center',
    color: '#9A9A9A',
    fontSize: 13,
    paddingVertical: 10,
  },
  slotActive: {
    borderColor: TEAL,
    backgroundColor: '#E8F6FA',
  },
  slotText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1A1A1A',
    textAlign: 'center',
  },

  subscriptionInfoCard: {
    marginHorizontal: wp('4%'),
    marginBottom: hp('2%'),
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('2%'),
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCECF1',
    backgroundColor: '#F7FBFC',
  },
  termsHeading: {
    marginBottom: hp('1.5%'),
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  termsScroll: {
    height: hp('22%'),
  },
  termRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: hp('1.2%'),
  },
  termNumber: {
    width: 26,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '700',
    color: TEAL,
  },
  termBullet: {
    width: 6,
    height: 6,
    marginTop: 7,
    marginRight: 10,
    borderRadius: 3,
    backgroundColor: TEAL,
  },
  termText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
    color: '#53636A',
  },
  termsEmpty: {
    fontSize: 13,
    lineHeight: 19,
    color: '#7A8A90',
  },

  // ---- Loader ----
  loaderWrap: {
    height: hp('20%'),
    justifyContent: 'center',
    alignItems: 'center',
  },

  emptyText: {
    textAlign: 'center',
    color: '#888',
    fontSize: 14,
    marginTop: hp('4%'),
    paddingHorizontal: wp('4%'),
  },

  // ---- Bottom bar ----
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: wp('5%'),
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 10,
  },
  bottomPrice: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  bottomQty: {
    fontSize: 13,
    fontWeight: '600',
    color: '#9E9E9E',
    marginTop: 2,
  },
  bottomQtyKind: {
    color: TEAL,
    fontWeight: '700',
  },
  addBtn: {
    backgroundColor: TEAL,
    borderRadius: 12,
    paddingVertical: hp('1.8%'),
    paddingHorizontal: wp('12%'),
  },
  addBtnDisabled: {
    backgroundColor: '#B6D7E0',
  },
  addBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // ---- Delivery Modal ----
  deliveryModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  deliveryModalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: wp('5%'),
    paddingTop: 24,
    paddingBottom: hp('3%'),
    maxHeight: hp('92%'),
  },
  deliveryModalClose: {
    alignSelf: 'center',
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('10%') / 2,
    backgroundColor: '#F0F0F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  deliveryModalCloseText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#888',
  },
  deliveryModalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1A1A1A',
    marginBottom: 20,
    textAlign: 'center',
  },
  deliveryOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
    backgroundColor: '#FFFFFF',
  },
  deliveryOptionActive: {
    borderColor: TEAL,
    backgroundColor: '#E8F6FA',
  },
  deliveryOptionLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  deliveryOptionIcon: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('12%') / 2,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  deliveryIconText: {
    fontSize: 24,
  },
  deliveryOptionText: {
    flex: 1,
  },
  deliveryOptionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  deliveryOptionDesc: {
    fontSize: 12,
    fontWeight: '400',
    color: '#7A7A7A',
    lineHeight: 16,
  },
  deliveryRadio: {
    width: wp('6%'),
    height: wp('6%'),
    borderRadius: wp('6%') / 2,
    borderWidth: 2,
    borderColor: '#D0D0D0',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
  },
  deliveryRadioActive: {
    borderColor: TEAL,
  },
  deliveryRadioInner: {
    width: wp('3%'),
    height: wp('3%'),
    borderRadius: wp('3%') / 2,
    backgroundColor: TEAL,
  },
  deliveryModalBtn: {
    backgroundColor: TEAL,
    borderRadius: 12,
    paddingVertical: hp('2%'),
    marginTop: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deliveryModalBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
