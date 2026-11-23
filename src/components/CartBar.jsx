import React from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

// Floating black cart bar (matches bottomTab.png). Reused per tab with its own cart.
const CartBar = ({ entries, count, total, title, onPress, hasBottomTab = true, style }) => {
  if (!count) return null;

  return (
    <TouchableOpacity
      style={[styles.cartBar, title && styles.cartBarWide, !hasBottomTab && styles.cartBarNoTab, style]}
      activeOpacity={0.9}
      onPress={onPress}
    >
      {/* Overlapping product thumbnails */}
      <View style={styles.cartThumbs}>
        {entries.slice(0, 2).map((entry, i) => (
          <View
            key={entry.item.id}
            style={[
              styles.cartThumb,
              { backgroundColor: entry.item.tint || '#FFFFFF' },
              i > 0 && styles.cartThumbOverlap,
            ]}
          >
            {entry.item.image ? (
              <Image source={entry.item.image} style={styles.cartThumbImg} resizeMode="cover" />
            ) : (
              <Text style={styles.cartThumbEmoji}>{entry.item.emoji}</Text>
            )}
          </View>
        ))}

        {entries.length > 2 && (
          <View style={[styles.cartThumb, styles.cartThumbMore, styles.cartThumbOverlap]}>
            <Text style={styles.cartThumbMoreText}>+{entries.length - 2}</Text>
          </View>
        )}
      </View>

      {/* Count + total (with optional title, e.g. restaurant name) */}
      <View style={styles.cartTextBlock}>
        {title ? (
          <>
            <Text style={styles.cartItemsText} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.cartPriceText}>
              {count} {count === 1 ? 'item' : 'items'} · ₹{total.toLocaleString('en-IN')}
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.cartItemsText}>
              {count} {count === 1 ? 'Item' : 'Items'}
            </Text>
            <Text style={styles.cartPriceText}>₹{total.toLocaleString('en-IN')}</Text>
          </>
        )}
      </View>

      {/* Arrow */}
      <View style={styles.cartArrowCircle}>
        <Text style={styles.cartArrowText}>›</Text>
      </View>
    </TouchableOpacity>
  );
};

export default CartBar;

const styles = StyleSheet.create({
  cartBar: {
    position: 'absolute',
    bottom: hp('11%'), // sits above the BottomTabBar

    alignSelf: 'center',
    width: wp('65%'),
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D0D0D',
    borderRadius: 50,
    paddingVertical: wp('1.5%'),
    paddingLeft: wp('1.5%'),
    paddingRight: wp('2%'),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  cartBarWide: {
    width: wp('88%'),
  },
  cartBarNoTab: {
    bottom: hp('2%'), // For screens without bottom tab
  },
  cartThumbs: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cartThumb: {
    width: wp('12%'),
    height: wp('12%'),
    borderRadius: wp('13%') / 2,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#0D0D0D',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartThumbOverlap: {
    marginLeft: -wp('5%'),
  },
  cartThumbMore: {
    backgroundColor: '#fafafa',
  },
  cartThumbMoreText: {
    color: '#2e2e2e',
    fontSize: wp('4%'),
    fontWeight: '700',
  },
  cartThumbImg: {
    width: '100%',
    height: '100%',
    borderWidth: 1.4,
    borderColor: '#FFFFFF',
    borderRadius: wp('13%'),
  },
  cartThumbEmoji: {
    fontSize: wp('6%'),
  },
  cartTextBlock: {
    flex: 1,
    marginLeft: wp('2%'),
  },
  cartItemsText: {
    color: '#FFFFFF',
    fontSize: wp('4.2%'),
    fontWeight: '700',
  },
  cartPriceText: {
    color: '#FFFFFF',
    fontSize: wp('3.5%'),
    marginTop: 2,
  },
  cartArrowCircle: {
    width: wp('10%'),
    height: wp('10%'),
    borderRadius: wp('13%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartArrowText: {
    color: '#0D0D0D',
    fontSize: wp('7%'),
    fontWeight: '700',
    marginTop: -wp('1%'),
    marginLeft: wp('0.5%'),
  },
});
