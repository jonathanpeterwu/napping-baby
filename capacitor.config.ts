import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.nurturerhythm.app',
  appName: 'NurtureRhythm',
  webDir: 'dist',
  ios: {
    contentInset: 'automatic',
    preferredContentMode: 'recommended',
    backgroundColor: '#fbf8f3'
  },
  android: {
    backgroundColor: '#fbf8f3',
    allowMixedContent: false
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      backgroundColor: '#fbf8f3',
      showSpinner: false
    },
    StatusBar: {
      overlaysWebView: false,
      style: 'LIGHT'
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#d97a66'
    }
  }
};

export default config;
