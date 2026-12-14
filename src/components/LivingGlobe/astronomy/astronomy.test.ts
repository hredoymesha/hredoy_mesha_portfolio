import assert from 'node:assert/strict';
import test from 'node:test';
import { moonDirection, moonLight, overheadPoint } from './moonPosition';
import { sunDirection } from './sunPosition';

// Reference values from the independent astronomy library PyEphem (apparent geocentric positions, 48 moments
// between 2025 and 2030): the Sun and the Moon as unit vectors in the same Earth-fixed frame, and the lit part of the Moon.
const REFERENCE: ReadonlyArray<{ iso: string; sun: number[]; moon: number[]; phase: number; waxing: boolean }> = [
  { iso: '2026-05-03T18:15:00Z', sun: [-0.082257, 0.271027, 0.959051], moon: [-0.264423, -0.44082, -0.857763], phase: 96.04, waxing: false },
  { iso: '2027-01-28T19:45:00Z', sun: [-0.377314, -0.312225, 0.871866], moon: [-0.764527, -0.283225, -0.579036], phase: 56.52, waxing: false },
  { iso: '2028-07-05T18:00:00Z', sun: [0.01224, 0.38619, 0.922338], moon: [0.188118, -0.427263, -0.884341], phase: 98.92, waxing: true },
  { iso: '2028-05-25T00:45:00Z', sun: [-0.912095, 0.357333, -0.200986], moon: [-0.899477, 0.432725, -0.060755], phase: 0.64, waxing: true },
  { iso: '2026-06-16T17:15:00Z', sun: [0.175876, 0.396335, 0.901103], moon: [0.532613, 0.433586, 0.726861], phase: 3.99, waxing: true },
  { iso: '2026-01-28T22:45:00Z', sun: [-0.883607, -0.310543, 0.350431], moon: [0.714458, 0.465691, 0.522189], phase: 79.73, waxing: true },
  { iso: '2028-01-13T17:45:00Z', sun: [0.088861, -0.366997, 0.925968], moon: [-0.449703, 0.264038, -0.853259], phase: 96.37, waxing: false },
  { iso: '2027-03-25T20:15:00Z', sun: [-0.538734, 0.031718, 0.841879], moon: [-0.10187, -0.372584, -0.92239], phase: 86.73, waxing: false },
  { iso: '2026-04-20T20:15:00Z', sun: [-0.553299, 0.201221, 0.808313], moon: [0.192815, 0.466337, 0.863338], phase: 15.82, waxing: true },
  { iso: '2029-11-13T16:45:00Z', sun: [0.236682, -0.309862, 0.920851], moon: [0.897339, -0.129654, -0.421868], phase: 56.91, waxing: true },
  { iso: '2029-02-27T00:00:00Z', sun: [-0.987921, -0.147246, 0.048284], moon: [0.906577, 0.239611, 0.347425], phase: 95.73, waxing: true },
  { iso: '2025-11-23T18:00:00Z', sun: [-0.061107, -0.34901, 0.935125], moon: [0.538295, -0.464064, 0.703479], phase: 10.7, waxing: true },
  { iso: '2026-09-09T00:30:00Z', sun: [-0.984508, 0.096234, -0.146571], moon: [-0.792001, 0.28011, -0.542469], phase: 5.72, waxing: false },
  { iso: '2027-08-27T19:45:00Z', sun: [-0.435318, 0.174751, 0.883154], moon: [-0.890263, 0.435991, 0.131694], phase: 21.08, waxing: false },
  { iso: '2029-01-02T13:45:00Z', sun: [0.830564, -0.388954, 0.398596], moon: [-0.957385, 0.288534, -0.012736], phase: 95.65, waxing: false },
  { iso: '2029-01-31T18:45:00Z', sun: [-0.137611, -0.296586, 0.94504], moon: [-0.182455, 0.119532, -0.975921], phase: 96.65, waxing: false },
  { iso: '2025-10-02T11:00:00Z', sun: [0.976206, -0.063299, -0.207401], moon: [-0.654332, -0.367903, -0.660679], phase: 74.02, waxing: true },
  { iso: '2025-03-15T04:45:00Z', sun: [-0.352507, -0.03811, -0.935033], moon: [0.49326, -0.042474, 0.868844], phase: 99.24, waxing: false },
  { iso: '2026-03-21T08:45:00Z', sun: [0.639932, 0.002652, -0.768427], moon: [0.213864, 0.270367, -0.938703], phase: 7.09, waxing: true },
  { iso: '2029-05-15T20:30:00Z', sun: [-0.592893, 0.325297, 0.736655], moon: [-0.184107, 0.412519, 0.89215], phase: 5.0, waxing: true },
  { iso: '2027-05-13T16:45:00Z', sun: [0.284693, 0.314817, 0.90545], moon: [0.866823, 0.186416, -0.462459], phase: 55.79, waxing: true },
  { iso: '2028-03-21T11:45:00Z', sun: [0.995956, 0.006885, -0.089574], moon: [0.691292, -0.291686, 0.661086], phase: 18.71, waxing: false },
  { iso: '2028-04-11T07:30:00Z', sun: [0.380681, 0.146051, -0.9131], moon: [0.00763, -0.365338, 0.930844], phase: 95.04, waxing: false },
  { iso: '2028-10-28T00:30:00Z', sun: [-0.952934, -0.226519, -0.20151], moon: [0.368098, -0.102283, 0.924144], phase: 75.78, waxing: true },
  { iso: '2028-05-25T21:15:00Z', sun: [-0.713745, 0.359797, 0.600928], moon: [-0.441004, 0.435869, 0.78456], phase: 2.86, waxing: true },
  { iso: '2028-12-01T10:00:00Z', sun: [0.827973, -0.372137, -0.419495], moon: [-0.869705, 0.405157, 0.281889], phase: 99.46, waxing: true },
  { iso: '2029-01-01T20:15:00Z', sun: [-0.504495, -0.389997, 0.770316], moon: [0.28819, 0.339537, -0.895355], phase: 98.38, waxing: false },
  { iso: '2028-07-20T18:30:00Z', sun: [-0.102911, 0.350664, 0.93083], moon: [-0.396021, 0.410825, 0.821213], phase: 2.55, waxing: false },
  { iso: '2026-08-07T03:00:00Z', sun: [-0.690627, 0.284732, -0.664802], moon: [0.539523, 0.419138, -0.730231], phase: 38.51, waxing: false },
  { iso: '2027-09-15T20:45:00Z', sun: [-0.67869, 0.05258, 0.732541], moon: [0.70888, -0.005979, -0.705303], phase: 99.9, waxing: true },
  { iso: '2025-07-01T11:00:00Z', sun: [0.885956, 0.392245, -0.24744], moon: [0.000113, 0.033403, -0.999442], phase: 37.09, waxing: true },
  { iso: '2027-04-21T04:00:00Z', sun: [-0.479989, 0.201633, -0.853789], moon: [0.482518, -0.295605, 0.824496], phase: 99.76, waxing: false },
  { iso: '2026-08-25T13:45:00Z', sun: [0.88241, 0.186613, 0.431889], moon: [-0.528557, -0.375953, -0.761109], phase: 93.3, waxing: true },
  { iso: '2029-11-23T03:00:00Z', sun: [-0.617262, -0.346783, -0.706208], moon: [0.824782, 0.398357, 0.401307], phase: 96.55, waxing: false },
  { iso: '2028-05-24T19:00:00Z', sun: [-0.260378, 0.356628, 0.897229], moon: [-0.17134, 0.428693, 0.887054], phase: 0.33, waxing: true },
  { iso: '2027-02-13T22:30:00Z', sun: [-0.877027, -0.230309, 0.421641], moon: [0.228879, 0.386214, 0.893562], phase: 45.78, waxing: true },
  { iso: '2028-02-03T08:15:00Z', sun: [0.489091, -0.287895, -0.823351], moon: [-0.694186, 0.329408, -0.639997], phase: 45.51, waxing: true },
  { iso: '2025-03-15T09:00:00Z', sun: [0.682886, -0.036891, -0.729593], moon: [-0.535895, -0.060202, 0.842135], phase: 98.91, waxing: false },
  { iso: '2025-06-07T03:00:00Z', sun: [-0.644603, 0.386383, -0.659693], moon: [-0.067462, -0.246217, 0.966864], phase: 84.54, waxing: true },
  { iso: '2026-02-09T13:30:00Z', sun: [0.912934, -0.2533, 0.319985], moon: [-0.393073, -0.386982, 0.834109], phase: 49.82, waxing: false },
  { iso: '2028-06-04T08:15:00Z', sun: [0.524404, 0.382011, -0.760965], moon: [-0.912334, -0.318141, 0.257744], phase: 89.85, waxing: true },
  { iso: '2028-11-13T01:30:00Z', sun: [-0.84887, -0.308196, -0.429458], moon: [-0.266357, -0.100115, -0.958661], phase: 16.64, waxing: false },
  { iso: '2026-10-05T11:15:00Z', sun: [0.986922, -0.081775, -0.13892], moon: [0.561586, 0.349176, 0.750132], phase: 29.03, waxing: false },
  { iso: '2029-10-31T12:45:00Z', sun: [0.933165, -0.244668, 0.263328], moon: [0.008559, 0.183411, 0.982999], phase: 39.03, waxing: false },
  { iso: '2027-08-01T16:45:00Z', sun: [0.324425, 0.309777, 0.893749], moon: [0.15521, 0.367721, 0.916892], phase: 0.82, waxing: false },
  { iso: '2028-08-11T19:00:00Z', sun: [-0.235658, 0.259773, 0.936474], moon: [-0.737482, 0.280624, -0.614304], phase: 66.55, waxing: false },
  { iso: '2028-06-24T16:30:00Z', sun: [0.354499, 0.397065, 0.846564], moon: [0.718534, 0.340328, 0.606536], phase: 4.86, waxing: true },
  { iso: '2027-06-03T20:15:00Z', sun: [-0.525441, 0.379638, 0.761438], moon: [-0.694056, 0.418732, 0.585618], phase: 1.53, waxing: false },
];

