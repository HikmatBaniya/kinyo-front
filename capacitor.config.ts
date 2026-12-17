import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl = process.env.KINYO_CAP_SERVER_URL?.trim();
let server: CapacitorConfig["server"] = {
  androidScheme: "https",
};

if (serverUrl) {
  const parsed = new URL(serverUrl);
  const isLocalHttp = parsed.protocol === "http:" && (
    parsed.hostname === "localhost" ||
    parsed.hostname === "127.0.0.1" ||
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(parsed.hostname)
  );

  if (parsed.protocol !== "https:" && !isLocalHttp) {
    throw new Error("KINYO_CAP_SERVER_URL must use HTTPS, except for localhost/private-LAN development URLs.");
  }

  server = {
    ...server,
    url: parsed.origin,
    cleartext: isLocalHttp,
    allowNavigation: [parsed.hostname],
  };
}

const config: CapacitorConfig = {
  appId: "com.kinyo.mobile",
  appName: "Kinyo",
  webDir: "capacitor-shell",
  server,
  android: {
    allowMixedContent: false,
  },
};

export default config;
