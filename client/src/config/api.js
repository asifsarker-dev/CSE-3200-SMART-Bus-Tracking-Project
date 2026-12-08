// Default points to the live HTTPS production API; override with EXPO_PUBLIC_API_URL for local dev
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://smartbus.fusiontechbd.com/api';
