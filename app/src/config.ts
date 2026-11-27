import Constants from 'expo-constants';

// In development the server runs on the same computer as the Expo dev server,
// so reuse its address. For a deployed server, set EXPO_PUBLIC_SERVER_URL.
const devHost = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';

export const SERVER_URL = process.env.EXPO_PUBLIC_SERVER_URL ?? `ws://${devHost}:8080`;

// Friend play goes through the game server (server/), so both phones must be able to reach it.
// The computer opponent runs on the phone and works offline either way.
export const FRIEND_PLAY = true;
