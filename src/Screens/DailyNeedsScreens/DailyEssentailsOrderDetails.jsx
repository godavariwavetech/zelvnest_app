import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  StatusBar,
  Alert,
  AppState,
  Linking,
  TextInput,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import {
  getOrderDetails,
  cancelOrder,
  getOrderById,
  submitOrderRating,
} from '../../api/orders';
import { resolveBannerImageUrl } from '../../api/config';
import { getCategoryName } from '../../context/CategoryContext';
import CancelOrderModal from '../../components/CancelOrderModal';
import { useBottomTabBarHeight } from '../../components/BottomTabBar';
import {
  statusLabel,
  isCancellable,
  CANCEL_WINDOW_HINT,
  buildOrderTimeline,
  deliveryPartner,
  shippingDetails,
  isTerminal,
} from '../../utils/orderStatus';

// How often the screen refetches its order row while the order is still moving.
// Only one row is fetched (getorderlistMdl narrowed to this id) and polling
// stops as soon as the order is delivered, cancelled or rejected, so an open
// screen costs two requests a minute at most and a finished order costs none.
const LIVE_POLL_MS = 30000;

const backIcon = require('../../assets/icons/back.png');
const shopFallback = require('../../assets/waterStore3.png');
const itemFallback = require('../../assets/categoryImages/groceries.png');

const TEAL = '#0E7C9D';
const GREEN = '#22C55E';



// Helper function to get main category for an item
const getMainCategoryForItem = (item) => {
  // First try getCategoryName from context (uses sub_category_id mapping)
  const contextCategory = getCategoryName(item);
  if (contextCategory && contextCategory !== '') {
    return contextCategory;
  }
  
  // Fallback: check various category-related fields from the order item
  let categoryField = item.sub_category_name || item.category_name || item.category || '';
  
  // Normalize for case-insensitive matching
  const normalizedCategory = String(categoryField).trim().toLowerCase();
  
  // Look for main category keywords in the normalized name
  if (normalizedCategory.includes('grocery') || normalizedCategory.includes('rice') || 
      normalizedCategory.includes('oil') || normalizedCategory.includes('flour') ||
      normalizedCategory.includes('dal') || normalizedCategory.includes('spice') ||
      normalizedCategory.includes('sugar') || normalizedCategory.includes('salt') ||
      normalizedCategory.includes('tea') || normalizedCategory.includes('coffee') ||
      normalizedCategory.includes('grain') || normalizedCategory.includes('pulse') ||
      normalizedCategory.includes('cereal') || normalizedCategory.includes('atta')) {
    return 'Grocery';
  }
  
  if (normalizedCategory.includes('meat') || normalizedCategory.includes('chicken') ||
      normalizedCategory.includes('mutton') || normalizedCategory.includes('fish') ||
      normalizedCategory.includes('beef') || normalizedCategory.includes('seafood')) {
    return 'Meat';
  }
  
  if (normalizedCategory.includes('vegetable') || normalizedCategory.includes('tomato') ||
      normalizedCategory.includes('onion') || normalizedCategory.includes('potato') ||
      normalizedCategory.includes('cabbage') || normalizedCategory.includes('carrot') ||
      normalizedCategory.includes('broccoli') || normalizedCategory.includes('spinach') ||
      normalizedCategory.includes('lettuce') || normalizedCategory.includes('cucumber') ||
      normalizedCategory.includes('bean') || normalizedCategory.includes('pea')) {
    return 'Vegetables';
  }
  
  if (normalizedCategory.includes('snack') || normalizedCategory.includes('chip') ||
      normalizedCategory.includes('biscuit') || normalizedCategory.includes('cookie') ||
      normalizedCategory.includes('nut') || normalizedCategory.includes('dry fruit')) {
    return 'Snacks';
  }
  
  if (normalizedCategory.includes('water')) {
    return 'Water';
  }
  
  if (normalizedCategory.includes('food')) {
    return 'Food';
  }
  
  // Last resort: return the original category name or Others
  return categoryField || 'Others';
};

