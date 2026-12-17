"use client";

import { Capacitor } from "@capacitor/core";
import { Camera } from "@capacitor/camera";
import { Geolocation } from "@capacitor/geolocation";
import { PushNotifications } from "@capacitor/push-notifications";
import type { ActionPerformed, PushNotificationSchema } from "@capacitor/push-notifications";
import {
  CapacitorBarcodeScanner,
  CapacitorBarcodeScannerAndroidScanningLibrary,
  CapacitorBarcodeScannerTypeHint,
} from "@capacitor/barcode-scanner";

export const isNativeApp = () => Capacitor.isNativePlatform();

/** Capture a photo with the device camera. Call from a user action on native devices. */
export async function captureNativePhoto() {
  if (!isNativeApp()) throw new Error("The native camera is available in the Kinyo Android app.");
  return Camera.takePhoto({ quality: 85, targetWidth: 1600, targetHeight: 1600, saveToGallery: false });
}

/** Scan one QR code using the device camera. */
export async function scanNativeQrCode() {
  if (!isNativeApp()) throw new Error("Native QR scanning is available in the Kinyo Android app.");
  const result = await CapacitorBarcodeScanner.scanBarcode({
    hint: CapacitorBarcodeScannerTypeHint.QR_CODE,
    scanInstructions: "Point the camera at a QR code",
    android: { scanningLibrary: CapacitorBarcodeScannerAndroidScanningLibrary.MLKIT },
  });
  return result.ScanResult;
}

/** Request location only when a feature needs it; the OS permission prompt is user initiated. */
export async function getNativeLocation() {
  if (!isNativeApp()) throw new Error("Native location is available in the Kinyo Android app.");
  const permission = await Geolocation.checkPermissions();
  if (permission.location !== "granted") {
    const requested = await Geolocation.requestPermissions({ permissions: ["location"] });
    if (requested.location !== "granted") throw new Error("Location permission was not granted.");
  }
  return Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 15_000, maximumAge: 30_000 });
}

/** Register for Android push notifications after Firebase is configured in the native project. */
export async function registerNativePush(handlers: {
  onToken: (token: string) => void;
  onNotification?: (notification: PushNotificationSchema) => void;
  onNotificationAction?: (action: ActionPerformed) => void;
}) {
  if (!isNativeApp() || Capacitor.getPlatform() !== "android") {
    throw new Error("Push registration is available in the Kinyo Android app.");
  }

  const permission = await PushNotifications.checkPermissions();
  const requested = permission.receive === "granted"
    ? permission
    : await PushNotifications.requestPermissions();
  if (requested.receive !== "granted") throw new Error("Notification permission was not granted.");

  const registration = await PushNotifications.addListener("registration", ({ value }) => handlers.onToken(value));
  const registrationError = await PushNotifications.addListener("registrationError", ({ error }) => {
    console.error("Kinyo push registration failed", error);
  });
  const received = handlers.onNotification
    ? await PushNotifications.addListener("pushNotificationReceived", handlers.onNotification)
    : null;
  const action = handlers.onNotificationAction
    ? await PushNotifications.addListener("pushNotificationActionPerformed", handlers.onNotificationAction)
    : null;
  await PushNotifications.register();

  return () => {
    void registration.remove();
    void registrationError.remove();
    void received?.remove();
    void action?.remove();
  };
}
