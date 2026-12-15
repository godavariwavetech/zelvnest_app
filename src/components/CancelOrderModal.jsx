// Bottom-sheet modal asking why the customer wants to cancel an order.
// Props: visible, order, busy, onConfirm(reason), onClose.
import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const RED = '#D93025';
const OTHER = 'Other';
const REASONS = [
  'Ordered by mistake',
  'Want to change items',
  'Delivery is taking too long',
  'Found a better price elsewhere',
  OTHER,
];

const CancelOrderModal = ({ visible, order, busy, onConfirm, onClose }) => {
  const [reason, setReason] = useState(null);
  const [note, setNote] = useState('');

  // Start fresh each time the sheet opens.
  useEffect(() => {
    if (visible) {
      setReason(null);
      setNote('');
    }
  }, [visible]);

  const finalReason = reason === OTHER ? note.trim() : reason;
  const canSubmit = !!finalReason && !busy;

  return (
    <Modal visible={!!visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableOpacity style={styles.flex} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheet}>
          <Text style={styles.title}>Cancel order</Text>
          {!!order?.order_id && <Text style={styles.subtitle}>#{order.order_id}</Text>}
          <Text style={styles.prompt}>Why do you want to cancel?</Text>

          {REASONS.map(r => {
            const selected = reason === r;
            return (
              <TouchableOpacity
                key={r}
                style={styles.option}
                activeOpacity={0.8}
                onPress={() => setReason(r)}
                disabled={busy}
              >
                <View style={[styles.radio, selected && styles.radioOn]}>
                  {selected && <View style={styles.radioDot} />}
                </View>
                <Text style={styles.optionText}>{r}</Text>
              </TouchableOpacity>
            );
          })}

          {reason === OTHER && (
            <TextInput
              style={styles.input}
              placeholder="Tell us the reason"
              placeholderTextColor="#9AA3A8"
              value={note}
              onChangeText={setNote}
              editable={!busy}
              multiline
              maxLength={200}
            />
          )}

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.btn, styles.keepBtn]}
              activeOpacity={0.85}
              onPress={onClose}
              disabled={busy}
            >
              <Text style={styles.keepText}>Keep order</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btn, styles.cancelBtn, !canSubmit && styles.btnDisabled]}
              activeOpacity={0.85}
              onPress={() => canSubmit && onConfirm?.(finalReason)}
              disabled={!canSubmit}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.cancelText}>Cancel order</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export default CancelOrderModal;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: wp('5%'),
    paddingTop: hp('2.4%'),
    paddingBottom: hp('3%'),
  },
  title: { fontSize: wp('4.6%'), fontWeight: '800', color: '#1A1A1A' },
  subtitle: { fontSize: wp('3.3%'), color: '#6A6A6A', marginTop: 2 },
  prompt: { fontSize: wp('3.7%'), color: '#333', marginTop: hp('1.6%'), marginBottom: hp('0.6%') },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: hp('1.1%') },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#B8C2C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: wp('3%'),
  },
  radioOn: { borderColor: RED },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: RED },
  optionText: { fontSize: wp('3.7%'), color: '#1A1A1A' },
  input: {
    borderWidth: 1,
    borderColor: '#DDE5E8',
    borderRadius: 10,
    padding: wp('3%'),
    minHeight: hp('8%'),
    textAlignVertical: 'top',
    color: '#1A1A1A',
    marginTop: hp('0.6%'),
  },
  actions: { flexDirection: 'row', marginTop: hp('2.2%') },
  btn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: hp('1.5%'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  keepBtn: { borderWidth: 1.5, borderColor: '#B8C2C7', marginRight: wp('3%') },
  keepText: { fontSize: wp('3.8%'), fontWeight: '700', color: '#333' },
  cancelBtn: { backgroundColor: RED },
  btnDisabled: { opacity: 0.5 },
  cancelText: { fontSize: wp('3.8%'), fontWeight: '700', color: '#FFFFFF' },
});
