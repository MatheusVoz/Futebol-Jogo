// Esqueleto dos jogadores (pose A, olhando para +Z, esquerda do jogador = +X).
// Usado pelo gerador de malhas (tools/gen_models.mjs) e pelo jogo.
export const ARM_ANGLE = 38 * Math.PI / 180;        // ângulo do braço em relação à vertical
export const ARM_DIR_L = [Math.sin(ARM_ANGLE), -Math.cos(ARM_ANGLE), 0];
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const mx = (p) => [-p[0], p[1], p[2]];

const SH_L = [0.185, 1.425, -0.01];
const EL_L = add(SH_L, ARM_DIR_L, 0.285);
const WR_L = add(EL_L, ARM_DIR_L, 0.255);
const HIP_L = [0.092, 0.93, 0.0];
const KNEE_L = [0.1, 0.505, 0.012];
const ANK_L = [0.108, 0.085, -0.015];

// Posições absolutas das juntas na pose de ligação.
export const JOINTS = {
  hips: [0, 0.97, 0],
  spine: [0, 1.07, 0],
  chest: [0, 1.24, 0],
  neck: [0, 1.47, -0.012],
  head: [0, 1.585, 0.0],
  shoulderL: [0.035, 1.43, -0.01], upperArmL: SH_L, foreArmL: EL_L, handL: WR_L,
  shoulderR: mx([0.035, 1.43, -0.01]), upperArmR: mx(SH_L), foreArmR: mx(EL_L), handR: mx(WR_L),
  upperLegL: HIP_L, lowerLegL: KNEE_L, footL: ANK_L,
  upperLegR: mx(HIP_L), lowerLegR: mx(KNEE_L), footR: mx(ANK_L),
};
export const PARENT = {
  hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
  shoulderL: 'chest', upperArmL: 'shoulderL', foreArmL: 'upperArmL', handL: 'foreArmL',
  shoulderR: 'chest', upperArmR: 'shoulderR', foreArmR: 'upperArmR', handR: 'foreArmR',
  upperLegL: 'hips', lowerLegL: 'upperLegL', footL: 'lowerLegL',
  upperLegR: 'hips', lowerLegR: 'upperLegR', footR: 'lowerLegR',
};
export const BONES = Object.keys(JOINTS);
export const BONE_INDEX = Object.fromEntries(BONES.map((b, i) => [b, i]));

// Posições úteis para o gerador.
export const KEY = { SH_L, EL_L, WR_L, HIP_L, KNEE_L, ANK_L };
// Olhos (relativos ao mundo, pose de ligação): centro e raio do globo ocular.
export const EYE_L = [0.034, 1.692, 0.0775];
export const EYE_R = [-0.034, 1.692, 0.0775];
export const EYE_RADIUS = 0.0118;

// Planos de corte das roupas (lado esquerdo; o direito é espelhado em X).
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const THIGH_DIR_L = norm(sub(KNEE_L, HIP_L));
export const SHIN_DIR_L = norm(sub(ANK_L, KNEE_L));
export const SLEEVE_CUT_L = add(SH_L, ARM_DIR_L, 0.165);
export const SHORTS_CUT_L = add(HIP_L, THIGH_DIR_L, 0.235);
export const SOCK_TOP_L = add(KNEE_L, SHIN_DIR_L, 0.075);
export const COLLAR = { a: [0, 1.40, -0.03], b: [0, 1.62, 0.0], r: 0.066 };

// Regiões de material pintadas no shader.
export const REGION = { skin: 0, hands: 1, shirt: 2, shorts: 4, socks: 6, boots: 8, sole: 9 };
