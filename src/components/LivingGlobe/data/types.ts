// Types for the globe.

export type GlobeTab = 'living-globe' | 'day-night';

export interface City {
  id: 'dhaka' | 'helsinki';
  name: string;
  lat: number;
  lon: number;
  timeZone: 'Asia/Dhaka' | 'Europe/Helsinki';
  label: string;
}

export const DEFAULT_TAB: GlobeTab = 'living-globe';
