// API location comes from the environment. Unset = the app runs on its offline sample data.
export const API_URL = ((typeof process !== 'undefined' ? process.env.EXPO_PUBLIC_API_URL : '') ?? '').replace(/\/+$/, '');
export const apiConfigured = API_URL.length > 0;
