# Matsya Coastal Safety — Android Setup & Build Guide

This guide covers building, running, and packaging the **Matsya Coastal Safety** Android application (`com.matsya.coastalsafety`), built with **Capacitor** wrapping the existing React + Vite + TypeScript frontend in `frontend/`.

---

## 1. Local Environment & Installed Tools

The Android build toolchain uses:
- **JDK 21 (Eclipse Temurin)** (`JAVA_HOME` configured; avoid Java 25/27+, which Android Gradle Plugin rejects)
- **Android Studio** (`%LOCALAPPDATA%\Programs\Android Studio\bin\studio64.exe`, wired via `CAPACITOR_ANDROID_STUDIO_PATH`)
- **Android SDK** (`ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk` with `cmdline-tools`, `platform-tools`, `platforms;android-37.0`, `build-tools;37.0.0`, `build-tools;36.0.0`, and `emulator`)
- **AGP 9 Plugin Compatibility:** `frontend/scripts/patch-capacitor-plugins.cjs` runs automatically on `npm install` (`postinstall`) to replace the removed `proguard-android.txt` in `capacitor-voice-recorder` with `proguard-android-optimize.txt`.

If setting up on a fresh machine, follow the steps below:

### 1.1 Install JDK 21 (recommended) or JDK 17
> **Important:** Avoid Java 25/27+, as Android Gradle Plugin will fail with unsupported class/JVM version errors. Capacitor 9 targets Android SDK 37 and works cleanly with **JDK 21** (Eclipse Temurin).

