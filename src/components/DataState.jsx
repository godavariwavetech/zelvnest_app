// Shared loading / error / empty placeholders for data-driven sections.
import React from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, StyleSheet } from 'react-native';
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from 'react-native-responsive-screen';

const DEFAULT_COLOR = '#0E7C9D';

export const LoadingState = ({ color = DEFAULT_COLOR, message, style }) => (
  <View style={[styles.wrap, style]}>
    <ActivityIndicator size="large" color={color} />
    {!!message && <Text style={styles.text}>{message}</Text>}
  </View>
);

export const ErrorState = ({
  message = 'Something went wrong.',
  onRetry,
  color = DEFAULT_COLOR,
  style,
}) => (
  <View style={[styles.wrap, style]}>
    <Text style={styles.text}>{message}</Text>
    {!!onRetry && (
      <TouchableOpacity
        style={[styles.retryBtn, { borderColor: color }]}
        activeOpacity={0.8}
        onPress={onRetry}
      >
        <Text style={[styles.retryText, { color }]}>Retry</Text>
      </TouchableOpacity>
    )}
  </View>
);

export const EmptyState = ({ message = 'Nothing here yet.', style }) => (
  <View style={[styles.wrap, style]}>
    <Text style={styles.text}>{message}</Text>
  </View>
);

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: hp('3%'),
    paddingHorizontal: wp('6%'),
  },
  text: {
    marginTop: hp('1%'),
    fontSize: wp('3.5%'),
    color: '#6A6A6A',
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: hp('1.4%'),
    borderWidth: 1.5,
    borderRadius: 20,
    paddingVertical: hp('0.8%'),
    paddingHorizontal: wp('6%'),
  },
  retryText: { fontSize: wp('3.5%'), fontWeight: '700' },
});
