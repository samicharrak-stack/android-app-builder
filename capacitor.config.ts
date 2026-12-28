import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.sakina.prayer",
  appName: "سكينة",
  webDir: "dist-mobile",
  backgroundColor: "#07565B",
  android: {
    allowMixedContent: false,
    backgroundColor: "#07565B",
    webContentsDebuggingEnabled: false,
  },
  ios: {
    backgroundColor: "#07565B",
    contentInset: "never",
    preferredContentMode: "mobile",
    scrollEnabled: true,
  },
  plugins: {
    LocalNotifications: { smallIcon: "ic_sakina_notification", iconColor: "#07565B" },
  },
};

export default config;
