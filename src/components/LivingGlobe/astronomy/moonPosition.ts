// Moon position and phase for the Day & Night view.
// Uses the principal terms of Jean Meeus, "Astronomical Algorithms", 2nd edition, chapter 47.
// Accuracy: well under one degree for the direction, which is far below what the globe can show.

import { sunDirection } from './sunPosition';

const RAD = Math.PI / 180;
const norm360 = (deg: number) => ((deg % 360) + 360) % 360;

// Terms of the Moon's longitude (sum of l) and latitude (sum of b), in millionths of a degree.
// Columns: multiples of D (mean elongation), M (Sun's anomaly), M' (Moon's anomaly), F (argument of latitude).
const LONGITUDE_TERMS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0, 0, 1, 0, 6288774],
  [2, 0, -1, 0, 1274027],
  [2, 0, 0, 0, 658314],
  [0, 0, 2, 0, 213618],
  [0, 1, 0, 0, -185116],
  [0, 0, 0, 2, -114332],
  [2, 0, -2, 0, 58793],
  [2, -1, -1, 0, 57066],
  [2, 0, 1, 0, 53322],
  [2, -1, 0, 0, 45758],
  [0, 1, -1, 0, -40923],
  [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383],
  [2, 0, 0, -2, 15327],
  [0, 0, 1, 2, -12528],
  [0, 0, 1, -2, 10980],
  [4, 0, -1, 0, 10675],
  [0, 0, 3, 0, 10034],
  [4, 0, -2, 0, 8548],
  [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766],
  [1, 0, -1, 0, -5163],
  [1, 1, 0, 0, 4987],
  [2, -1, 1, 0, 4036],
  [2, 0, 2, 0, 3994],
  [4, 0, 0, 0, 3861],
  [2, 0, -3, 0, 3665],
  [0, 1, -2, 0, -2689]
];

const LATITUDE_TERMS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0, 0, 0, 1, 5128122],
  [0, 0, 1, 1, 280602],
  [0, 0, 1, -1, 277693],
  [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413],
  [2, 0, -1, -1, 46271],
  [2, 0, 0, 1, 32573],
  [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266],
  [0, 0, 2, -1, 8822],
  [2, -1, 0, -1, 8216],
  [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200],
  [2, 1, 0, -1, -3359]
];

/** The Moon's ecliptic longitude and latitude (degrees) and its right ascension and declination (radians). */
function moonSky(date: Date) {
  const J2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
  const days = (date.getTime() - J2000) / 86400000;
  const T = days / 36525;

  const Lm = norm360(218.3164477 + 481267.88123421 * T - 0.0015786 * T * T);
  const D = norm360(297.8501921 + 445267.1114034 * T - 0.0018819 * T * T) * RAD;
  const M = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T * T) * RAD;
  const Mm = norm360(134.9633964 + 477198.8675055 * T + 0.0087414 * T * T) * RAD;
  const F = norm360(93.272095 + 483202.0175233 * T - 0.0036539 * T * T) * RAD;
  const A1 = norm360(119.75 + 131.849 * T) * RAD;
  const A2 = norm360(53.09 + 479264.29 * T) * RAD;
  const A3 = norm360(313.45 + 481266.484 * T) * RAD;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const eFactor = (m: number) => (m === 0 ? 1 : Math.abs(m) === 1 ? E : E * E);

  let sumL = 0;
  for (const [d, m, mm, f, coefficient] of LONGITUDE_TERMS) {
    sumL += coefficient * eFactor(m) * Math.sin(d * D + m * M + mm * Mm + f * F);
  }
  sumL += 3958 * Math.sin(A1) + 1962 * Math.sin(Lm * RAD - F) + 318 * Math.sin(A2);

  let sumB = 0;
  for (const [d, m, mm, f, coefficient] of LATITUDE_TERMS) {
    sumB += coefficient * eFactor(m) * Math.sin(d * D + m * M + mm * Mm + f * F);
  }
  sumB +=
    -2235 * Math.sin(Lm * RAD) +
    382 * Math.sin(A3) +
    175 * Math.sin(A1 - F) +
    175 * Math.sin(A1 + F) +
    127 * Math.sin(Lm * RAD - Mm) -
    115 * Math.sin(Lm * RAD + Mm);

  const lambda = norm360(Lm + sumL / 1e6) * RAD;
  const beta = (sumB / 1e6) * RAD;
  const epsilon = (23.4393 - 0.013 * T) * RAD; // obliquity of the ecliptic

  const ra = Math.atan2(Math.sin(lambda) * Math.cos(epsilon) - Math.tan(beta) * Math.sin(epsilon), Math.cos(lambda));
  const dec = Math.asin(Math.sin(beta) * Math.cos(epsilon) + Math.cos(beta) * Math.sin(epsilon) * Math.sin(lambda));
  return { days, lambdaDeg: lambda / RAD, ra, dec };
}

/**
 * The direction of the Moon as a unit vector in the same Earth-fixed frame as sunDirection():
 * the point on Earth where the Moon stands straight overhead lies along this vector.
 */
export function moonDirection(date: Date): { x: number; y: number; z: number } {
  const { days, ra, dec } = moonSky(date);
  const gmst = norm360(280.46061837 + 360.98564736629 * days) * RAD;
  const gha = gmst - ra;
  return { x: Math.cos(dec) * Math.cos(gha), y: Math.sin(dec), z: Math.cos(dec) * Math.sin(gha) };
}

/**
 * How much of the Moon's disc is lit as seen from Earth (0 to 1), and whether the Moon is waxing
 * (growing, lit on the right as seen from the northern hemisphere) or waning.
 */
export function moonLight(date: Date): { fraction: number; waxing: boolean; name: string } {
  const sun = sunDirection(date);
  const moon = moonDirection(date);
  const cosElongation = Math.max(-1, Math.min(1, sun.x * moon.x + sun.y * moon.y + sun.z * moon.z));
  const fraction = (1 - cosElongation) / 2;

  // The Sun's ecliptic longitude (same low-precision formula as in sunPosition.ts)
  const T = (date.getTime() - Date.UTC(2000, 0, 1, 12, 0, 0)) / 86400000 / 36525;
  const M = norm360(357.5291 + 35999.0503 * T) * RAD;
  const sunLongitude = norm360(280.4665 + 36000.7693 * T + 1.9148 * Math.sin(M) + 0.0199 * Math.sin(2 * M));
  const waxing = norm360(moonSky(date).lambdaDeg - sunLongitude) < 180;

  let name: string;
  if (fraction < 0.02) name = 'New Moon';
  else if (fraction > 0.98) name = 'Full Moon';
  else if (Math.abs(fraction - 0.5) < 0.04) name = waxing ? 'First quarter' : 'Last quarter';
  else if (fraction < 0.5) name = waxing ? 'Waxing crescent' : 'Waning crescent';
  else name = waxing ? 'Waxing gibbous' : 'Waning gibbous';
  return { fraction, waxing, name };
}

/** Latitude and longitude (degrees) of the point where a body stands straight overhead, from its Earth-fixed direction. */
export function overheadPoint(direction: { x: number; y: number; z: number }): { lat: number; lon: number } {
  const lat = (Math.asin(Math.max(-1, Math.min(1, direction.y))) * 180) / Math.PI;
  const lon = (Math.atan2(direction.z, -direction.x) * 180) / Math.PI - 180;
  return { lat, lon: ((lon + 540) % 360) - 180 };
}
