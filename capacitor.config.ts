import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'app.steward.local',
  appName: 'Steward',
  webDir: 'dist',
  ios: { contentInset: 'never', backgroundColor: '#f7f6f0' },
  plugins: { LocalNotifications: { smallIcon: 'ic_stat_icon', iconColor: '#354f43' } },
};
export default config;
