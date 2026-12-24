import React, { useState } from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity } from 'react-native';
import { widthPercentageToDP as wp } from 'react-native-responsive-screen';

import HeartButton from './HeartButton';
import { WishlistHeart } from '../context/WishlistContext';
import { isItemUnavailable, UNAVAILABLE_LABEL } from '../utils/availability';

const fallbackImage = require('../assets/categoryImages/groceries.png');

const GREEN = '#2E8B4A';

/**
 * The one product card used across the app (same design as the cart's "Add More").
 *
 * item: { name, sub?, image, rating?, price, mrp?, off?, tint?, ... }
 * onAdd(item) / onDec(item) get the whole item.
 * wishlistEntry: when given, the heart is wired to the wishlist; otherwise a
 * plain local heart is shown.
 * cartEnabled=false hides ADD / stepper (browse-only screens).
 */
const ItemCard = ({
  item,
  qty = 0,
  onAdd,
  onDec,
  onPress,
  wishlistEntry,
  cartEnabled = true,
  blocked = false,
  compact = false,
  style,
}) => {
  const [imgError, setImgError] = useState(false);
  const source = item.image && !imgError ? item.image : fallbackImage;
  const unavailable = blocked || isItemUnavailable(item);
  const rating = Number(item.rating);
  const price = Number(item.price) || 0;
  const mrp = Number(item.mrp) || 0;
  const off = Number(item.off) || 0;
  const sub = item.sub || item.item_description || item.size || '';
  const s = compact ? sizes.compact : sizes.normal;

  const heartProps = { buttonStyle: styles.wishlist, iconStyle: styles.wishlistIcon };

  return (
    <TouchableOpacity
      style={[styles.card, unavailable && styles.unavailableCard, style]}
      activeOpacity={0.75}
      disabled={!onPress}
      onPress={onPress}
    >
      <View style={[styles.image, { backgroundColor: item.tint || '#F3F3F3' }]}>
        <Image
          source={source}
          style={styles.imageInner}
          resizeMode="cover"
          onError={() => setImgError(true)}
        />
        {wishlistEntry ? (
          <WishlistHeart entry={wishlistEntry} {...heartProps} />
        ) : (
          <HeartButton {...heartProps} />
        )}
      </View>

      <View style={styles.metaRow}>
        <View style={styles.rating}>
          <Text style={[styles.ratingStar, { fontSize: s.meta }]}>★</Text>
          <Text style={[styles.ratingText, { fontSize: s.meta }]}>
            {(rating > 0 ? rating : 4).toFixed(1)}
          </Text>
        </View>

        {cartEnabled &&
          (qty > 0 ? (
            <View style={styles.stepper}>
              <TouchableOpacity
                style={styles.stepBtn}
                activeOpacity={0.7}
                onPress={e => {
                  e && e.stopPropagation && e.stopPropagation();
                  onDec && onDec(item);
                }}
              >
                <Text style={[styles.stepSign, { fontSize: s.btn + 1 }]}>−</Text>
              </TouchableOpacity>
              <Text style={[styles.stepQty, { fontSize: s.btn }]}>{qty}</Text>
              <TouchableOpacity
                style={styles.stepBtn}
                activeOpacity={unavailable ? 1 : 0.7}
                disabled={unavailable}
                onPress={e => {
                  e && e.stopPropagation && e.stopPropagation();
                  onAdd && onAdd(item);
                }}
              >
                <Text style={[styles.stepSign, { fontSize: s.btn + 1 }, unavailable && styles.disabledText]}>+</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.addBtn, unavailable && styles.addBtnDisabled]}
              activeOpacity={unavailable ? 1 : 0.8}
              disabled={unavailable}
              onPress={e => {
                e && e.stopPropagation && e.stopPropagation();
                onAdd && onAdd(item);
              }}
            >
              <Text style={[styles.addBtnText, { fontSize: s.btn }, unavailable && styles.disabledText]}>ADD</Text>
            </TouchableOpacity>
          ))}
      </View>

      {unavailable && <Text style={styles.unavailableTag}>{UNAVAILABLE_LABEL}</Text>}

      <Text style={[styles.name, { fontSize: s.name }]} numberOfLines={1}>
        {item.name || item.item_name || ''}
      </Text>
      {!!sub && (
        <Text style={[styles.sub, { fontSize: s.sub }]} numberOfLines={1}>
          {sub}
        </Text>
      )}

      <View style={styles.priceLine}>
        <Text style={[styles.price, { fontSize: s.price }]}>₹{price}</Text>
        {mrp > price && <Text style={[styles.mrp, { fontSize: s.sub }]}>₹{mrp.toLocaleString('en-IN')}</Text>}
        {off > 0 && <Text style={[styles.off, { fontSize: s.sub }]}>{off}%</Text>}
      </View>
    </TouchableOpacity>
  );
};

export default ItemCard;

const sizes = {
  compact: { meta: wp('2.8%'), btn: wp('2.8%'), name: 11, sub: 9, price: 12 },
  normal: { meta: wp('3.2%'), btn: wp('3.2%'), name: 13, sub: 10.5, price: 15 },
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  unavailableCard: { opacity: 0.72 },
  image: {
    width: '100%',
    aspectRatio: 1.25,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  imageInner: { width: '100%', height: '100%' },
  wishlist: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: wp('6.5%'),
    height: wp('6.5%'),
    borderRadius: wp('6.5%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  wishlistIcon: { width: wp('3.4%'), height: wp('3.4%'), tintColor: '#9E9E9E' },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 7,
    gap: wp('2%'),
  },
  rating: { flexDirection: 'row', alignItems: 'center' },
  ratingStar: { color: '#2E7D32', marginRight: 2 },
  ratingText: { fontWeight: '700', color: '#2E7D32' },
  addBtn: {
    borderWidth: 1,
    borderColor: GREEN,
    borderRadius: wp('2%'),
    paddingHorizontal: wp('3%'),
    paddingVertical: 3,
  },
  addBtnDisabled: { borderColor: '#C8C8C8' },
  addBtnText: { fontWeight: '700', color: GREEN },
  disabledText: { color: '#B0B0B0' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: GREEN,
    borderRadius: wp('2%'),
    overflow: 'hidden',
  },
  stepBtn: { paddingHorizontal: wp('2%'), paddingVertical: 2 },
  stepSign: { fontWeight: '700', color: GREEN },
  stepQty: { minWidth: wp('5%'), textAlign: 'center', fontWeight: '700', color: GREEN },
  unavailableTag: { fontSize: wp('2.9%'), fontWeight: '700', color: '#C2410C', marginTop: 4 },
  name: { fontWeight: '700', color: '#1A1A1A', marginTop: 6 },
  sub: { color: '#9A9A9A', marginTop: 1 },
  priceLine: { flexDirection: 'row', alignItems: 'baseline', marginTop: 4 },
  price: { fontWeight: '700', color: '#1A1A1A' },
  mrp: { color: '#9E9E9E', textDecorationLine: 'line-through', marginLeft: 4 },
  off: { fontWeight: '700', color: GREEN, marginLeft: 4 },
});
