import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.aetheris.tarot',
  appName: 'Aetheris Tarot',
  webDir: 'dist',

  // Server settings
  server: {
    // Use this for live reload during development
    // url: 'http://localhost:3000',
    cleartext: false,
    androidScheme: 'https'
  },

  // iOS specific settings
  ios: {
    contentInset: 'automatic',
    preferredContentMode: 'mobile',
    scheme: 'Aetheris',
    backgroundColor: '#050505'
  },

  // Android specific settings
  android: {
    backgroundColor: '#050505',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false // Set to true for development
  },

  // Plugin configurations
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: '#050505',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: false,
      splashImmersive: false
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#050505'
    },
    Keyboard: {
      resize: 'body',
      style: 'dark'
    }
  }
};

export default config;

