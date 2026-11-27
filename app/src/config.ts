import Constants from 'expo-constants';

// In development the server runs on the same computer as the Expo dev server,
// so reuse its address. Release builds talk to the hosted server on Render.
// EXPO_PUBLIC_SERVER_URL overrides both.
const devHost = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
const HOSTED_SERVER_URL = 'wss://oware-server-9ono.onrender.com';

export const SERVER_URL =
  process.env.EXPO_PUBLIC_SERVER_URL ?? (__DEV__ ? `ws://${devHost}:8080` : HOSTED_SERVER_URL);

// Friend play goes through the game server (server/), so both phones must be able to reach it.
// The computer opponent runs on the phone and works offline either way.
export const FRIEND_PLAY = true;
