module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // Must be listed last — Reanimated worklet transform depends on it.
      'react-native-worklets/plugin',
    ],
  };
};
