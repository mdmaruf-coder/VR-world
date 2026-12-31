// Shared mathematical terrain & clearing definition (matching GLSL exactly)
// Ensures the player walks seamlessly over the exact undulating hills while
// infinite tulips, grass, wildflowers, the giant tree, and letterbox sit firmly rooted.

export const CLEARING_RADIUS = 8.4; // Grass & wildflower patch under the giant tree

export function getTerrainHeight(x, z) {
  // Very gentle rolling Dutch-meadow swells so tulips stretch visually forever
  const broad =
    Math.sin(x * 0.018) * Math.cos(z * 0.016) * 1.45 +
    Math.sin((x + z) * 0.011 + 1.2) * 0.85 +
    Math.cos(x * 0.037 - z * 0.029) * 0.28;

  // Flatten slightly around (0, 0) spawn mound with a subtle natural rise under the giant tree
  const distSq = x * x + z * z;
  const clearingBlend = 1 - Math.exp(-distSq / (15.5 * 15.5));
  const treeMound = Math.exp(-distSq / (6.8 * 6.8)) * 0.38;

  return broad * clearingBlend + treeMound;
}

// Same exact formula in GLSL for vertex shaders (tulip field, terrain carpet, grass)
export const TERRAIN_GLSL = /* glsl */ `
float getTerrainHeight(vec2 p) {
  float broad =
    sin(p.x * 0.018) * cos(p.y * 0.016) * 1.45 +
    sin((p.x + p.y) * 0.011 + 1.2) * 0.85 +
    cos(p.x * 0.037 - p.y * 0.029) * 0.28;
  float distSq = dot(p, p);
  float clearingBlend = 1.0 - exp(-distSq / (15.5 * 15.5));
  float treeMound = exp(-distSq / (6.8 * 6.8)) * 0.38;
  return broad * clearingBlend + treeMound;
}

// 2D hash & smooth value noise for organic tulip color bands
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Rich infinite tulip field palette inspired by IMG_2106 & IMG_2107
// Sweeping ribbons of blush pink, coral peach, cream, rose, crimson, gold, plum, violet, and white
vec3 sampleTulipColor(vec2 worldPos, float flowerSeed) {
  float warp = (vnoise(worldPos * 0.014) - 0.5) * 18.0 + sin(worldPos.y * 0.021) * 7.5;
  // Slightly angled endless Dutch garden bands with gentle organic wave
  float bandCoord = (worldPos.x * 0.88 + worldPos.y * 0.47 + warp) * 0.095;
  float stripe = floor(bandCoord);
  float bandRand = hash21(vec2(stripe * 1.37, 7.19));

  // Palette colors (in sRGB-like balanced hues for ACES tone mapping)
  vec3 blushPink   = vec3(0.95, 0.58, 0.68);
  vec3 softPeach   = vec3(0.96, 0.66, 0.52);
  vec3 creamYellow = vec3(0.98, 0.91, 0.72);
  vec3 deepRose    = vec3(0.84, 0.25, 0.45);
  vec3 crimsonRed  = vec3(0.76, 0.12, 0.22);
  vec3 coralOrange = vec3(0.94, 0.42, 0.20);
  vec3 richPlum    = vec3(0.49, 0.19, 0.44);
  vec3 magenta     = vec3(0.78, 0.19, 0.52);
  vec3 softWhite   = vec3(0.97, 0.93, 0.94);
  vec3 warmGold    = vec3(0.96, 0.74, 0.22);

  // Pick harmonious primary & occasional accent color per ribbon
  vec3 baseCol;
  if (bandRand < 0.13) baseCol = blushPink;
  else if (bandRand < 0.25) baseCol = softPeach;
  else if (bandRand < 0.35) baseCol = creamYellow;
  else if (bandRand < 0.47) baseCol = deepRose;
  else if (bandRand < 0.57) baseCol = crimsonRed;
  else if (bandRand < 0.67) baseCol = coralOrange;
  else if (bandRand < 0.77) baseCol = magenta;
  else if (bandRand < 0.85) baseCol = richPlum;
  else if (bandRand < 0.93) baseCol = warmGold;
  else baseCol = softWhite;

  // Natural painter's scatter within the band (like IMG_2106)
  float mixPick = fract(flowerSeed * 3.17 + vnoise(worldPos * 0.22));
  if (mixPick > 0.78) {
    baseCol = mix(baseCol, blushPink, 0.55);
  } else if (mixPick < 0.14) {
    baseCol = mix(baseCol, creamYellow, 0.48);
  } else if (mixPick > 0.52 && mixPick < 0.60) {
    baseCol = mix(baseCol, softPeach, 0.42);
  }

  // Per-flower subtle brightness/warmth variation
  float shade = 0.84 + flowerSeed * 0.32;
  return baseCol * shade;
}
`;
