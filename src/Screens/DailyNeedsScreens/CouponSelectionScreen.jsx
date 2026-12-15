import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  StatusBar,
  Modal,
  Image
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { getCoupons } from '../../api/coupons';


const backIcon = require('../../assets/icons/back.png');
const couponIcon = require('../../assets/coupon.png')

const TEAL = '#0E7C9D';
const GREEN = '#2E8B4A';

const CouponSelectionScreen = ({
  visible,
  onClose,
  onSelectCoupon,
  locationId,
  shopId,
  categoryId,
  subtotal,
  entries = [], // Array of cart entries to get all shop IDs
  shopSubtotals = {}, // shopId -> subtotal, computed by the cart (authoritative)
  // When set, show only this shop's coupons — the cart's per-shop coupon row
  // opens the sheet already scoped to the shop it sits under. null/undefined
  // keeps the previous behaviour (every shop in the cart).
  filterShopId = null,
}) => {
  const insets = useSafeAreaInsets();
  const [couponsByShop, setCouponsByShop] = useState({}); // shopId -> { shop_name, coupons }
  const [loading, setLoading] = useState(false);
  const [selectedCoupon, setSelectedCoupon] = useState(null);

  console.log('[COUPON SCREEN] Rendering with visible:', visible, 'subtotal:', subtotal, 'entries:', entries.length);

  // Extract unique shop IDs from cart entries. With `filterShopId` set, narrow
  // to that one shop so the sheet matches the row that opened it.
  const getUniqueShopIds = () => {
    const shopIds = new Set();
    entries.forEach(entry => {
      const sid = entry.item?.shop_id;
      if (sid) shopIds.add(Number(sid));
    });
    const all = Array.from(shopIds);
    if (filterShopId == null) return all;
    return all.filter(sid => sid === Number(filterShopId));
  };

  // Fetch coupons when screen is opened
  useEffect(() => {
    console.log('[COUPON SCREEN] useEffect - Visibility changed:', visible);
    if (visible) {
      loadCoupons();
    }
    // filterShopId matters: reopening the sheet for a different shop must refetch,
    // otherwise it would still be showing the previous shop's coupons.
  }, [visible, entries, filterShopId]);

  const loadCoupons = async () => {
    if (loading) return;
    try {
      setLoading(true);
      console.log('[COUPON SCREEN] Fetching coupons from API...');
      
      const shopIds = getUniqueShopIds();
      console.log('[COUPON SCREEN] Shop IDs in cart:', shopIds);

      const couponMap = {};

      // Fetch coupons for each shop
      for (const sid of shopIds) {
        try {
          const coupons = await getCoupons(locationId, categoryId, sid);
          console.log(`[COUPON SCREEN] Fetched ${coupons.length} coupons for shop ${sid}:`, coupons);
          
          couponMap[sid] = {
            shop_id: sid,
            shop_name: entries.find(e => Number(e.item?.shop_id) === sid)?.item?.shop_name || `Shop ${sid}`,
            shop_image: entries.find(e => Number(e.item?.shop_id) === sid)?.item?.shop_image || '',
            coupons: coupons || [],
          };
        } catch (err) {
          console.log(`[COUPON SCREEN] Error fetching coupons for shop ${sid}:`, err.message);
          couponMap[sid] = {
            shop_id: sid,
            shop_name: entries.find(e => Number(e.item?.shop_id) === sid)?.item?.shop_name || `Shop ${sid}`,
            shop_image: entries.find(e => Number(e.item?.shop_id) === sid)?.item?.shop_image || '',
            coupons: [],
          };
        }
      }

      setCouponsByShop(couponMap);
      setLoading(false);
    } catch (err) {
      console.error('[COUPON SCREEN] Error:', err);
      setLoading(false);
    }
  };

  // Subtotal for one shop. The cart owns the real pricing rules (selected
  // variant, not just quantities[0]), so it passes its own per-shop totals in
  // `shopSubtotals`; without them the two screens could disagree and a coupon
  // would look eligible here and be rejected on the cart. The local reduce is
  // only a fallback for callers that do not supply the map.
  const getSubtotalForShop = (sid) => {
    const fromCart = shopSubtotals?.[String(sid)];
    if (fromCart != null) return Number(fromCart) || 0;
    return entries
      .filter(e => Number(e.item?.shop_id) === Number(sid))
      .reduce((sum, e) => {
        const variant = e.item?.quantities?.[0];
        const price = variant?.selling_price || e.item?.price || 0;
        return sum + Number(price) * e.qty;
      }, 0);
  };

  // Eligible subtotal RANGE for a coupon, per coupon_code_t:
  //   coupon_upto_price      = minimum eligible shop subtotal
  //   coupon_max_price_limit = maximum eligible shop subtotal (0 = no ceiling)
  // Both bounds are inclusive. Checked against the subtotal of the shop the
  // coupon is being applied to — never the whole cart.
  const couponRange = coupon => ({
    min: Number(coupon?.coupon_upto_price) || 0,
    max: Number(coupon?.coupon_max_price_limit) || 0,
  });

  // A shop-specific coupon only applies to its own shop; shop_id 0 is the
  // global convention and applies to whichever shop it is used on.
  const couponMatchesShop = (coupon, shopId) => {
    const couponShop = Number(coupon?.shop_id) || 0;
    return couponShop === 0 || couponShop === Number(shopId);
  };

  // Check if coupon conditions are met for a shop
  const isCouponActive = (coupon, shopId) => {
    if (!couponMatchesShop(coupon, shopId)) return false;
    const shopSubtotal = getSubtotalForShop(shopId);
    const { min, max } = couponRange(coupon);
    if (shopSubtotal <= 0) return false;
    if (min > 0 && shopSubtotal < min) return false;
    if (max > 0 && shopSubtotal > max) return false;
    return true;
  };

  // Get remaining amount needed to reach coupon minimum
  const getRemainingAmount = (coupon, shopId) => {
    const shopSubtotal = getSubtotalForShop(shopId);
    const { min } = couponRange(coupon);
    if (min > 0 && shopSubtotal < min) return min - shopSubtotal;
    return 0;
  };

  // How far this shop's subtotal is ABOVE the coupon's maximum, if at all —
  // so the card can say why it is unavailable instead of just greying out.
  const getExcessAmount = (coupon, shopId) => {
    const shopSubtotal = getSubtotalForShop(shopId);
    const { max } = couponRange(coupon);
    if (max > 0 && shopSubtotal > max) return shopSubtotal - max;
    return 0;
  };

  const handleSelectCoupon = (coupon, shopId) => {
    if (isCouponActive(coupon, shopId)) {
      console.log('[COUPON SCREEN] Selected coupon:', coupon, 'for shop', shopId);
      setSelectedCoupon(coupon);
      // The shop id travels with the coupon: the cart needs it to discount only
      // that shop's products, and the backend needs it to re-validate.
      onSelectCoupon && onSelectCoupon(coupon, shopId);
      onClose && onClose();
    }
  };

  const totalCouponCount = Object.values(couponsByShop).reduce(
    (sum, shop) => sum + (shop.coupons?.length || 0),
    0
  );

  // Shop name for the scoped header. Prefer the fetched group (same source the
  // cards use); fall back to the cart entries while the fetch is in flight.
  const filteredShopName =
    filterShopId == null
      ? ''
      : couponsByShop[filterShopId]?.shop_name ||
        entries.find(e => Number(e.item?.shop_id) === Number(filterShopId))?.item?.shop_name ||
        '';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent={true}
    >
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />
        
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
          <TouchableOpacity activeOpacity={0.7} onPress={onClose}>
            <Image
              source={backIcon}
              style={{ tintColor: '#2e2e2eff', height: wp('4.5%'), width: wp('4.5%'), padding: wp('2%') }}
              resizeMode="contain"
            />
          </TouchableOpacity>
          {/* Scoped to one shop -> name it, so "from this shop" on each card is
              unambiguous. Unscoped, the title stays as it was. */}
          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Available Coupons
            </Text>
            {!!filteredShopName && (
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {filteredShopName}
              </Text>
            )}
          </View>
          <View style={{ width: 60 }} />
        </View>

        {/* Content */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={loadCoupons} />}
        >
          {loading ? (
            <View style={styles.center}>
              <Text style={styles.loadingText}>Loading coupons...</Text>
            </View>
          ) : totalCouponCount > 0 ? (
            <View style={styles.couponsList}>
              {Object.entries(couponsByShop).map(([shopIdKey, shopData]) => {
                if (!shopData.coupons || shopData.coupons.length === 0) return null;

                return shopData.coupons.map((coupon, idx) => {
                  const isActive = isCouponActive(coupon, shopData.shop_id);
                  const remainingAmount = getRemainingAmount(coupon, shopData.shop_id);
                  const excessAmount = getExcessAmount(coupon, shopData.shop_id);
                  const { min: rangeMin, max: rangeMax } = couponRange(coupon);

                  return (
                    <View
                      key={`${shopIdKey}-${idx}`}
                      style={[
                        styles.couponCard,
                        isActive ? styles.couponCardActive : styles.couponCardMuted,
                        selectedCoupon?.id === coupon.id && styles.couponCardSelected
                      ]}
                    >
                      <View style={styles.couponCardContent}>
                        {/* Left: Coupon Icon and Details */}
                        <View style={styles.couponLeft}>
                          <Text style={styles.couponIconEmoji}>🎟️</Text>
                          <View style={styles.couponDetails}>
                            <Text style={[styles.couponName, !isActive && styles.couponNameMuted]}>
                              {coupon.coupon_name}
                            </Text>
                            <Text style={[styles.couponDesc, !isActive && styles.couponDescMuted]}>
                              {coupon.coupon_description}
                            </Text>
                            {/* Why it is unavailable: below the minimum, or past
                                the maximum eligible subtotal for this shop. */}
                            {!isActive && remainingAmount > 0 && (
                              <Text style={styles.couponConditionText}>
                                Add ₹{remainingAmount.toFixed(0)} more from this shop
                              </Text>
                            )}
                            {!isActive && excessAmount > 0 && (
                              <Text style={styles.couponConditionText}>
                                Valid only up to ₹{rangeMax.toFixed(0)} from this shop
                              </Text>
                            )}
                          </View>
                        </View>

                        {/* Right: Discount Badge */}
                        <View style={styles.couponRight}>
                          <View style={[
                            styles.couponBadge,
                            isActive ? styles.couponBadgeActive : styles.couponBadgeMuted
                          ]}>
                            <Text style={[
                              styles.couponDiscount,
                              !isActive && styles.couponDiscountMuted
                            ]}>
                              {coupon.coupon_percentage}%
                            </Text>
                          </View>
                        </View>
                      </View>

                      {/* Bottom: Max discount limit and Apply Button */}
                      <View style={styles.couponFooter}>
                        <Text style={[
                          styles.couponLimit,
                          !isActive && styles.couponLimitMuted
                        ]}>
                          {rangeMax > 0
                            ? `On ₹${rangeMin.toFixed(0)} – ₹${rangeMax.toFixed(0)}`
                            : `On orders above ₹${rangeMin.toFixed(0)}`}
                        </Text>
                        
                        <TouchableOpacity
                          style={[
                            styles.applyButton,
                            isActive ? styles.applyButtonActive : styles.applyButtonMuted
                          ]}
                          activeOpacity={isActive ? 0.7 : 1}
                          disabled={!isActive}
                          onPress={() => handleSelectCoupon(coupon, shopData.shop_id)}
                        >
                          <Text style={[
                            styles.applyButtonText,
                            !isActive && styles.applyButtonTextMuted
                          ]}>
                            Apply
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                });
              })}
            </View>
          ) : (
            <View style={styles.center}>
              <Image
                source={couponIcon}
                style={{ height: wp('22%'), width: wp('22%') }}
                resizeMode="contain"
              />
              <Text style={styles.emptyTitle}>No Coupons Available</Text>
              <Text style={styles.emptyMessage}>
                Sorry, there are no active coupons {'\n'} for your order at this time.
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Close Button */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 10 }]}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            activeOpacity={0.7}
          >
            <Text style={styles.closeButtonText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp(4),
    paddingVertical: hp(2),
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  backButton: {
    fontSize: wp(4),
    color: TEAL,
    fontWeight: '600',
  },
  headerTitleWrap: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: wp(2),
  },
  headerTitle: {
    fontSize: wp(5),
    fontWeight: '700',
    color: '#1A1A1A',
  },
  headerSubtitle: {
    marginTop: 2,
    fontSize: wp(3.2),
    color: '#6B7A80',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: wp(4),
    paddingVertical: hp(2),
    paddingBottom: hp(12),
  },
  center: {
    minHeight: hp(50),
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: wp(4),
    color: '#666',
  },
  couponsText: {
    fontSize: wp(4),
    fontWeight: '600',
    color: TEAL,
  },
  emptyIcon: {
    fontSize: wp(20),
    marginBottom: hp(2),
  },
  emptyTitle: {
    fontSize: wp(5),
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: hp(1),
  },
  emptyMessage: {
    fontSize: wp(3.8),
    color: '#666',
    textAlign: 'center',
    marginBottom: hp(3),
    lineHeight: hp(2.2),
  },
  debugText: {
    fontSize: wp(3),
    color: '#999',
    marginTop: hp(0.5),
  },
  footer: {
    paddingHorizontal: wp(4),
    paddingTop: hp(1),
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  closeButton: {
    backgroundColor: TEAL,
    paddingVertical: hp(1.5),
    borderRadius: 8,
    alignItems: 'center',
  },
  closeButtonText: {
    color: '#FFF',
    fontSize: wp(4),
    fontWeight: '700',
  },

  // Coupons List
  couponsList: {
    width: '100%',
  },

  // Coupon Card
  couponCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: '#E8E8E8',
  },
  couponCardActive: {
    borderColor: GREEN,
    backgroundColor: '#F9FFFA',
  },
  couponCardMuted: {
    borderColor: '#E8E8E8',
    backgroundColor: '#F5F5F5',
    opacity: 0.7,
  },
  couponCardSelected: {
    borderColor: TEAL,
    backgroundColor: '#E9F6FA',
    borderWidth: 2,
  },
  couponCardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  couponLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  couponIconEmoji: {
    fontSize: 28,
    marginRight: 12,
  },
  couponDetails: {
    flex: 1,
  },
  couponName: {
    fontSize: wp(3.8),
    fontWeight: '700',
    color: '#1A1A1A',
  },
  couponNameMuted: {
    color: '#888',
    fontWeight: '600',
  },
  couponDesc: {
    fontSize: wp(3),
    color: '#666',
    marginTop: 3,
    lineHeight: 18,
  },
  couponDescMuted: {
    color: '#999',
  },
  couponConditionText: {
    fontSize: wp(2.8),
    color: '#E65100',
    fontWeight: '600',
    marginTop: 6,
  },
  couponRight: {
    marginLeft: 12,
  },
  couponBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: GREEN,
    justifyContent: 'center',
    alignItems: 'center',
  },
  couponBadgeActive: {
    backgroundColor: GREEN,
  },
  couponBadgeMuted: {
    backgroundColor: '#CCCCCC',
  },
  couponDiscount: {
    fontSize: wp(4.5),
    fontWeight: '800',
    color: '#FFFFFF',
  },
  couponDiscountMuted: {
    color: '#888888',
  },
  couponBadgeCheck: {
    fontSize: 10,
    color: '#FFFFFF',
    fontWeight: '700',
    position: 'absolute',
    bottom: 2,
    right: 2,
  },
  couponLimit: {
    fontSize: wp(3),
    color: '#666',
    marginTop: 8,
    fontWeight: '500',
  },
  couponLimitMuted: {
    color: '#999',
  },
  
  // Coupon Footer with Apply Button
  couponFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  applyButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: GREEN,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 70,
  },
  applyButtonActive: {
    backgroundColor: GREEN,
  },
  applyButtonMuted: {
    backgroundColor: '#CCCCCC',
  },
  applyButtonText: {
    fontSize: wp(3.5),
    fontWeight: '700',
    color: '#FFFFFF',
  },
  applyButtonTextMuted: {
    color: '#888888',
  },
});

export default CouponSelectionScreen;
