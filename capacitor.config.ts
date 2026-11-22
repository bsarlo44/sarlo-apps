import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'app.steward.local',
  appName: 'Steward',
  webDir: 'dist',
  loggingBehavior: 'none',
  ios: { contentInset: 'never', backgroundColor: '#1c231f' },
  plugins: { LocalNotifications: { smallIcon: 'ic_stat_icon', iconColor: '#354f43' } },
};
export default config;