const angleBetween = (a: { x: number; y: number; z: number }, b: number[]) => {
  const dot = a.x * b[0] + a.y * b[1] + a.z * b[2];
  return (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
};

test('the Sun stays within half a degree of the reference', () => {
  let worst = 0;
  for (const row of REFERENCE) worst = Math.max(worst, angleBetween(sunDirection(new Date(row.iso)), row.sun));
  console.log(`Sun: worst difference ${worst.toFixed(3)} degrees over ${REFERENCE.length} moments`);
  assert.ok(worst < 0.5, `worst difference ${worst}`);
});

test('the Moon stays within one degree of the reference', () => {
  let worst = 0;
  for (const row of REFERENCE) worst = Math.max(worst, angleBetween(moonDirection(new Date(row.iso)), row.moon));
  console.log(`Moon: worst difference ${worst.toFixed(3)} degrees over ${REFERENCE.length} moments`);
  assert.ok(worst < 1, `worst difference ${worst}`);
});

test('the lit part of the Moon and waxing or waning match the reference', () => {
  let worst = 0;
  for (const row of REFERENCE) {
    const light = moonLight(new Date(row.iso));
    worst = Math.max(worst, Math.abs(light.fraction * 100 - row.phase));
    if (row.phase > 3 && row.phase < 97) assert.equal(light.waxing, row.waxing, `waxing at ${row.iso}`);
  }
  console.log(`Moon light: worst difference ${worst.toFixed(2)} percentage points`);
  assert.ok(worst < 1.5, `worst difference ${worst}`);
});

test('the overhead point is where the direction vector says', () => {
  const sun = overheadPoint(sunDirection(new Date('2026-06-21T12:00:00Z')));
  assert.ok(Math.abs(sun.lat - 23.44) < 0.1, `latitude ${sun.lat}`);
  assert.ok(Math.abs(sun.lon) < 3, `longitude ${sun.lon}`);
  const dec = overheadPoint(sunDirection(new Date('2026-12-14T00:00:00Z')));
  assert.ok(Math.abs(dec.lat + 23.2) < 0.2 && Math.abs(dec.lon - 178.6) < 2, `${dec.lat} ${dec.lon}`);
});
