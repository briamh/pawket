// Where the sign-in session is kept on phones: Expo's SQLite-backed localStorage.
import 'expo-sqlite/localStorage/install'

export const authStorage = globalThis.localStorage
