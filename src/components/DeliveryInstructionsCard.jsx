// Cart card for delivery instructions: quick-pick chips plus a free-text box.
// Props: value, onChange(text), color, style.
import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const QUICK = ['Avoid calling', "Don't ring the bell", 'Leave at the door', 'Leave with security'];

const DeliveryInstructionsCard = ({ value = '', onChange, color = '#0E7C9D', style }) => {
  const parts = String(value || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  // Chips toggle their text in or out of the comma-separated instructions.
  const toggle = chip => {
    const next = parts.includes(chip) ? parts.filter(p => p !== chip) : [...parts, chip];
    onChange?.(next.join(', '));
  };

  return (
    <View style={[styles.card, style]}>
      <Text style={styles.title}>Delivery instructions</Text>
      <View style={styles.chips}>
        {QUICK.map(chip => {
          const on = parts.includes(chip);
          return (
            <TouchableOpacity
              key={chip}
              activeOpacity={0.8}
              onPress={() => toggle(chip)}
              style={[styles.chip, on && { borderColor: color, backgroundColor: `${color}14` }]}
            >
              <Text style={[styles.chipText, on && { color, fontWeight: '700' }]}>{chip}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <TextInput
        style={styles.input}
        placeholder="Add instructions for the delivery partner"
        placeholderTextColor="#9AA3A8"
        value={value}
        onChangeText={onChange}
        multiline
        maxLength={250}
      />
    </View>
  );
};

export default DeliveryInstructionsCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: wp('4%'),
    marginBottom: hp('1.5%'),
    borderWidth: 1,
    borderColor: '#E6F0F3',
  },
  title: { fontSize: wp('3.9%'), fontWeight: '700', color: '#1A1A1A', marginBottom: hp('1%') },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: hp('0.6%') },
  chip: {
    borderWidth: 1,
    borderColor: '#DDE5E8',
    borderRadius: 16,
    paddingVertical: hp('0.6%'),
    paddingHorizontal: wp('3%'),
    marginRight: wp('2%'),
    marginBottom: hp('0.8%'),
  },
  chipText: { fontSize: wp('3.2%'), color: '#4A4A4A' },
  input: {
    borderWidth: 1,
    borderColor: '#DDE5E8',
    borderRadius: 10,
    padding: wp('3%'),
    minHeight: hp('7%'),
    textAlignVertical: 'top',
    color: '#1A1A1A',
    fontSize: wp('3.4%'),
  },
});
