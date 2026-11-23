import React from 'react';
import { View, Text, Image, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWishlist, WishlistHeart } from '../../context/WishlistContext';

const itemPlaceholder = require('../../assets/categoryImages/groceries.png');
const backIcon = require('../../assets/icons/back.png');

const GREEN = '#2E8B4A';

const WishlistCard = ({ entry }) => {
  const image =
    entry.image && (typeof entry.image === 'number' || entry.image.uri)
      ? entry.image
      : itemPlaceholder;
  return (
    <View style={styles.card}>
      <View style={styles.cardImage}>
        <Image source={image} style={styles.cardImageInner} resizeMode="cover" />
        {/* Tapping the (filled) heart removes it from the wishlist. */}
        <WishlistHeart
          entry={entry}
          buttonStyle={styles.wishlistBtn}
          iconStyle={styles.wishlistIcon}
        />
        {entry.rating != null && (
          <View style={styles.ratingBadge}>
            <Text style={styles.ratingStar}>★</Text>
            <Text style={styles.ratingText}>{Number(entry.rating).toFixed(1)}</Text>
          </View>
        )}
      </View>

      <Text style={styles.cardName} numberOfLines={1}>
        {entry.name}
      </Text>

      <View style={styles.priceLine}>
        <Text style={styles.price}>₹{entry.price}</Text>
        {entry.mrp > entry.price && <Text style={styles.mrp}>₹{entry.mrp}</Text>}
        {entry.off > 0 && <Text style={styles.off}>{entry.off}% off</Text>}
        {!!entry.size && (
          <View style={styles.sizePill}>
            <Text style={styles.sizeText}>{entry.size}</Text>
          </View>
        )}
      </View>
    </View>
  );
};

const Wishlist = ({ onBack }) => {
  const insets = useSafeAreaInsets();
  const { items } = useWishlist();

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
            Wishlist
          </Text>
        </View>
      </LinearGradient>
      {items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Your wishlist is empty.</Text>
          <Text style={styles.emptySub}>
            Tap the ♥ on any item to save it here.
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.gridWrap}>
            {items.map(entry => (
              <WishlistCard key={entry.key} entry={entry} />
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
};

export default Wishlist;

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
    tintColor: '#0E7C9D',
  },
  headerTitle: {
    flex: 1,
    fontSize: wp('5%'),
    fontWeight: '700',
    color: '#0E7C9D',
    marginLeft: 14,
  },

  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: wp('10%') },
  emptyText: { fontSize: wp('4.2%'), fontWeight: '700', color: '#5A6469' },
  emptySub: { fontSize: wp('3.5%'), color: '#8A9AA0', marginTop: hp('1%'), textAlign: 'center' },

  gridContent: {
    paddingHorizontal: wp('2.5%'),
    paddingTop: hp('1.5%'),
    paddingBottom: hp('4%'),
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  card: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    padding: 7,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardImage: {
    width: '100%',
    height: wp('30%'),
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#F2F6F7',
  },
  cardImageInner: { width: '100%', height: '100%' },
  wishlistBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: wp('7%'),
    height: wp('7%'),
    borderRadius: wp('7%') / 2,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  wishlistIcon: { width: wp('3.6%'), height: wp('3.6%') },
  ratingBadge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  ratingStar: { fontSize: 11, color: GREEN, marginRight: 2 },
  ratingText: { fontSize: 11, fontWeight: '700', color: GREEN },
  cardName: { fontSize: 13, fontWeight: '700', color: '#1A1A1A', marginTop: 7 },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    flexWrap: 'wrap',
  },
  price: { fontSize: 14, fontWeight: '700', color: '#1A1A1A' },
  mrp: {
    fontSize: 11,
    color: '#9E9E9E',
    textDecorationLine: 'line-through',
    marginLeft: 4,
  },
  off: { fontSize: 11, fontWeight: '700', color: GREEN, marginLeft: 4 },
  sizePill: {
    borderWidth: 1,
    borderColor: '#D9DDE2',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 6,
  },
  sizeText: { fontSize: 11, fontWeight: '600', color: '#555555' },
});
