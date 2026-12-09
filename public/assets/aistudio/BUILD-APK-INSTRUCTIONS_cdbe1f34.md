# Sadhana Foods Android APK build

This folder contains the existing Expo React Native demo app. The app includes the Sadhana Foods menu and the supplied Ownly link.

## Build a directly installable APK (Windows)

1. Install Node.js LTS on Windows.
2. Extract this ZIP to a normal local folder.
3. Double-click `BUILD-APK-WINDOWS.bat`.
4. Sign in to your own Expo account when prompted. If you do not have an Expo account, create one at https://expo.dev/signup.
5. Approve creation/linking of the Expo project when prompted.
6. If EAS asks to generate an Android keystore, approve it for this demo build.
7. Wait for the cloud build to finish. EAS CLI prints the build page URL. Open the completed build and download the `.apk` artifact.
8. Transfer the APK to the Android phone, open it, and approve Android's install-from-this-source prompt if shown.

The `preview` profile in `eas.json` is configured for an internal Android APK. Expo's official instructions describe `distribution: internal` and `android.buildType: apk` for this use case: https://docs.expo.dev/build-reference/apk/ and https://docs.expo.dev/tutorial/eas/internal-distribution-builds/.

## Important limitations of this demo app

- This is the Expo mobile demo supplied earlier, not a production-connected client for the separate web/backend project.
- Menu and orders are stored in AsyncStorage on the current phone. Other phones and the web dashboard will not see those records.
- Initial menu prices in `App.tsx` are sample values from the starter app, not confirmed restaurant prices. Replace them with prices approved by Sadhana Foods before accepting real orders.
- The Customer/Admin switch is demo-only and is not protected by real authentication. Do not use it for live restaurant operations.
- The Ownly button opens the external brand URL provided by the user. This is not an Ownly API integration.
- No live payment gateway is configured in this demo.

## Security

Do not paste your Expo password, Expo access token, Android keystore, or keystore password into this chat. Authenticate locally in the build script. Keep the generated signing keystore and credentials safe for future updates.
