import type { Href } from 'expo-router';

export const ROUTES = {
  welcome: '/' as Href,
  therapy: '/therapy' as Href,
  create: '/create' as Href,
  calibration: '/calibration' as Href,
  history: '/history' as Href,
  session: (phraseId: string) => `/session/${phraseId}` as Href,
  attempt: (attemptId: string) => `/attempt/${attemptId}` as Href,
} as const;

export const FIRST_LAUNCH_KEY = 'mit.welcome.seen.v1';
