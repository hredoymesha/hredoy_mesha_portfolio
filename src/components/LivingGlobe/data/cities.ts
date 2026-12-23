// City markers for the globe (latitude and longitude).

import { City } from './types';

export const CITIES: readonly City[] = Object.freeze([
  {
    id: 'dhaka',
    name: 'Dhaka',
    lat: 23.8103,
    lon: 90.4125,
    timeZone: 'Asia/Dhaka',
    label: 'Dhaka, Bangladesh',
  },
  {
    id: 'helsinki',
    name: 'Helsinki',
    lat: 60.1699,
    lon: 24.9384,
    timeZone: 'Europe/Helsinki',
    label: 'Helsinki, Finland',
  },
]);