const money = n =>
  `₹${Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// A single line item from sub_orders_items_t.
const ItemRow = ({ item }) => {
  const [imgError, setImgError] = useState(false);
  const source = item.item_image && !imgError ? { uri: item.item_image } : itemFallback;
  const qty = Number(item.sub_item_count) || 1;
  const unit = Number(item.item_price) || 0;
  const unitMrp = Number(item.actualitem_price) || unit;
  const lineTotal = Number(item.item_total_amount) || unit * qty;

  return (
    <View style={styles.itemRow}>
      <Image
        source={source}
        style={styles.itemImage}
        resizeMode="cover"
        onError={() => setImgError(true)}
      />
      <View style={styles.itemInfo}>
        <Text style={styles.itemName} numberOfLines={2}>
          {item.item_name}
        </Text>
        {!!item.measurement_type && (
          <Text style={styles.itemMeasure}>{item.measurement_type}</Text>
        )}
        <View style={styles.itemPriceRow}>
          <Text style={styles.itemUnit}>{money(unit)}</Text>
          {unitMrp > unit && <Text style={styles.itemMrp}>{money(unitMrp)}</Text>}
          <Text style={styles.itemQty}>× {qty}</Text>
        </View>
      </View>
      <Text style={styles.itemTotal}>{money(lineTotal)}</Text>
    </View>
  );
};

const Row = ({ label, value, strong, green }) => (
  <View style={styles.billRow}>
    <Text style={[styles.billLabel, strong && styles.billLabelStrong]}>{label}</Text>
    <Text
      style={[
        styles.billValue,
        strong && styles.billValueStrong,
        green && styles.billValueGreen,
      ]}
    >
      {value}
    </Text>
  </View>
);

// One milestone in the order's progress. Completed steps get the filled teal
// dot, the solid connector and their timestamp; pending steps stay grey and
// show no time, because the backend has not recorded one for them yet.
const TimelineStep = ({ step, isLast }) => (
  <View style={styles.tlRow}>
    <View style={styles.tlGutter}>
      <View style={[styles.tlDot, step.done ? styles.tlDotDone : styles.tlDotPending]}>
        {step.done ? <Text style={styles.tlTick}>✓</Text> : null}
      </View>
      {!isLast && (
        <View
          style={[styles.tlLine, step.done ? styles.tlLineDone : styles.tlLinePending]}
        />
      )}
    </View>
    <View style={[styles.tlBody, isLast && styles.tlBodyLast]}>
      <Text style={[styles.tlLabel, step.done ? styles.tlLabelDone : styles.tlLabelPending]}>
        {step.label}
      </Text>
      {!!step.at && <Text style={styles.tlAt}>{step.at}</Text>}
    </View>
  </View>
);

// The assigned delivery partner. Rendered only when deliveryPartner() returned
// a real row, so an unassigned order shows nothing rather than a placeholder.
const DeliveryPartnerCard = ({ partner }) => {
  const call = () => {
    if (!partner.phone) return;
    Linking.openURL(`tel:${partner.phone}`).catch(() =>
      Alert.alert('Could not place the call', 'Please dial the number manually.'),
    );
  };
  return (
    <View style={styles.card}>
      <View style={styles.dpRow}>
        <View style={styles.dpAvatar}>
          <Text style={styles.dpAvatarText}>
            {(partner.name || 'D').trim().charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.dpInfo}>
          <Text style={styles.dpName} numberOfLines={1}>
            {partner.name || 'Delivery partner'}
          </Text>
          <Text style={styles.dpMeta}>Partner ID: {partner.id}</Text>
          {!!partner.phone && <Text style={styles.dpMeta}>{partner.phone}</Text>}
        </View>
        {!!partner.phone && (
          <TouchableOpacity style={styles.dpCallBtn} activeOpacity={0.85} onPress={call}>
            <Text style={styles.dpCallText}>Call</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

// Rating + comment for a delivered order, saved through the existing
// /postorderrating endpoint. Once the order carries a rating the form is
// replaced by what was submitted, matching the backend's one-rating-per-order
// update (it overwrites order_rating_status rather than appending).
const FeedbackSection = ({ order, onSubmitted, onInputLayout }) => {
  const saved = Number(order?.order_rating_status) || 0;
  const [stars, setStars] = useState(saved);
  const [comment, setComment] = useState(String(order?.rating_comment || ''));
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!stars || busy) return;
    try {
      setBusy(true);
      await submitOrderRating({
        orderId: order?.id,
        shopId: order?.shop_id,
        rating: stars,
        comment,
      });
      onSubmitted?.({ order_rating_status: stars, rating_comment: comment });
    } catch (e) {
      console.log('[OrderDetails] submitOrderRating error:', e.message);
      Alert.alert('Could not save', 'Your feedback could not be saved. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.fbStars}>
        {[1, 2, 3, 4, 5].map(n => (
          <TouchableOpacity
            key={n}
            activeOpacity={0.7}
            disabled={saved > 0 || busy}
            onPress={() => setStars(n)}
            hitSlop={6}
          >
            <Text style={[styles.fbStar, n <= stars && styles.fbStarOn]}>★</Text>
          </TouchableOpacity>
        ))}
      </View>
      {saved > 0 ? (
        !!String(order?.rating_comment || '').trim() && (
          <Text style={styles.instructionsText}>{String(order.rating_comment).trim()}</Text>
        )
      ) : (
        <>
          <TextInput
            style={styles.fbInput}
            placeholder="Tell us about your order (optional)"
            placeholderTextColor="#9AA5B1"
            value={comment}
            onChangeText={setComment}
            onLayout={onInputLayout}
            multiline
            maxLength={250}
          />
          <TouchableOpacity
            style={[styles.fbSubmit, (!stars || busy) && styles.fbSubmitDisabled]}
            activeOpacity={0.85}
            disabled={!stars || busy}
            onPress={send}
          >
            <Text style={styles.fbSubmitText}>
              {busy ? 'Saving…' : 'Submit Feedback'}
            </Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
};

/**
 * Order details for one order_lst_t row.
 *
 * @param {object}   props
 * @param {object}   props.order        The order row from getOrderList.
 * @param {object}   [props.customer]   Signed-in customer, needed to cancel.
 * @param {function} [props.onBack]
 * @param {function} [props.onCancelled] Called after a successful cancel so the
 *   order list behind this screen can reload.
 */
const DailyEssentailsOrderDetails = ({ order, customer, onBack, onCancelled }) => {
  const insets = useSafeAreaInsets();
  // This screen renders inside the Orders tab, so the absolutely-positioned
  // BottomTabBar floats over its bottom edge. Without this the last element
  // (the Cancel Order button) sits behind the bar and cannot be tapped.
  const tabBarHeight = useBottomTabBarHeight();
  // The feedback box is the only text field here and the last thing on the
  // screen, so while the keyboard is open "scroll to the end" keeps the stars,
  // the box and the submit button above it.
  const scrollRef = useRef(null);
  const keyboardOpenRef = useRef(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const onChange = open => () => {
      keyboardOpenRef.current = open;
      setKeyboardOpen(open);
    };
    const showSub = Keyboard.addListener('keyboardDidShow', onChange(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', onChange(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);
  // Runs when the list shrinks for the keyboard and when the box grows a line.
  const keepFeedbackVisible = useCallback(() => {
    if (keyboardOpenRef.current) scrollRef.current?.scrollToEnd({ animated: true });
  }, []);
  const [items, setItems] = useState(null); // null = loading
  const [shopImgError, setShopImgError] = useState(false);
  const [collapsed, setCollapsed] = useState({});
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  // Fields the cancel wrote server-side. `order` is a prop owned by the list
  // screen, so patch over it locally instead of waiting for a refetch — the
  // badge and the cancel button then update the moment the request succeeds.
  const [cancelPatch, setCancelPatch] = useState(null);
  // The order row as the backend currently has it. `order` is only the snapshot
  // the list screen passed in, so it goes stale the moment the admin accepts the
  // order or assigns a partner. This is refetched live and takes precedence.
  const [liveRow, setLiveRow] = useState(null);
  // Feedback written from this screen, applied locally so the section flips to
  // its submitted state without waiting for the next poll.
  const [ratingPatch, setRatingPatch] = useState(null);

  const orderId = order?.id;
  const customerId = customer?.customer_id ?? customer?.id;
  // What the screen renders: the list snapshot, overlaid with the live row, then
  // with whatever this screen wrote itself.
  const liveOrder = {
    ...(order || {}),
    ...(liveRow || {}),
    ...(cancelPatch || {}),
    ...(ratingPatch || {}),
  };

  // /getorderdetails now joins order_lst_t, so every line row carries the order's own
  // charge columns too. chargeOf() reads the order row first and falls back to the
  // first line row, so a charge shows as soon as EITHER endpoint returns it - the
  // screen no longer depends on both being deployed. Values always come from the saved
  // order; nothing is recalculated.
  const chargeOf = key => {
    const fromOrder = liveOrder?.[key];
    if (fromOrder !== undefined && fromOrder !== null) return Number(fromOrder) || 0;
    const fromLine = Array.isArray(items) && items.length ? items[0]?.[key] : undefined;
    return Number(fromLine) || 0;
  };

  // One /getorderlist call narrowed to this order. Deliberately never throws: a
  // failed poll keeps the row already on screen instead of blanking a working
  // screen on a flaky connection.
  // Dump everything this screen receives: the order passed in, the live row and the line items.
  useEffect(() => {
    console.log('[OrderDetails] order prop (full)', JSON.stringify(order, null, 2));
  }, [order]);
  useEffect(() => {
    if (liveRow) console.log('[OrderDetails] live order row (full)', JSON.stringify(liveRow, null, 2));
  }, [liveRow]);
  useEffect(() => {
    if (items) console.log('[OrderDetails] items (full)', JSON.stringify(items, null, 2));
  }, [items]);

  const refetchOrder = useCallback(async () => {
    if (!orderId || !customerId) return;
    try {
      const row = await getOrderById(customerId, orderId);
      if (row) setLiveRow(row);
    } catch (e) {
      console.log('[OrderDetails] getOrderById error:', e.message);
    }
  }, [orderId, customerId]);

  useEffect(() => {
    let cancelled = false;
    if (!orderId) {
      setItems([]);
      setRefreshing(false);
      return undefined;
    }
    if (refreshKey === 0) setItems(null);
    // The line items and the order row are independent: the items come from
    // sub_orders_items_t and never change, the row carries the live status.
    refetchOrder();
    getOrderDetails(orderId)
      .then(list => {
        if (!cancelled) setItems(list);
      })
      .catch(e => {
        console.log('[OrderDetails] getOrderDetails error:', e.message);
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, refreshKey, refetchOrder]);

  // Whether the backend will ever move this order again — kept as a primitive
  // so the polling effect below does not re-subscribe on every render.
  const terminal = isTerminal(liveOrder);

  // Live updates, so order progress appears without the customer reopening the
  // app. The row is refetched on an interval while the order is still in
  // flight; the interval is torn down once the order is delivered, cancelled or
  // rejected, and whenever the app leaves the foreground. A finished order and
  // a backgrounded app therefore poll nothing at all.
  useEffect(() => {
    if (!orderId || !customerId || terminal) return undefined;

    let timer = null;
    const start = () => {
      if (timer) return;
      timer = setInterval(refetchOrder, LIVE_POLL_MS);
    };
    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    start();
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') {
        // Catch up at once on return, then resume the interval.
        refetchOrder();
        start();
      } else {
        stop();
      }
    });

    return () => {
      stop();
      sub.remove();
    };
  }, [orderId, customerId, terminal, refetchOrder]);

  const onRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshKey(key => key + 1);
  };

  const status = statusLabel(liveOrder);
  const cancelled = status === 'Cancelled';
  const rejected = status === 'Rejected';
  const delivered = status === 'Delivered';
  // The cancel window closes the moment the vendor accepts the order, so the
  // action disappears from the screen at the same time (see utils/orderStatus).
  const cancellable = isCancellable(liveOrder);

  // All three read only what the API returned for THIS order: the milestone
  // timestamps, the joined delivery partner row, and the address frozen onto
  // the order when it was placed.
  const timeline = buildOrderTimeline(liveOrder);
  const partner = deliveryPartner(liveOrder);
  const shipping = shippingDetails(liveOrder);

  const handleCancel = async reason => {
    if (!orderId || cancelling) return;
    try {
      setCancelling(true);
      const res = await cancelOrder({ orderId, customerId, reason });
      setCancelOpen(false);
      if (res.cancelled) {
        // 4 = cancelled (order_lst_t.order_status), what the backend just wrote.
        setCancelPatch({ order_status: 4, order_cancel_msg: reason });
        onCancelled?.(orderId);
        Alert.alert('Order cancelled', 'Your order has been cancelled.');
      } else {
        // The vendor accepted it between the screen rendering and the tap, so the
        // window has closed — reflect that instead of leaving a dead button.
        setCancelPatch({ order_status: 1 });
        onCancelled?.(orderId);
        Alert.alert(
          'Too late to cancel',
          'The store has already accepted this order, so it can no longer be cancelled. Please contact support if you still need help.',
        );
      }
    } catch (e) {
      console.log('[OrderDetails] cancelOrder error:', e.message);
      Alert.alert('Could not cancel', 'Something went wrong cancelling your order. Please try again.');
    } finally {
      setCancelling(false);
    }
  };

  const shopUri = resolveBannerImageUrl(order?.shop_image);
  const shopSource = shopUri && !shopImgError ? { uri: shopUri } : shopFallback;

  // Group items by category
  const groupedItems = items && items.length > 0
    ? items.reduce((groups, item) => {
        // Use helper function to get main category (Grocery, Meat, Vegetables, etc.)
        const category = getMainCategoryForItem(item);
        
        if (!groups[category]) {
          groups[category] = [];
        }
        groups[category].push(item);
        return groups;
      }, {})
    : {};

  // Order of categories (show in this order)
  const categoryOrder = ['Grocery', 'Meat', 'Vegetables', 'Snacks', 'Food', 'Water'];
  const orderedCategories = [
    ...categoryOrder.filter(cat => groupedItems[cat]),
    ...Object.keys(groupedItems).filter(cat => !categoryOrder.includes(cat)), // Add any other categories at the end
  ];

  const toggleCollapsed = (category) => {
    setCollapsed(prev => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  // Detect if order has items from multiple shops
  const uniqueShops = items && items.length > 0
    ? new Set(items.map(item => item.shop_id)).size
    : 0;
  const isMultiShopOrder = uniqueShops > 1;

  // Bill breakdown — values come straight from the order_lst_t row.
  const itemTotal = chargeOf('total_amount');
  const savings = chargeOf('total_saving_amount');
  const coupon = chargeOf('coupon_amount');
  // coupon_amount is the COMBINED discount; coupon_breakdown carries the per-coupon
  // split written at order time, so a multi-shop order can show which coupon
  // discounted which shop. Older orders have no breakdown - they just show the total.
  const couponLines = (() => {
    const raw = liveOrder?.coupon_breakdown
      ?? (Array.isArray(items) && items.length ? items[0]?.coupon_breakdown : null);
    if (!raw) return [];
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.log('[ORDER DETAILS] coupon_breakdown parse error:', e?.message);
      return [];
    }
  })();
  const delivery = chargeOf('delivery_charges');
  const handling = chargeOf('handling_charges');
  const grand = chargeOf('grand_total');
  // getorderlist now returns packing_charges, ext_del_charge and donation_charges as
  // their own columns, so each is read directly. The old fallback recovered packing as
  // "grand_total minus the known lines", which quietly folded handling, extra and
  // donation into the Packing row once those charges became non-zero. Kept for
  // reference:
  // const packing = packingField > 0 ? packingField
  //   : Math.max(0, grand - (Math.max(0, itemTotal - coupon) + delivery + handling));
  const packing = chargeOf('packing_charges');
  // application_table.extra_charge is stored in ext_del_charge (multi-shop orders).
  const extra = chargeOf('ext_del_charge');
  const donation = chargeOf('donation_charges');
  // Every other charge order_lst_t stores. Read straight off the saved order - never
  // recalculated - so an old order shows exactly what it was billed, and a field the
  // API does not return simply reads 0 and its row is skipped.
  // There is no handling_charges_gst column in order_lst_t, so that row cannot exist.
  const extraCharges = [
    ['Delivery Charges GST', chargeOf('delivery_charges_gst')],
    ['Packing Charges GST', chargeOf('packing_charges_gst')],
    ['Platform Fee GST', chargeOf('gstonplatform_fee')],
    ['Item GST', chargeOf('total_item_gst_amount')],
    ['Surcharges', chargeOf('surcharges')],
    ['Rain Surcharge', chargeOf('rain_surcharge')],
    ['Minimum Order Charge', chargeOf('min_order_charge')],
    ['Delivery Boy Tip', chargeOf('delivery_boy_tip')],
    ['Payment Gateway Charges', chargeOf('razorpay_charges')],
    ['Payment Gateway GST', chargeOf('razorpay_gst')],
  ].filter(([, amount]) => amount > 0);

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="#8fccdb" barStyle="dark-content" />

      {/* Header */}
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
            Order Details
          </Text>
        </View>
      </LinearGradient>

      {/* Edge-to-edge windows are not resized by adjustResize, so the list makes
          room for the keyboard itself. Only a delivered order has a text field. */}
      <KeyboardAvoidingView
        style={styles.scroll}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        enabled={delivered}
      >
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          // The tab bar is behind the keyboard while it is open.
          { paddingBottom: (keyboardOpen ? 0 : tabBarHeight) + hp('2%') },
        ]}
        onLayout={keepFeedbackVisible}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Shop + order summary (hidden for multi-shop orders) */}
        {!isMultiShopOrder && (
          <View style={styles.card}>
            <View style={styles.shopRow}>
              <Image
                source={shopSource}
                style={styles.shopImage}
                resizeMode="cover"
                onError={() => setShopImgError(true)}
              />
              <View style={styles.shopInfo}>
                <Text style={styles.shopName}>
                  {order?.shop_name || 'Order'}
                </Text>
                <Text style={styles.orderMeta} numberOfLines={1}>
                  #{order?.order_id}
                </Text>
                <Text style={styles.orderMeta}>{order?.order_date}</Text>
              </View>
            
<View
  style={[
    styles.badge,
    delivered
      ? styles.badgeDelivered
      : cancelled || rejected
        ? styles.badgeCancelled
        : styles.badgeActive,
  ]}
>
  <Text
    style={[
      styles.badgeText,
      delivered
        ? styles.badgeTextDelivered
        : cancelled || rejected
          ? styles.badgeTextCancelled
          : styles.badgeTextActive,
    ]}
  >
    {status}
  </Text>
</View>

            </View>
          </View>
        )}

        {/* Delivery partner — rendered only once one is actually assigned. */}
        {!!partner && (
          <>
            <Text style={styles.sectionTitle}>Delivery Partner</Text>
            <DeliveryPartnerCard partner={partner} />
          </>
        )}

        {/* Items */}
        <Text style={styles.sectionTitle}>Items</Text>
        <View style={styles.card}>
          {items == null ? (
            <View style={styles.itemsLoading}>
              <ActivityIndicator size="small" color={TEAL} />
            </View>
          ) : items.length === 0 ? (
            <Text style={styles.emptyItems}>No items found for this order.</Text>
          ) : (
            orderedCategories.map((category, catIdx) => {
              const categoryItems = groupedItems[category] || [];
              const isCollapsed = !!collapsed[category];
              
              return (
                <View key={category}>
                  {catIdx > 0 && <View style={styles.categoryDivider} />}
                  
                  {/* Category Header */}
                  <TouchableOpacity 
                    style={styles.categoryHeader}
                    activeOpacity={0.7}
                    onPress={() => toggleCollapsed(category)}
                  >
                    <Text style={styles.categoryTitle}>{category}</Text>
                    <Text style={styles.categoryCount}>
                      {categoryItems.length} {categoryItems.length === 1 ? 'item' : 'items'}
                    </Text>
                    <Text style={[styles.chevron, isCollapsed && styles.chevronDown]}>
                      ▼
                    </Text>
                  </TouchableOpacity>

                  {/* Items in category */}
                  {!isCollapsed && (
                    <>
                      {categoryItems.map((it, idx) => (
                        <View key={it.id ?? idx}>
                          {idx > 0 && <View style={styles.itemDivider} />}
                          <ItemRow item={it} />
                        </View>
                      ))}
                    </>
                  )}
                </View>
              );
            })
          )}
        </View>

        {/* Shipping details — the address saved with THIS order
            (order_lst_t.customer_name / customer_mobile_number /
            delivery_address, all frozen at placement time), never the
            customer's current profile address. */}
        {!!shipping && (
          <>
            <Text style={styles.sectionTitle}>Shipping Details</Text>
            <View style={styles.card}>
              {!!shipping.name && <Text style={styles.shipName}>{shipping.name}</Text>}
              {!!shipping.phone && <Text style={styles.shipPhone}>{shipping.phone}</Text>}
              {!!shipping.address && (
                <Text style={styles.addressText}>{shipping.address}</Text>
              )}
            </View>
          </>
        )}

        {/* Delivery instructions — only present when the customer wrote one in
            the cart (order_lst_t.delivery_instructions). */}
        {!!String(order?.delivery_instructions || '').trim() && (
          <>
            <Text style={styles.sectionTitle}>Delivery Instructions</Text>
            <View style={styles.card}>
              <Text style={styles.instructionsText}>
                {String(order.delivery_instructions).trim()}
              </Text>
            </View>
          </>
        )}

        {/* Order status — every step and timestamp comes from the order row's
            own milestone columns, so a step only lights up once the backend has
            actually recorded it. */}
        <View style={styles.statusHeader}>
          <Text style={[styles.sectionTitle, styles.statusHeaderTitle]}>Order Status</Text>
          <TouchableOpacity
            style={styles.refreshBtn}
            activeOpacity={0.7}
            onPress={onRefresh}
            disabled={refreshing}>
            {refreshing ? (
              <ActivityIndicator size="small" color={TEAL} />
            ) : (
              <Text style={styles.refreshBtnText}>↻ Refresh</Text>
            )}
          </TouchableOpacity>
        </View>
        <View style={styles.card}>
          {timeline.map((step, idx) => (
            <TimelineStep
              key={step.key}
              step={step}
              isLast={idx === timeline.length - 1}
            />
          ))}
          {(cancelled || rejected) && (
            <Text style={styles.tlTerminalNote}>
              {rejected
                ? 'This order was rejected by the store, so it did not progress further.'
                : 'This order was cancelled, so it did not progress further.'}
            </Text>
          )}
        </View>

        {/* Delivery OTP — shown once the order is accepted (and while out for delivery), so the customer
            can give it to the delivery partner (who verifies it on their side). */}
        {(status === 'Accepted' || status === 'Out for delivery') && !!String(liveOrder?.customer_otp ?? '').trim() && (
          <View style={styles.otpCard}>
            <View style={styles.otpTextWrap}>
              <Text style={styles.otpTitle}>Delivery OTP</Text>
              <Text style={styles.otpHint}>Share this code with the delivery partner when your order arrives.</Text>
            </View>
            <View style={styles.otpBox}>
              <Text style={styles.otpValue}>{String(liveOrder.customer_otp).trim()}</Text>
            </View>
          </View>
        )}

        {/* Why it was cancelled, when it was. */}
        {cancelled && !!liveOrder.order_cancel_msg && (
          <>
            <Text style={styles.sectionTitle}>Cancellation Reason</Text>
            <View style={styles.card}>
              <Text style={styles.instructionsText}>{liveOrder.order_cancel_msg}</Text>
            </View>
          </>
        )}

        {/* Bill details */}
        <Text style={styles.sectionTitle}>Bill Details</Text>
        <View style={styles.card}>
          <Row label="Item Total" value={money(itemTotal)} />
          {savings > 0 && <Row label="Savings" value={`- ${money(savings)}`} green />}
          {coupon > 0 && <Row label="Coupon" value={`- ${money(coupon)}`} green />}
          {couponLines.map((l, i) => (
            <Row
              key={`${l.coupon_id}-${i}`}
              label={`   ${l.coupon_name || 'Coupon'} (shop ${l.shop_id})`}
              value={`- ${money(Number(l.amount) || 0)}`}
              green
            />
          ))}
          {handling > 0 && <Row label="Handling Charges" value={money(handling)} />}
          <Row label="Delivery Charge" value={delivery > 0 ? money(delivery) : 'FREE'} green={delivery === 0} />
          {packing > 0 && <Row label="Packing Charges" value={money(packing)} />}
          {extra > 0 && <Row label="Extra Charges" value={money(extra)} />}
          {donation > 0 && <Row label="Donation" value={money(donation)} />}
          {extraCharges.map(([label, amount]) => (
            <Row key={label} label={label} value={money(amount)} />
          ))}
          <View style={styles.billDivider} />
          <Row label="Grand Total" value={money(grand)} strong />
        </View>

        {/* Payment */}
        <View style={[styles.card, styles.payCard]}>
          <Text style={styles.payLabel}>Payment Method</Text>
          <Text style={styles.payValue}>{order?.payment_type || 'COD'}</Text>
        </View>

        {/* Cancel — sits directly under the payment card, and is offered only
            while the order is still waiting for the store to accept it. Once
            accepted, the row below explains why it is gone. */}
        {cancellable ? (
          <View style={styles.cancelWrap}>
            <TouchableOpacity
              style={styles.cancelOrderBtn}
              activeOpacity={0.85}
              onPress={() => setCancelOpen(true)}
            >
              <Text style={styles.cancelOrderText}>Cancel Order</Text>
            </TouchableOpacity>
            <Text style={styles.cancelHint}>{CANCEL_WINDOW_HINT}</Text>
          </View>
        ) : status === 'Accepted' || status === 'Out for delivery' ? (
          <Text style={styles.cancelClosedHint}>
            This order can no longer be cancelled in the app because the store has already
            accepted it. Contact Help &amp; Support if you need to change it.
          </Text>
        ) : null}

        {/* Feedback — offered once the order has been delivered, written
            through the existing /postorderrating endpoint. */}
        {delivered && (
          <>
            <Text style={styles.sectionTitle}>Feedback</Text>
            <FeedbackSection
              order={liveOrder}
              onSubmitted={setRatingPatch}
              onInputLayout={keepFeedbackVisible}
            />
          </>
        )}
      </ScrollView>
      </KeyboardAvoidingView>

      <CancelOrderModal
        visible={cancelOpen}
        order={liveOrder}
        busy={cancelling}
        onConfirm={handleCancel}
        onClose={() => {
          if (!cancelling) setCancelOpen(false);
        }}
      />
    </View>
  );
};

export default DailyEssentailsOrderDetails;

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
    paddingTop: hp('2%'),
    paddingBottom: hp('3%'),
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

  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: wp('4%'),
    paddingTop: hp('1.8%'),
  },

  otpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EAF7FB',
    borderWidth: 1,
    borderColor: TEAL,
    borderRadius: 14,
    padding: wp('4%'),
    marginTop: hp('1.4%'),
  },
  otpTextWrap: { flex: 1, paddingRight: wp('3%') },
  otpTitle: { fontSize: wp('4%'), fontWeight: '700', color: '#1A1A1A' },
  otpHint: { fontSize: wp('3.2%'), color: '#5A5A5A', marginTop: 2, lineHeight: wp('4.6%') },
  otpBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BFE3EE',
    paddingHorizontal: wp('4%'),
    paddingVertical: hp('1%'),
  },
  otpValue: { fontSize: wp('6%'), fontWeight: '800', color: TEAL, letterSpacing: 4 },

  sectionTitle: {
    fontSize: wp('4%'),
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: hp('1.8%'),
    marginBottom: hp('1%'),
    marginLeft: 2,
  },

  statusHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  statusHeaderTitle: { marginBottom: hp('1%') },
  refreshBtn: {
    minWidth: wp('22%'),
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: TEAL,
    marginBottom: hp('1%'),
  },
  refreshBtnText: { fontSize: wp('3.2%'), fontWeight: '600', color: TEAL },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: wp('3.5%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },

  // ---- Shop summary ----
  shopRow: { flexDirection: 'row', alignItems: 'center' },
  shopImage: {
    width: wp('14%'),
    height: wp('14%'),
    borderRadius: 10,
    backgroundColor: '#EDF4F7',
    marginRight: wp('3%'),
  },
  shopInfo: { flex: 1 },
  shopName: { fontSize: wp('4%'), fontWeight: '700', color: '#1A1A1A' },
  orderMeta: { fontSize: wp('3.1%'), color: '#9AA0A6', marginTop: 2 },
  badge: {
    borderRadius: 20,
    paddingHorizontal: wp('3%'),
    paddingVertical: hp('0.5%'),
    marginLeft: 8,
  },
  badgeActive: { backgroundColor: '#E8F4F8' },
  badgeDelivered: { backgroundColor: '#E7F9EE' },
  badgeCancelled: { backgroundColor: '#FDEBEB' },
  badgeText: { fontSize: wp('3%'), fontWeight: '700' },
  badgeTextActive: { color: TEAL },
  badgeTextDelivered: { color: GREEN },
  badgeTextCancelled: { color: '#E0583B' },

  // ---- Items ----
  itemsLoading: { paddingVertical: hp('2%'), alignItems: 'center' },
  emptyItems: { fontSize: wp('3.6%'), color: '#9AA0A6', paddingVertical: hp('1%') },
  categoryDivider: { height: 1, backgroundColor: '#F2F2F2', marginVertical: hp('1.2%') },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: hp('1.2%'),
    paddingHorizontal: wp('1%'),
  },
  categoryTitle: {
    fontSize: wp('3.8%'),
    fontWeight: '700',
    color: TEAL,
    flex: 1,
  },
  categoryCount: {
    fontSize: wp('3.2%'),
    color: '#9AA0A6',
    marginRight: wp('2%'),
  },
  chevron: {
    fontSize: wp('3.5%'),
    color: TEAL,
    transform: [{ rotate: '180deg' }],
  },
  chevronDown: {
    transform: [{ rotate: '0deg' }],
  },
  itemDivider: { height: 1, backgroundColor: '#F2F2F2', marginVertical: hp('1.2%') },
  itemRow: { flexDirection: 'row', alignItems: 'center' },
  itemImage: {
    width: wp('13%'),
    height: wp('13%'),
    borderRadius: 10,
    backgroundColor: '#F4F7F8',
    marginRight: wp('3%'),
  },
  itemInfo: { flex: 1 },
  itemName: { fontSize: wp('3.7%'), fontWeight: '600', color: '#1A1A1A' },
  itemMeasure: { fontSize: wp('3.1%'), color: '#8A9298', marginTop: 2 },
  itemPriceRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  itemUnit: { fontSize: wp('3.4%'), fontWeight: '700', color: '#1A1A1A' },
  itemMrp: {
    fontSize: wp('3%'),
    color: '#AEB4B8',
    textDecorationLine: 'line-through',
    marginLeft: 6,
  },
  itemQty: { fontSize: wp('3.2%'), color: '#6B7378', marginLeft: 8 },
  itemTotal: { fontSize: wp('3.8%'), fontWeight: '800', color: '#1A1A1A', marginLeft: 8 },

  // ---- Address ----
  addressText: { fontSize: wp('3.6%'), color: '#49535A', lineHeight: wp('5.4%') },

  // ---- Bill ----
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: hp('0.6%'),
  },
  // flexShrink lets a long charge label ("Payment Gateway Charges") wrap or shrink
  // instead of pushing the amount off a narrow Android screen; the value keeps its
  // intrinsic width so the figure is never clipped.
  billLabel: { fontSize: wp('3.6%'), color: '#6B7378', flexShrink: 1, paddingRight: wp('2%') },
  billLabelStrong: { fontSize: wp('4%'), fontWeight: '800', color: '#1A1A1A' },
  billValue: { fontSize: wp('3.6%'), color: '#1A1A1A', fontWeight: '600', flexShrink: 0 },
  billValueStrong: { fontSize: wp('4.4%'), fontWeight: '800', color: '#1A1A1A' },
  billValueGreen: { color: GREEN },
  billDivider: { height: 1, backgroundColor: '#F0F0F0', marginVertical: hp('1%') },

  // ---- Payment ----
  instructionsText: {
    fontSize: wp('3.6%'),
    color: '#3A4145',
    lineHeight: wp('5.2%'),
  },

  // Cancel action (only rendered while the order is still cancellable).
  cancelWrap: {
    marginTop: hp('1%'),
    alignItems: 'center',
  },
  cancelOrderBtn: {
    alignSelf: 'stretch',
    height: hp('6%'),
    borderRadius: 14,
    borderWidth: 1.4,
    borderColor: '#E0583B',
    backgroundColor: '#FFF5F3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelOrderText: {
    fontSize: wp('4%'),
    fontWeight: '700',
    color: '#E0583B',
  },
  cancelHint: {
    marginTop: hp('0.9%'),
    fontSize: wp('3.1%'),
    color: '#9AA0A6',
    textAlign: 'center',
    paddingHorizontal: wp('4%'),
  },
  cancelClosedHint: {
    marginTop: hp('1.4%'),
    fontSize: wp('3.1%'),
    color: '#9AA0A6',
    textAlign: 'center',
    lineHeight: wp('4.6%'),
    paddingHorizontal: wp('2%'),
  },
  payCard: {
    // No bottom margin: the Cancel action sits directly under this card, and
    // clearance for the floating tab bar comes from the ScrollView's own
    // contentContainerStyle paddingBottom (tabBarHeight + 2%).
    marginTop: hp('1.8%'),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  payLabel: { fontSize: wp('3.8%'), color: '#6B7378', fontWeight: '600' },
  payValue: { fontSize: wp('4%'), color: TEAL, fontWeight: '800' },

  // ---- Order status timeline ----
  // The gutter stretches to the row's height, so the connector between two
  // dots grows with however much text the step carries.
  tlRow: { flexDirection: 'row' },
  tlGutter: { width: wp('7%'), alignItems: 'center' },
  tlDot: {
    width: wp('5%'),
    height: wp('5%'),
    borderRadius: wp('2.5%'),
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: hp('0.3%'),
  },
  tlDotDone: { backgroundColor: TEAL },
  tlDotPending: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.6,
    borderColor: '#D5DDE2',
  },
  tlTick: {
    color: '#FFFFFF',
    fontSize: wp('2.9%'),
    fontWeight: '800',
    lineHeight: wp('3.6%'),
  },
  tlLine: { flex: 1, width: 2, marginVertical: 2, minHeight: hp('2.2%') },
  tlLineDone: { backgroundColor: TEAL },
  tlLinePending: { backgroundColor: '#E2E8EC' },
  tlBody: { flex: 1, paddingLeft: wp('1%'), paddingBottom: hp('2%') },
  tlBodyLast: { paddingBottom: 0 },
  tlLabel: { fontSize: wp('3.8%') },
  tlLabelDone: { color: '#1A1A1A', fontWeight: '700' },
  tlLabelPending: { color: '#9AA5B1', fontWeight: '600' },
  tlAt: { fontSize: wp('3.2%'), color: '#6B7378', marginTop: hp('0.3%') },
  tlTerminalNote: {
    fontSize: wp('3.4%'),
    color: '#E0583B',
    marginTop: hp('1%'),
    lineHeight: wp('5%'),
  },

  // ---- Delivery partner ----
  dpRow: { flexDirection: 'row', alignItems: 'center' },
  dpAvatar: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('6%'),
    backgroundColor: '#E6F4F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpAvatarText: { fontSize: wp('5%'), fontWeight: '800', color: TEAL },
  dpInfo: { flex: 1, marginLeft: wp('3%') },
  dpName: { fontSize: wp('4%'), fontWeight: '700', color: '#1A1A1A' },
  dpMeta: { fontSize: wp('3.3%'), color: '#6B7378', marginTop: hp('0.2%') },
  dpCallBtn: {
    paddingHorizontal: wp('4%'),
    height: hp('4.6%'),
    borderRadius: 12,
    backgroundColor: TEAL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpCallText: { color: '#FFFFFF', fontWeight: '700', fontSize: wp('3.5%') },

  // ---- Shipping details ----
  shipName: { fontSize: wp('3.9%'), fontWeight: '700', color: '#1A1A1A' },
  shipPhone: {
    fontSize: wp('3.6%'),
    color: '#49535A',
    marginTop: hp('0.3%'),
    marginBottom: hp('0.6%'),
  },

  // ---- Feedback ----
  fbStars: { flexDirection: 'row', marginBottom: hp('1%') },
  fbStar: { fontSize: wp('7%'), color: '#D5DDE2', marginRight: wp('1.5%') },
  fbStarOn: { color: '#F5A524' },
  fbInput: {
    borderWidth: 1,
    borderColor: '#E2E8EC',
    borderRadius: 12,
    padding: wp('3%'),
    fontSize: wp('3.6%'),
    color: '#1A1A1A',
    minHeight: hp('9%'),
    textAlignVertical: 'top',
  },
  fbSubmit: {
    marginTop: hp('1.2%'),
    height: hp('5.6%'),
    borderRadius: 14,
    backgroundColor: TEAL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fbSubmitDisabled: { opacity: 0.5 },
  fbSubmitText: { color: '#FFFFFF', fontWeight: '700', fontSize: wp('3.9%') },
});
