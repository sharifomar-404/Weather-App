/*
  Moon rise and set times, and moon phase.

  The formulas are adapted from SunCalc (https://github.com/mourner/suncalc)
  Copyright (c) 2014, Vladimir Agafonkin. All rights reserved.
  Redistribution and use in source and binary forms, with or without modification,
  are permitted provided that the following conditions are met:
  1. Redistributions of source code must retain the above copyright notice,
     this list of conditions and the following disclaimer.
  2. Redistributions in binary form must reproduce the above copyright notice,
     this list of conditions and the following disclaimer in the documentation
     and/or other materials provided with the distribution.
  THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
  AND ANY EXPRESS OR IMPLIED WARRANTIES ARE DISCLAIMED.
*/

const Moon = (() => {
  const rad = Math.PI / 180;
  const dayMs = 86400000;
  const J1970 = 2440588;
  const J2000 = 2451545;
  const obliquity = rad * 23.4397;
  const horizon = rad * 0.133;
  const stepMs = 10 * 60 * 1000;

  function toDays(date) {
    return date.valueOf() / dayMs - 0.5 + J1970 - J2000;
  }

  function rightAscension(l, b) {
    return Math.atan2(
      Math.sin(l) * Math.cos(obliquity) - Math.tan(b) * Math.sin(obliquity),
      Math.cos(l)
    );
  }

  function declination(l, b) {
    return Math.asin(
      Math.sin(b) * Math.cos(obliquity) + Math.cos(b) * Math.sin(obliquity) * Math.sin(l)
    );
  }

  function siderealTime(d, lw) {
    return rad * (280.16 + 360.9856235 * d) - lw;
  }

  function altitude(H, phi, dec) {
    return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  }

  function refraction(h) {
    const angle = h < 0 ? 0 : h;
    return 0.0002967 / Math.tan(angle + 0.00312536 / (angle + 0.08901179));
  }

  function sunCoords(d) {
    const M = rad * (357.5291 + 0.98560028 * d);
    const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
    const L = M + C + rad * 102.9372 + Math.PI;

    return { dec: declination(L, 0), ra: rightAscension(L, 0) };
  }

  function moonCoords(d) {
    const L = rad * (218.316 + 13.176396 * d);
    const M = rad * (134.963 + 13.064993 * d);
    const F = rad * (93.272 + 13.22935 * d);

    const l = L + rad * 6.289 * Math.sin(M);
    const b = rad * 5.128 * Math.sin(F);
    const dist = 385001 - 20905 * Math.cos(M);

    return { ra: rightAscension(l, b), dec: declination(l, b), dist: dist };
  }

  function moonAltitude(date, lat, lng) {
    const d = toDays(date);
    const c = moonCoords(d);
    const H = siderealTime(d, rad * -lng) - c.ra;
    const h = altitude(H, rad * lat, c.dec);

    return h + refraction(h) - horizon;
  }

  // Walks in 10-minute steps (forward, or backward when direction is -1)
  // and returns the first time the moon crosses the horizon the wanted way.
  function findCrossing(start, hours, lat, lng, rising, direction = 1) {
    const step = stepMs * direction;
    const end = start.getTime() + hours * 3600000 * direction;
    let prevTime = start.getTime();
    let prev = moonAltitude(start, lat, lng);

    for (let time = prevTime + step; direction > 0 ? time <= end : time >= end; time += step) {
      const now = moonAltitude(new Date(time), lat, lng);
      const before = direction > 0 ? prev : now;
      const after = direction > 0 ? now : prev;
      const crossed = rising ? before < 0 && after >= 0 : before >= 0 && after < 0;

      if (crossed) {
        const beforeTime = direction > 0 ? prevTime : time;
        return new Date(beforeTime + stepMs * (-before / (after - before)));
      }

      prevTime = time;
      prev = now;
    }

    return null;
  }

  // Returns the moon's current or next trip across the sky:
  // if it's up now, when it rose and when it will set;
  // if it's down now, when it will next rise and then set.
  function getTimes(now, lat, lng) {
    const isUp = moonAltitude(now, lat, lng) >= 0;
    const rise = isUp
      ? findCrossing(now, 30, lat, lng, true, -1)
      : findCrossing(now, 30, lat, lng, true);
    const set = rise ? findCrossing(rise, 30, lat, lng, false) : null;

    return { rise: rise, set: set };
  }

  function getIllumination(date) {
    const d = toDays(date);
    const s = sunCoords(d);
    const m = moonCoords(d);
    const sunDistance = 149598000;

    const phi = Math.acos(
      Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra)
    );
    const inc = Math.atan2(sunDistance * Math.sin(phi), m.dist - sunDistance * Math.cos(phi));
    const angle = Math.atan2(
      Math.cos(s.dec) * Math.sin(s.ra - m.ra),
      Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra)
    );

    return {
      fraction: (1 + Math.cos(inc)) / 2,
      phase: 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / Math.PI
    };
  }

  return { getTimes: getTimes, getIllumination: getIllumination };
})();