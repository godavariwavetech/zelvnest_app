module.exports = {
  preset: '@react-native/jest-preset',
  // The preset only transforms .js/.ts/.tsx; the screens are .jsx.
  transform: { '^.+\\.jsx$': 'babel-jest' },
};
