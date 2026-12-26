import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'org.migrainediary.app',
  appName: 'Migraine Diary',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#102A43',
    allowMixedContent: false,
  },
};

export default config;
