import React from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const TEAL = '#0E7C9D';
const GREEN = '#2E8B4A';

const CartRow = ({ entry, onInc, onDec, onRemove }) => {
  const { item, qty } = entry;
  return (
    <View style={styles.row}>
      <View style={[styles.thumb, { backgroundColor: item.tint || '#F2F2F2' }]}>
        {item.image ? (
          <Image source={item.image} style={styles.thumbImg} resizeMode="cover" />
        ) : (
          <Text style={styles.thumbEmoji}>{item.emoji}</Text>
        )}
      </View>

      <View style={styles.rowInfo}>
        <Text style={styles.rowName} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.rowPrice}>
          ₹{item.price}
          <Text style={styles.rowMrp}>  MRP ₹{item.mrp}</Text>
        </Text>

        <TouchableOpacity onPress={() => onRemove(item.id)} activeOpacity={0.7}>
          <Text style={styles.removeText}>Remove</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.rowRight}>
        <View style={styles.stepper}>
          <TouchableOpacity
            style={styles.stepBtn}
            onPress={() => onDec(item.id)}
            activeOpacity={0.7}
          >
            <Text style={styles.stepSign}>−</Text>
          </TouchableOpacity>
          <Text style={styles.stepQty}>{qty}</Text>
          <TouchableOpacity
            style={styles.stepBtn}
            onPress={() => onInc(item)}
            activeOpacity={0.7}
          >
            <Text style={styles.stepSign}>＋</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.lineTotal}>₹{(item.price * qty).toLocaleString('en-IN')}</Text>
      </View>
    </View>
  );
};

const CartModal = ({ visible, entries, total, onClose, onInc, onDec, onRemove }) => {
  const count = entries.reduce((s, e) => s + e.qty, 0);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        {/* Tap outside to dismiss */}
        <TouchableOpacity style={styles.backdropTouch} activeOpacity={1} onPress={onClose} />

        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>My Cart</Text>
              <Text style={styles.subtitle}>
                {count} {count === 1 ? 'item' : 'items'}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Items */}
          {entries.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>Your cart is empty</Text>
            </View>
          ) : (
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              {entries.map(entry => (
                <CartRow
                  key={entry.item.id}
                  entry={entry}
                  onInc={onInc}
                  onDec={onDec}
                  onRemove={onRemove}
                />
              ))}
            </ScrollView>
          )}

          {/* Footer */}
          {entries.length > 0 && (
            <View style={styles.footer}>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalValue}>₹{total.toLocaleString('en-IN')}</Text>
              </View>
              <TouchableOpacity style={styles.checkoutBtn} activeOpacity={0.85}>
                <Text style={styles.checkoutText}>Proceed to Checkout</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

export default CartModal;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  backdropTouch: {
    flex: 1,
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 16,
    maxHeight: hp('80%'),
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: wp('5%'),
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  subtitle: {
    fontSize: 13,
    color: '#888888',
    marginTop: 2,
  },
  closeBtn: {
    width: wp('9%'),
    height: wp('9%'),
    borderRadius: wp('9%') / 2,
    backgroundColor: '#F2F2F2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    fontSize: 15,
    color: '#555555',
    fontWeight: '700',
  },

  // List
  list: {
    flexGrow: 0,
  },
  listContent: {
    paddingHorizontal: wp('5%'),
    paddingVertical: 8,
  },
  empty: {
    paddingVertical: hp('6%'),
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 15,
    color: '#999999',
  },

  // Row
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  thumb: {
    width: wp('16%'),
    height: wp('16%'),
    borderRadius: 12,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  thumbEmoji: {
    fontSize: wp('8%'),
  },
  rowInfo: {
    flex: 1,
    marginLeft: 12,
  },
  rowName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  rowPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: 3,
  },
  rowMrp: {
    fontSize: 11,
    fontWeight: '400',
    color: '#A0A0A0',
    textDecorationLine: 'line-through',
  },
  removeText: {
    fontSize: 12,
    color: '#D0433B',
    marginTop: 5,
    fontWeight: '600',
  },
  rowRight: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },

  // Stepper
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: GREEN,
    borderRadius: 8,
    overflow: 'hidden',
  },
  stepBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#F3FBF4',
  },
  stepSign: {
    fontSize: 15,
    fontWeight: '700',
    color: GREEN,
  },
  stepQty: {
    minWidth: 26,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  lineTotal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
    marginTop: 8,
  },

  // Footer
  footer: {
    paddingHorizontal: wp('5%'),
    paddingTop: 14,
    paddingBottom: hp('4%'),
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  totalLabel: {
    fontSize: 16,
    color: '#555555',
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  checkoutBtn: {
    backgroundColor: TEAL,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
  },
  checkoutText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
