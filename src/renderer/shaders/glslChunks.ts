/**
 * Shared GLSL snippets for stage volumetrics and HDR rolloff.
 * Included as string literals in ShaderMaterial sources (WebGL 1 / GLSL 100).
 */

export const GLSL_HASH_NOISE_FBM = `
float hash31(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

float fbm3(vec3 p) {
  float value = 0.0;
  float amplitude = 0.55;
  float frequency = 1.0;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise3(p * frequency);
    frequency *= 2.03;
    amplitude *= 0.5;
  }
  return value;
}
`;

export const GLSL_ROLLOFF = `
vec3 softRolloff(vec3 color, float knee) {
  float peak = max(max(color.r, color.g), color.b);
  float scale = peak / (peak + knee);
  return color * scale;
}
`;

export const GLSL_BEAM_PROFILE = `
float beamRadialProfile(float radial) {
  float core = exp(-radial * radial * 5.8);
  float edge = 1.0 - smoothstep(0.52, 0.98, radial);
  return core * edge;
}

float henyeyGreenstein(float cosTheta, float g) {
  float denom = 1.0 + g * g - 2.0 * g * cosTheta;
  return (1.0 - g * g) / pow(max(denom, 1e-3), 1.5);
}
`;