import React, { useState, useEffect } from 'react';
import { View, TextInput, Text, StyleSheet } from 'react-native';
import { widthPercentageToDP as wp } from 'react-native-responsive-screen';

const AnimatedSearchInput = ({
  value,
  onChangeText,
  placeholders = ['Search for items...', 'Find restaurants...', 'Browse categories...'],
  style,
}) => {
  const [displayedText, setDisplayedText] = useState('');
  const [currentPlaceholderIndex, setCurrentPlaceholderIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  const currentPlaceholder = placeholders[currentPlaceholderIndex];
  const typingSpeed = 50; // ms per character for typing
  const deletingSpeed = 30; // ms per character for deleting
  const pauseTime = 2000; // ms to pause at end of text

  useEffect(() => {
    let timeout;

    if (!isDeleting && charIndex < currentPlaceholder.length) {
      // Typing mode
      timeout = setTimeout(() => {
        setDisplayedText(currentPlaceholder.substring(0, charIndex + 1));
        setCharIndex(charIndex + 1);
      }, typingSpeed);
    } else if (!isDeleting && charIndex === currentPlaceholder.length) {
      // Pause at end of text
      timeout = setTimeout(() => {
        setIsDeleting(true);
      }, pauseTime);
    } else if (isDeleting && charIndex > 0) {
      // Deleting mode
      timeout = setTimeout(() => {
        setDisplayedText(currentPlaceholder.substring(0, charIndex - 1));
        setCharIndex(charIndex - 1);
      }, deletingSpeed);
    } else if (isDeleting && charIndex === 0) {
      // Move to next placeholder
      setIsDeleting(false);
      setCurrentPlaceholderIndex((prev) => (prev + 1) % placeholders.length);
    }

    return () => clearTimeout(timeout);
  }, [charIndex, isDeleting, currentPlaceholder, placeholders]);

  return (
    <View style={[styles.searchBar, style]}>
      <Text style={styles.searchIcon}>🔍</Text>
      <TextInput
        style={styles.searchInput}
        placeholder={displayedText}
        placeholderTextColor="#999999"
        value={value}
        onChangeText={onChangeText}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  searchIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#333333',
    paddingVertical: 0,
  },
});

export default AnimatedSearchInput;
