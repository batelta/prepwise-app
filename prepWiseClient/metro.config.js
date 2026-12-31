const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// see shims/keyboard-controller.js
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'react-native-keyboard-controller' && platform !== 'web') {
    return { type: 'sourceFile', filePath: path.join(__dirname, 'shims', 'keyboard-controller.js') };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
