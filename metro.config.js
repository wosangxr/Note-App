const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// SQLite บนเว็บเป็นไฟล์ wasm
config.resolver.assetExts.push('wasm');

module.exports = config;
