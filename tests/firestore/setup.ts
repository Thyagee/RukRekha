if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_STORAGE_EMULATOR_HOST) {
  throw new Error("These tests only run against the Firebase emulator: npm run test:firestore");
}
process.env.DATA_BACKEND = "firestore";
process.env.FIREBASE_SERVICE_ACCOUNT = "";
process.env.FIREBASE_PROJECT_ID = "demo-rukrekha";
process.env.FIREBASE_STORAGE_BUCKET = "demo-rukrekha.appspot.com";
process.env.SESSION_SECRET = "test-only-session-secret-0123456789abcdef";
process.env.SENSOR_SECRET = "test-only-sensor-secret-0123456789abcdef";
process.env.SITE_URL = "https://rukrekha.test";
