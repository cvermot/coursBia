(function (root) {
  const MAX_PATH_ANGLE = 35;
  const MAX_BANK_ANGLE = 70;
  const REFERENCE_AXIAL_FORCE = 0.25;

  function verifierAngle(angle, maximum, nom) {
    if (!Number.isFinite(angle) || Math.abs(angle) > maximum) {
      throw new RangeError(`${nom} must be between -${maximum} and ${maximum} degrees`);
    }
    return (angle * Math.PI) / 180;
  }

  function forcesTrajectoire(angle) {
    const radians = verifierAngle(angle, MAX_PATH_ANGLE, "Path angle");
    const sin = Math.sin(radians);
    const portance = Math.cos(radians);
    const trainee = REFERENCE_AXIAL_FORCE + Math.max(0, -sin);
    const poussee = REFERENCE_AXIAL_FORCE + Math.max(0, sin);
    return {
      angleSigne: angle,
      poids: 1,
      portance,
      poidsNormal: portance,
      poidsLongitudinal: Math.abs(sin),
      poussee,
      trainee,
    };
  }

  function forcesPlane(angle) {
    const radians = verifierAngle(angle, MAX_PATH_ANGLE, "Glide angle");
    if (angle >= 0) {
      throw new RangeError("A steady unpowered glide requires a negative flight-path angle");
    }
    const portance = Math.cos(radians);
    const trainee = -Math.sin(radians);
    return {
      angleSigne: angle,
      poids: 1,
      portance,
      poidsNormal: portance,
      poidsLongitudinal: trainee,
      poussee: 0,
      trainee,
      finesse: portance / trainee,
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
    forcesPlane,
    forcesVirage,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.ForcesVol = API;
})(typeof window !== "undefined" ? window : globalThis);