1. Download **Eclipse Temurin JDK 21 (LTS)** for Windows x64 MSI from [adoptium.net](https://adoptium.net/).
2. Run the installer with **"Set JAVA_HOME variable"** and **"Add to PATH"** enabled (or set manually):
   ```powershell
   [Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Eclipse Adoptium\jdk-21.0.x-hotspot", "User")
   ```
3. Verify in a new terminal:
   ```powershell
   java -version
   ```

### 1.2 Install Android Studio & Android SDK
1. Download and install **Android Studio** from [developer.android.com/studio](https://developer.android.com/studio).
2. Open **Android Studio → More Actions → SDK Manager**:
   - **SDK Platforms tab:** install **Android API 37** (matching `compileSdkVersion = 37` in `frontend/android/variables.gradle`) and at least one emulator system image (e.g., Google Play Intel x86_64 / ARM64).
   - **SDK Tools tab:** install **Android SDK Build-Tools**, **Android SDK Platform-Tools** (`adb`), **Android SDK Command-line Tools (latest)**, and **Android Emulator**.
3. Set `ANDROID_HOME` and add `platform-tools` + `cmdline-tools` to `PATH` (default Windows SDK path shown):
   ```powershell
   [Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LOCALAPPDATA\Android\Sdk", "User")
   ```
   Add `%LOCALAPPDATA%\Android\Sdk\platform-tools` and `%LOCALAPPDATA%\Android\Sdk\cmdline-tools\latest\bin` to your User `Path`, then restart your terminal and verify:
   ```powershell
   adb version
   ```

---

## 2. Running the Backend for Mobile

1. Ensure PostgreSQL/PostGIS is running (`docker compose up -d --wait db`).
2. Ensure backend CORS allows Capacitor origins (`https://localhost`, `capacitor://localhost`, `http://localhost`) — already configured as defaults in `backend/app/core/config.py` and `backend/app/main.py`, and documented in `.env.example`.
3. Start FastAPI listening on **all network interfaces** (`0.0.0.0`) so both the Android emulator and physical phones on your Wi-Fi can reach it:
   ```powershell
   cd backend
   ..\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --workers 1
   ```
4. If testing from a physical phone over Wi-Fi, allow inbound TCP port `8000` in Windows Defender Firewall on your private network.

---

## 3. Configuring API Base URL (`VITE_API_BASE_URL`)

A phone's `localhost` refers to the phone itself, not your laptop. Configure `frontend/.env.android` from `frontend/.env.android.example` (never commit `.env.android`):

```powershell
cd frontend
Copy-Item .env.android.example .env.android
```

Choose the appropriate `VITE_API_BASE_URL` in `frontend/.env.android`:
- **Android Emulator:**
  ```env
  VITE_API_BASE_URL=http://10.0.2.2:8000
  ```
- **Physical Android Phone (same Wi-Fi LAN):**
  Find your laptop's IPv4 address (`ipconfig` in PowerShell) and set:
  ```env
  VITE_API_BASE_URL=http://192.168.1.100:8000
  ```
- **Production Release Build (HTTPS required):**
  ```env
  VITE_API_BASE_URL=https://api.yourdomain.com
  ```

> **Security Note:** Debug builds allow cleartext HTTP (`http://10.0.2.2:8000`, `http://<LAN-IP>:8000`) via `frontend/android/app/src/debug/AndroidManifest.xml` and `frontend/android/app/src/debug/res/xml/network_security_config.xml`. Release builds inherit `android:usesCleartextTraffic="false"` from `src/main/AndroidManifest.xml` and require HTTPS.

---

## 4. Building & Running on Emulator or Physical Device

> **Windows PowerShell tip:** If `npm` is blocked by execution policy (`npm.ps1`), use `npm.cmd` and `npx.cmd`.

1. **Build the Android web bundle and sync Capacitor:**
   ```powershell
   cd frontend
   npm.cmd run android:sync:dev
   ```
   *(Uses `--mode android` so Vite reads `frontend/.env.android`.)*
2. **Open in Android Studio (optional UI run/debug):**
   ```powershell
   npm.cmd run android:open
   ```
3. **Or run directly on a connected emulator / USB-debugged phone:**
   ```powershell
   npx.cmd cap run android
   ```
   For a physical device over USB, enable **Developer Options → USB Debugging** on the phone and confirm `adb devices` lists your device.

---

## 5. Producing a Debug APK

From `frontend/`:
```powershell
npm.cmd run android:sync:dev
cd android
.\gradlew.bat assembleDebug
```
Output APK path:
`frontend/android/app/build/outputs/apk/debug/app-debug.apk`

Install onto a connected device/emulator with:
```powershell
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

---

## 6. Firebase Cloud Messaging (Push Notifications) Manual Step

Push notification registration is scaffolded in `frontend/src/utils/pushNotifications.ts` via `@capacitor/push-notifications`. Until Firebase is configured, the app logs a non-fatal warning and continues running normally.

To enable FCM coastal alert push notifications:
1. Create a Firebase project in the [Firebase Console](https://console.firebase.google.com/).
2. Register an Android app with package name **`com.matsya.coastalsafety`**.
3. Download **`google-services.json`** and place it at:
   `frontend/android/app/google-services.json`
   *(Ignored by `.gitignore` — **never commit `google-services.json`**).*
4. Re-sync and rebuild (`frontend/android/app/build.gradle` automatically applies `com.google.gms.google-services` when `google-services.json` is present).

---

## 7. Producing a Signed Release APK / AAB

> **Never commit `.keystore` / `.jks` files or keystore passwords.**

1. **Generate an upload keystore (store outside the repo, e.g. `%USERPROFILE%\keystores\`):**
   ```powershell
   keytool -genkey -v -keystore "$env:USERPROFILE\matsya-release.keystore" -alias matsya -keyalg RSA -keysize 2048 -validity 10000
   ```
2. **Set production HTTPS API URL** in `frontend/.env.production` (or `.env.android` before building):
   ```env
   VITE_API_BASE_URL=https://api.yourdomain.com
   ```
3. **Build & sync release web assets:**
   ```powershell
   cd frontend
   npm.cmd run android:sync
   ```
4. **Configure signing** via Android Studio (**Build → Generate Signed Bundle / APK**) or a local untracked `frontend/android/keystore.properties` referenced in `app/build.gradle`, then run:
   ```powershell
   cd frontend\android
   .\gradlew.bat bundleRelease
   # or for a signed APK:
   .\gradlew.bat assembleRelease
   ```
   Outputs:
   - Play Store Bundle: `frontend/android/app/build/outputs/bundle/release/app-release.aab`
   - Release APK: `frontend/android/app/build/outputs/apk/release/app-release.apk`
