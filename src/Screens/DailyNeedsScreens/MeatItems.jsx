import React, { useState } from 'react';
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
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

import CartBar from '../../components/CartBar';
import DailyNeedsCart from './DailyNeedsCart';
import MeatDetails from './MeatDetails';
import { WishlistHeart, toWishlistEntry } from '../../context/WishlistContext';

const backIcon = require('../../assets/icons/back.png');

// Placeholder product imagery (no dedicated meat-cut photos in assets yet).
const meat1 = require('../../assets/meat1.png');
const meat2 = require('../../assets/meat2.png');
const meat3 = require('../../assets/meat3.png');
const meat4 = require('../../assets/meat4.png');

const TEAL = '#0E7C9D';
const GREEN = '#2E8B4A';

const PRODUCTS = [
  { id: 'mi1', name: 'Chicken Curry Cuts', image: meat1, rating: 4.2, price: 582, size: '500g', category: 'Meat' },
  { id: 'mi2', name: 'Mutton Keema', image: meat2, rating: 4.2, price: 582, size: '500g', category: 'Meat' },
  { id: 'mi3', name: 'Mutton Curry Cuts', image: meat3, rating: 4.2, price: 582, size: '500g', category: 'Meat' },
  { id: 'mi4', name: 'Skinless Chicken Curry Cuts', image: meat4, rating: 4.2, price: 582, size: '500g', category: 'Meat' },
];

