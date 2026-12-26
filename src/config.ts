/** Alle Stellwerte an einem Ort. Längen in Metern, Zeiten in Sekunden, Tempo in m/s. */
export const CFG = {
  session: { duration: 120, countdown: 3, maxStep: 0.1, controllerTimeout: 2, resultLock: 2 },

  calibration: { holdTime: 1, minHeadHeight: 0.9 },

  arena: { radius: 0.8, holeDistance: 2.5, holeHeight: 1.2 },

  punch: {
    minSpeed: 1.5,
    /** Schneller bewegt sich keine Faust: darüber ist es ein Trackingsprung. */
    maxSpeed: 15,
    peakWindow: 0.1,
    gloveRadius: 0.1,
    viperRadius: 0.13,
  },

  viper: {
    telegraph: 0.8,
    /** Seitlicher Versatz des Ziels zum Kopf. */
    aimSide: 0.15,
    /** Zielhöhe als Anteil der aktuellen Kopfhöhe. */
    aimLow: 0.78,
    aimHigh: 0.98,
    /** So weit vor dem Kopf endet der Flug mit dem Biss. */
    biteGap: 0.2,
  },

  spawn: {
    firstDelay: 0.5,
    intervalStart: 1.8,
    intervalEnd: 0.9,
    flightStart: 1.1,
    flightEnd: 0.75,
    maxBearing: (35 * Math.PI) / 180,
    doubleFrom: 60,
    doubleChance: 0.25,
    doubleGap: 0.25,
  },

  score: { hit: 100, bite: 50, comboStep: 10, maxMultiplier: 4 },
};
