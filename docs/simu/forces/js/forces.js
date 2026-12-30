(function (root) {
  const MAX_PATH_ANGLE = 35;
  const MAX_BANK_ANGLE = 70;
  const REFERENCE_AXIAL_FORCE = 0.25;

  function verifierAngle(angle, maximum, nom) {
    if (!Number.isFinite(angle) || angle < 0 || angle > maximum) {
      throw new RangeError(`${nom} must be between 0 and ${maximum} degrees`);
    }
    return (angle * Math.PI) / 180;
  }

  function forcesTrajectoire(angle, mode) {
    const radians = verifierAngle(angle, MAX_PATH_ANGLE, "Path angle");
    if (mode !== "montee" && mode !== "descente") {
      throw new RangeError("Mode must be montee or descente");
    }
    const sin = Math.sin(radians);
    const portance = Math.cos(radians);
    const trainee = mode === "montee" ? REFERENCE_AXIAL_FORCE : REFERENCE_AXIAL_FORCE + sin;
    const poussee = mode === "montee" ? trainee + sin : REFERENCE_AXIAL_FORCE;
    return {
      angleSigne: mode === "montee" ? angle : -angle,
      poids: 1,
      portance,
      poidsNormal: portance,
      poidsLongitudinal: sin,
      poussee,
      trainee,
    };
  }

  function forcesVirage(inclinaison) {
    const radians = verifierAngle(inclinaison, MAX_BANK_ANGLE, "Bank angle");
    const verticale = 1;
    const centripete = Math.tan(radians);
    const portance = 1 / Math.cos(radians);
    return {
      inclinaison,
      poids: 1,
      portance,
      verticale,
      centripete,
      facteurCharge: portance,
    };
  }

  const API = {
    MAX_PATH_ANGLE,
    MAX_BANK_ANGLE,
    REFERENCE_AXIAL_FORCE,
    forcesTrajectoire,
    forcesVirage,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.ForcesVol = API;
})(typeof window !== "undefined" ? window : globalThis);
