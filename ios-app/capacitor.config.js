// Platform IDs are separate from all production and previous Web identities.
// The Capacitor CLI passes its platform argument to this JS configuration.
const platform = process.argv.includes('android') ? 'android' : 'ios';
module.exports = {
  appId: `games.giftale.${platform}.preview`,
  appName: 'Giftale Preview',
  webDir: 'www',
  server: { hostname: 'localhost', iosScheme: 'capacitor', androidScheme: 'https', allowNavigation: [] },
  android: { backgroundColor: '#202936', allowMixedContent: false },
  ios: { contentInset: 'automatic', backgroundColor: '#202936', allowsLinkPreview: false, scrollEnabled: true }
};
