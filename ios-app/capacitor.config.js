// Platform IDs are separate from all production and previous Web identities.
// The Capacitor CLI passes its platform argument to this JS configuration.
const platform = process.argv.includes('android') ? 'android' : 'ios';
const testFlight = platform === 'ios' && process.env.GIFTALE_IOS_TESTFLIGHT === '1';
module.exports = {
  appId: platform === "ios" ? (testFlight ? "games.giftale.app" : "games.giftale.ios.releasepreview") : "games.giftale.android.preview",
  appName: testFlight ? 'Giftale Test' : 'Giftale Preview',
  webDir: platform === "ios" ? "www-ios" : "www",
  server: { hostname: 'localhost', iosScheme: 'capacitor', androidScheme: 'https', allowNavigation: [] },
  android: { backgroundColor: '#202936', allowMixedContent: false },
  ios: { contentInset: 'automatic', backgroundColor: '#202936', allowsLinkPreview: false, scrollEnabled: true }
};
