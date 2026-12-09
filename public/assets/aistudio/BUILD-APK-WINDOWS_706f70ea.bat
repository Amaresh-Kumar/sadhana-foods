@echo off
setlocal
cd /d "%~dp0"
echo ============================================================
echo SADHANA FOODS - ANDROID APK BUILD
echo ============================================================
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js is not installed. Install Node.js LTS, then rerun.
  pause
  exit /b 1
)
node --version
call npm install
if errorlevel 1 (
  echo ERROR: npm install failed. Check your internet connection and Node.js version.
  pause
  exit /b 1
)
echo.
echo You will now sign in to your own Expo account.
echo Do NOT share your Expo password or access token in chat.
echo.
call npx --yes eas-cli@latest login
if errorlevel 1 (
  echo ERROR: Expo login failed or was cancelled.
  pause
  exit /b 1
)
echo.
echo Linking this folder to an Expo project (create/select the project when prompted)...
call npx --yes eas-cli@latest init
if errorlevel 1 (
  echo ERROR: Expo project initialization failed.
  pause
  exit /b 1
)
echo.
echo Starting Android preview APK build. Approve Android keystore creation if prompted.
call npx --yes eas-cli@latest build --platform android --profile preview
if errorlevel 1 (
  echo ERROR: EAS build did not complete. Review the error shown above.
  pause
  exit /b 1
)
echo.
echo Build submitted/completed. Follow the EAS build page shown above.
echo Download the .apk artifact from the completed build page.
pause
