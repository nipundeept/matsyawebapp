const fs = require('fs');
const path = require('path');

/**
 * Patch third-party Capacitor plugins for Android Gradle Plugin 9+ compatibility
 * (replaces removed `proguard-android.txt` with `proguard-android-optimize.txt`).
 */
const targets = [
  path.join(__dirname, '..', 'node_modules', 'capacitor-voice-recorder', 'android', 'build.gradle'),
];

for (const filePath of targets) {
  if (!fs.existsSync(filePath)) continue;
  const original = fs.readFileSync(filePath, 'utf8');
  let updated = original.replace(/proguard-android\.txt/g, 'proguard-android-optimize.txt');
  if (updated !== original) {
    fs.writeFileSync(filePath, updated, 'utf8');
    console.log(`[postinstall] Patched AGP9 ProGuard reference in ${path.relative(process.cwd(), filePath)}`);
  }
}
