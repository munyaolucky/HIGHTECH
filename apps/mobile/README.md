# HIGHTECH INTERNATIONAL COLLEGE Student (Expo)
1. `cd apps/mobile && npm install`
2. Set `expo.extra.apiBaseUrl` in `app.json` to your HTTPS portal URL.
3. `npx expo start`, then scan the QR code with Expo Go (or press `a` / `i` for an emulator).
Auth uses the portal's HttpOnly session cookie, so no tokens are stored on the device.
The Timetable and Fees tabs currently show the raw API response; replace `JsonCard` with proper lists next.
