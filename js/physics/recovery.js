/** Área de arrasto (Cd·A, m²) dos dispositivos de recuperação abertos. */
export function recoveryCdA(c, parentDiameter = 0) {
  switch (c.type) {
    case 'parachute': return c.cd * (Math.PI / 4) * c.diameter ** 2;
    case 'streamer': {
      // Correlação simples: Cd ≈ 0,04·(L/W) limitado, referido a L·W
      const ar = c.stripLength / Math.max(1e-3, c.stripWidth);
      const cd = Math.min(0.6, 0.04 * ar) ;
      return cd * c.stripLength * c.stripWidth;
    }
    case 'rotor': {
      const R = rotorRadius(c, parentDiameter);
      return c.cdDescent * Math.PI * R * R;
    }
    default: return 0;
  }
}

/** Raio do disco do rotor com pás abertas no ângulo de abertura. */
export function rotorRadius(c, parentDiameter = 0) {
  const ang = ((c.deployAngle ?? 90) * Math.PI) / 180;
  return parentDiameter / 2 + c.bladeLength * Math.sin(ang);
}

/** Velocidade terminal de descida para massa m e CdA (nível do mar por padrão). */
export function terminalVelocity(m, CdA, rho = 1.225) {
  return CdA > 0 ? Math.sqrt((2 * m * 9.80665) / (rho * CdA)) : Infinity;
}
