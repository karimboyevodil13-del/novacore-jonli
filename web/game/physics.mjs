/* Yarim realistik avtomobil fizikasi. Oldinga vektor = (sin h, cos h), o'ngga = (-cos h, sin h). */
const G = 9.81;
export const newBody = (x = 0, z = 0, h = 0) => ({ x, z, h, vx: 0, vz: 0, steer: 0, slip: 0, u: 0, accel: 0 });

/** input: {gas, brake, steer(-1 chap..1 o'ng), hand}; env: {mu, off, power}; spec: {hp, mass} */
export function step(b, input, env, spec, dt) {
  let fx = Math.sin(b.h), fz = Math.cos(b.h), u = b.vx * fx + b.vz * fz;
  const a0 = Math.abs(u), lim = env.mu * G * (env.off ? .62 : 1);
  // tezlik oshgani sari rul burchagi kamayadi
  const maxD = .58 / (1 + (a0 / 13) ** 1.5), want = input.steer * maxD;
  b.steer += (want - b.steer) * Math.min(1, dt * (input.steer ? 7 : 11));
  let r = u * Math.tan(b.steer) / 2.6; const rMax = (input.hand ? 1.9 : 1.12) * lim / Math.max(a0, 3);
  r = Math.max(-rMax, Math.min(rMax, r)); b.h -= r * dt;
  fx = Math.sin(b.h); fz = Math.cos(b.h);
  const rx = -fz, rz = fx;
  u = b.vx * fx + b.vz * fz; let v = b.vx * rx + b.vz * rz;
  // bo'ylama kuchlar
  let a = 0;
  const P = spec.hp * 745 * .82 * env.power;
  if (input.gas > 0) a += u < -.3 ? 8 : Math.min(P / Math.max(u, 4) / spec.mass, lim * .6) * input.gas;
  let stop = 0;
  if (input.brake > 0) { if (u > .4) stop += lim * .92 * input.brake; else if (u > -6) a -= 2.6 * input.brake * (env.power > 0 ? 1 : 0); }
  if (input.hand) stop += lim * .45;
  stop += .13 + (env.off ? 2.2 : 0) + (input.gas || input.brake ? 0 : .45);
  a -= .42 * u * Math.abs(u) / spec.mass;
  const u0 = u; u += a * dt;
  const ds = stop * dt; if (Math.abs(u) <= ds && !(input.gas && env.power > 0) && !(input.brake && u0 <= .4)) u = 0; else if (Math.abs(u) > ds) u -= Math.sign(u) * ds; else u = 0;
  // yon ishqalanish: tormoz bilan birga kamayadi (ishqalanish doirasi)
  const used = Math.min(1, Math.abs(u - u0) / dt / lim), grip = lim * (input.hand ? .38 : Math.max(.55, Math.sqrt(1 - used * used)));
  const dv = grip * dt; b.slip = Math.abs(v); v = Math.abs(v) <= dv ? 0 : v - Math.sign(v) * dv;
  b.accel = (u - u0) / dt; b.u = u;
  b.vx = fx * u + rx * v; b.vz = fz * u + rz * v;
  b.x += b.vx * dt; b.z += b.vz * dt;
  return b;
}

const hit = (b, nx, nz, depth, ovx = 0, ovz = 0) => {
  b.x += nx * depth; b.z += nz * depth;
  const vn = (b.vx - ovx) * nx + (b.vz - ovz) * nz; if (vn >= 0) return 0;
  b.vx -= nx * vn * 1.2; b.vz -= nz * vn * 1.2;
  b.u = b.vx * Math.sin(b.h) + b.vz * Math.cos(b.h); return -vn;
};
/** Mashina — uzunasiga 3 doira. Urilish tezligini (m/s) qaytaradi. */
export const OFFS = [-1.45, 0, 1.45], RAD = .88;
export function hitBox(b, o) { // o: {x,z,ux,uz,hw,hd} — (ux,uz) bino eni yo'nalishi
  let m = 0;
  for (const k of OFFS) {
    const px = b.x + Math.sin(b.h) * k - o.x, pz = b.z + Math.cos(b.h) * k - o.z;
    const lx = px * o.ux + pz * o.uz, lz = -px * o.uz + pz * o.ux;
    const qx = Math.max(-o.hw, Math.min(o.hw, lx)), qz = Math.max(-o.hd, Math.min(o.hd, lz));
    let dx = lx - qx, dz = lz - qz, d = Math.hypot(dx, dz), depth;
    if (d >= RAD) continue;
    if (d > 1e-6) { dx /= d; dz /= d; depth = RAD - d; }
    else { const ex = o.hw - Math.abs(lx), ez = o.hd - Math.abs(lz); if (ex < ez) { dx = Math.sign(lx) || 1; dz = 0; depth = ex + RAD; } else { dx = 0; dz = Math.sign(lz) || 1; depth = ez + RAD; } }
    m = Math.max(m, hit(b, dx * o.ux - dz * o.uz, dx * o.uz + dz * o.ux, depth));
  }
  return m;
}
export function hitCircle(b, x, z, r, ovx, ovz) {
  let m = 0;
  for (const k of OFFS) {
    const dx = b.x + Math.sin(b.h) * k - x, dz = b.z + Math.cos(b.h) * k - z, d = Math.hypot(dx, dz);
    if (d < r + RAD && d > 1e-6) m = Math.max(m, hit(b, dx / d, dz / d, r + RAD - d, ovx, ovz));
  }
  return m;
}