const ProductCard = ({ item, qty = 0, onAdd, onDec, onOpen, source }) => (
  <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={() => onOpen && onOpen(item)}>
    <View style={styles.cardImage}>
      <Image source={item.image} style={styles.cardImageInner} resizeMode="cover" />

      <WishlistHeart
        entry={toWishlistEntry(item, source)}
        buttonStyle={styles.wishlistBtn}
        iconStyle={styles.wishlistIcon}
      />

      <View style={styles.ratingBadge}>
        <Text style={styles.ratingStar}>★</Text>
        <Text style={styles.ratingText}>{item.rating.toFixed(1)}</Text>
      </View>

      <View style={styles.addOnImage}>
        {qty > 0 ? (
          <View style={styles.qtyStepper}>
            <TouchableOpacity style={styles.qtyBtn} activeOpacity={0.7} onPress={() => onDec && onDec(item.id)}>
              <Text style={styles.qtySign}>−</Text>
            </TouchableOpacity>
            <Text style={styles.qtyValue}>{qty}</Text>
            <TouchableOpacity style={styles.qtyBtn} activeOpacity={0.7} onPress={() => onAdd && onAdd(item)}>
              <Text style={styles.qtySign}>＋</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.addBtn} activeOpacity={0.8} onPress={() => onAdd && onAdd(item)}>
            <Text style={styles.addBtnText}>ADD</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>

    <Text style={styles.cardName} numberOfLines={1}>
      {item.name}
    </Text>

    <View style={styles.priceLine}>
      <Text style={styles.price}>₹{item.price}</Text>
      <View style={styles.sizePill}>
        <Text style={styles.sizeText}>{item.size}</Text>
      </View>
    </View>
  </TouchableOpacity>
);

const MeatItems = ({ visible, onClose, shop, cart = {}, onAdd, onDec, onRemove }) => {
  const insets = useSafeAreaInsets();
  const [cartOpen, setCartOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState(null);

  const qtyOf = id => (cart[id] ? cart[id].qty : 0);
  const entries = Object.values(cart);
  const count = entries.reduce((s, e) => s + e.qty, 0);
  const total = entries.reduce((s, e) => s + e.qty * e.item.price, 0);

  // Hero details come from the tapped shop, with reference fallbacks.
  const name = shop?.name || 'Raju Meat Store';
  const meta = shop
    ? `${shop.time} | ${shop.distance} | ${shop.area} Locality`
    : '24 mins | 3.0 km | Rajahmundry Locality';
  const heroImage = shop?.image || meat1;

  // Enrich item with shop details when adding to cart
  // Use the same approach as FoodShopItems to ensure consistency
  const handleAddItem = (item) => {
    if (!onAdd) return;
    
    // Extract shop details from the backend shop object stored in shop.shop
    // (or fallback to transformed shop object fields)
    const backendShop = shop?.shop || shop;
    const shopId = backendShop?.shop_id || shop?.shop_id || shop?.id;
    const shopName = backendShop?.shop_name || shop?.name || `Shop ${shopId}`;
    const shopImage = backendShop?.shop_image || shop?.shop_image || '';
    
    // Create enriched item with shop information (matching FoodShopItems pattern)
    const enrichedItem = {
      ...item,
      category: 'Meat',
      shop_id: shopId,
      shop_name: shopName,
      shop_image: shopImage,
    };
    
    onAdd(enrichedItem);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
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
                <Text style={styles.heroRatingText}>( 600+ ratings )</Text>
              </View>
            </View>
          </ImageBackground>

          {/* Product grid */}
          <View style={styles.gridWrap}>
            {PRODUCTS.map(item => (
              <ProductCard
                key={item.id}
                item={item}
                qty={qtyOf(item.id)}
                onAdd={handleAddItem}
                onDec={onDec}
                onOpen={setDetailProduct}
                source={{ table_name: shop?.shop_items_tb_nm, shop_id: shop?.shop_id }}
              />
            ))}
          </View>
        </ScrollView>

        {/* Floating cart bar */}
        <CartBar entries={entries} count={count} total={total} onPress={() => setCartOpen(true)} />

        {/* Cart */}
        <DailyNeedsCart
          visible={cartOpen}
          onClose={() => setCartOpen(false)}
          entries={entries}
          onInc={onAdd}
          onDec={onDec}
          onRemove={onRemove}
        />

        {/* Product details */}
        <MeatDetails
          visible={!!detailProduct}
          product={detailProduct}
          onClose={() => setDetailProduct(null)}
          onAdd={handleAddItem}
          shopStatusMap={{}}
          wishlistSource={{ table_name: shop?.shop_items_tb_nm, shop_id: shop?.shop_id }}
          cartEntries={entries}
          cartCount={count}
          cartTotal={total}
          onCartPress={() => setCartOpen(true)}
        />
      </View>
    </Modal>
  );
};

export default MeatItems;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: hp('12%'),
  },

  // ---- Hero ----
  hero: {
    height: hp('28%'),
    // justifyContent: 'flex-end',
    backgroundColor: '#0A1E2D',
  },
  heroImageStyle: {
    opacity: 0.55,
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  heroContent: {
    paddingHorizontal: wp('4%'),
    justifyContent: 'flex-end',
    paddingBottom: hp('2.5%'),
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: hp('1.6%'),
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

  // ---- Product grid ----
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: wp('4%'),
    paddingTop: 16,
  },
  card: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EFEFEF',
    padding: 7,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardImage: {
    width: '100%',
    height: wp('35%'),
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  cardImageInner: {
    width: '100%',
    height: '100%',
  },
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
  wishlistIcon: {
    width: wp('3.6%'),
    height: wp('3.6%'),
    tintColor: '#9E9E9E',
  },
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
  ratingStar: {
    fontSize: 11,
    color: GREEN,
    marginRight: 2,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '700',
    color: GREEN,
  },
  addOnImage: {
    position: 'absolute',
    right: 6,
    bottom: 6,
  },
  addBtn: {
    borderWidth: 1,
    borderColor: TEAL,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 5,
    backgroundColor: '#FFFFFF',
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: TEAL,
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: TEAL,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  qtyBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  qtySign: {
    fontSize: 13,
    fontWeight: '700',
    color: TEAL,
  },
  qtyValue: {
    minWidth: 18,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: TEAL,
  },
  cardName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: 8,
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  price: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1A1A1A',
  },
  sizePill: {
    borderWidth: 1,
    borderColor: '#D9DDE2',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  sizeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#555555',
  },
});
