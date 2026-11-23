import React, { useState } from 'react';
import { TouchableOpacity, Image, StyleSheet } from 'react-native';

const heartIcon = require('../assets/icons/heart.png');
const heartFilledIcon = require('../assets/icons/heartFilled.png');

// Tappable wishlist heart that toggles between the outline (heart) and filled
// (heartFilled) icon. When filled, any tintColor from `iconStyle` is dropped so
// heartFilled shows its own color. Can be used uncontrolled (manages its own
// state) or controlled via `liked` + `onToggle`.
export default function HeartButton({ buttonStyle, iconStyle, liked: likedProp, onToggle, hitSlop }) {
  const [likedState, setLikedState] = useState(false);
  const liked = likedProp !== undefined ? likedProp : likedState;

  // Filled heart keeps its own color — strip any tint meant for the outline.
  const filledStyle = { ...(StyleSheet.flatten(iconStyle) || {}) };
  delete filledStyle.tintColor;

  const handlePress = () => {
    const next = !liked;
    if (likedProp === undefined) setLikedState(next);
    onToggle && onToggle(next);
  };

  return (
    <TouchableOpacity style={buttonStyle} activeOpacity={0.7} onPress={handlePress} hitSlop={hitSlop}>
      <Image
        source={liked ? heartFilledIcon : heartIcon}
        style={liked ? filledStyle : iconStyle}
        resizeMode="contain"
      />
    </TouchableOpacity>
  );
}
