// Sun position for the day and night shading, after Jean Meeus, "Astronomical Algorithms" (2nd edition, 1998),
// in a shortened form. Good to about 0.01 degree, which is plenty for shading a globe. Refraction at the horizon
// is left out.

/** Unit vector from the Earth's centre towards the Sun, in Earth-fixed axes, for a UTC time. */
export function sunDirection(date: Date): { x: number; y: number; z: number } {
  const J2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
  const days = (date.getTime() - J2000) / (86400000);
  const T = days / 36525; // Julian centuries from J2000.0

  // Mean anomaly of the Sun (degrees)
  const M = ((357.5291 + 35999.0503 * T) % 360 + 360) % 360;
  const Mrad = (M * Math.PI) / 180;

  // Mean longitude of the Sun (degrees)
  const L0 = ((280.4665 + 36000.7693 * T) % 360 + 360) % 360;

  // Equation of center (degrees)
  const C =
    (1.9148 * Math.sin(Mrad) +
      0.0199 * Math.sin(2 * Mrad) +
      0.0003 * Math.sin(3 * Mrad));

  // True longitude of the Sun (degrees)
  const sunTrueLon = L0 + C;
  const sunTrueLonRad = (sunTrueLon * Math.PI) / 180;

  // Obliquity of the ecliptic (degrees)
  const epsilon = 23.4393 - 0.0000004 * T;
  const epsilonRad = (epsilon * Math.PI) / 180;

  // Solar declination
  const sinDecl = Math.sin(epsilonRad) * Math.sin(sunTrueLonRad);
  const decl = Math.asin(sinDecl);

  // Right ascension
  const ra = Math.atan2(
    Math.cos(epsilonRad) * Math.sin(sunTrueLonRad),
    Math.cos(sunTrueLonRad)
  );

  // Greenwich Mean Sidereal Time (degrees)
  const gmstDeg = ((280.46061837 + 360.98564736629 * days) % 360 + 360) % 360;
  const gmst = (gmstDeg * Math.PI) / 180;

  // Greenwich Hour Angle of the Sun
  const gha = gmst - ra;

  // Convert to Earth-fixed direction vector
  // In our coordinate system:
  //   x = toward Greenwich meridian at equator
  //   y = toward North Pole
  //   z = completes right-handed system
  return {
    x: Math.cos(decl) * Math.cos(gha),
    y: Math.sin(decl),
    z: Math.cos(decl) * Math.sin(gha),
  };
}

/** Local time as HH:MM in the given time zone. */
export function formatShortTime(
  date: Date,
  timeZone: 'Asia/Dhaka' | 'Europe/Helsinki'
): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

/** Whether a place (latitude and longitude in degrees) has day, night or twilight at a UTC time. */
export function dayNightStatus(
  lat: number,
  lon: number,
  date: Date
): 'day' | 'night' | 'twilight' {
  const sunDir = sunDirection(date);

  // Convert lat/lon to Earth-fixed unit vector
  const latRad = (lat * Math.PI) / 180;
  const lonRad = (lon * Math.PI) / 180;
  const localX = Math.cos(latRad) * Math.cos(lonRad);
  const localY = Math.sin(latRad);
  const localZ = -Math.cos(latRad) * Math.sin(lonRad);

  // Match the Earth-fixed axes used by sunDirection and the globe renderer.
  const dot = localX * sunDir.x + localY * sunDir.y + localZ * sunDir.z;

  if (dot > 0.1) return 'day';
  if (dot < -0.1) return 'night';
  return 'twilight';
}
