import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "ru.yarturizm.urban",
  appName: "ЯрТуризм",
  webDir: "dist/public",
  // No server.url — app uses bundled assets for full offline support
  server: {
    androidScheme: "https",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: "#0a0a0c",
      androidSplashResourceName: "splash",
      showSpinner: false,
    },
  },
};

export default config;
