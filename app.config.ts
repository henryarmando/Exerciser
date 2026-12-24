import type { ExpoConfig } from 'expo/config';

import { version } from './package.json';

// Android only installs an update whose version code is higher than the old one.
// Deriving it from the version leaves one number to change for a release.
const [major, minor, patch] = version.split('.').map(Number);
const versionCode = major * 10000 + minor * 100 + patch;

const coral = '#ff6a4d';

const config: ExpoConfig = {
  name: 'Exerciser',
  slug: 'exerciser',
  version,
  platforms: ['android', 'web'], // Web is only for previewing screens during development
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  android: {
    // Changing this would make Android treat updates as a different app.
    package: 'com.henryarmando.exerciser',
    versionCode,
    // Data stays on the phone, so Android must not copy it to a cloud account.
    allowBackup: false,
    adaptiveIcon: {
      backgroundColor: coral,
      foregroundImage: './assets/icon-foreground.png',
      monochromeImage: './assets/icon-monochrome.png',
    },
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
    ],
  },
  plugins: [
    [
      'expo-font',
      {
        fonts: [
          './node_modules/@expo-google-fonts/onest/500Medium/Onest_500Medium.ttf',
          './node_modules/@expo-google-fonts/onest/600SemiBold/Onest_600SemiBold.ttf',
          './node_modules/@expo-google-fonts/onest/700Bold/Onest_700Bold.ttf',
        ],
      },
    ],
    ['expo-splash-screen', { backgroundColor: coral, image: './assets/icon-foreground.png', imageWidth: 200 }],
    'expo-sqlite',
  ],
};

export default config;
