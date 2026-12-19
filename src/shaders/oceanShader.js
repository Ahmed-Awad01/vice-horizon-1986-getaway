/**
 * Custom GLSL vertex/fragment shaders for the animated 1986 Miami coastal ocean.
 * Combines 6 layered directional wave swells with analytical partial-derivative normals,
 * animated shoreline surf/foam, Schlick Fresnel sunset sky reflection, Blinn-Phong solar
 * shimmer path, and seamless FogExp2 horizon fade.
 */
import * as THREE from 'three';
import { COAST, LIGHTING, OCEAN, SKY } from '../core/Constants.js';

export const OCEAN_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uShorelineX;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vWaveHeight;

  void addWave(vec2 xz, vec2 dir, float freq, float amp, float speed, float time, inout float h, inout vec2 grad) {
    float phase = dot(xz, dir) * freq + time * speed;
    float s = sin(phase);
    // Slightly sharper crests via gentle trochoid bias (1 + 0.18*s).
    h += s * amp + 0.18 * amp * s * s;
    float d = cos(phase) * amp * freq * (1.0 + 0.36 * s);
    grad += dir * d;
  }

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);

    // Damp wave height smoothly right at the beach waterline so sand and water meet cleanly.
    float shoreBlend = smoothstep(uShorelineX - 2.0, uShorelineX + 18.0, worldPos.x);

    float h = 0.0;
    vec2 grad = vec2(0.0);

    addWave(worldPos.xz, normalize(vec2(-0.88, 0.47)), 0.28, 0.18 * shoreBlend, 1.25, uTime, h, grad);
    addWave(worldPos.xz, normalize(vec2(-0.62, -0.78)), 0.48, 0.11 * shoreBlend, 1.75, uTime, h, grad);
    addWave(worldPos.xz, normalize(vec2(-0.94, -0.34)), 0.85, 0.06 * shoreBlend, 2.25, uTime, h, grad);
    addWave(worldPos.xz, normalize(vec2(-0.35, 0.94)), 1.32, 0.032 * shoreBlend, 2.75, uTime, h, grad);
    addWave(worldPos.xz, normalize(vec2(-0.76, 0.65)), 2.10, 0.015 * shoreBlend, 3.40, uTime, h, grad);
    addWave(worldPos.xz, normalize(vec2(0.25, -0.96)), 2.85, 0.009 * shoreBlend, 3.90, uTime, h, grad);

    worldPos.y += h;
    vWaveHeight = h;
    vWorldNormal = normalize(vec3(-grad.x, 1.0, -grad.y));
    vWorldPos = worldPos.xyz;

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFoamColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uMidColor;
  uniform vec3 uZenithColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uShorelineX;
  uniform float uFogDensity;
  uniform float uFresnelBias;
  uniform float uFresnelPower;
  uniform float uSunSpecStrength;
  uniform float uSunShininess;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vWaveHeight;

  void main() {
    vec3 N = normalize(vWorldNormal);
    // Subtle micro-ripple normal perturbation in fragment space for crisp sparkling ocean glints.
    float rx = sin(vWorldPos.x * 1.9 + uTime * 2.1) * cos(vWorldPos.z * 1.4 - uTime * 1.6);
    float rz = cos(vWorldPos.x * 1.3 - uTime * 1.8) * sin(vWorldPos.z * 2.2 + uTime * 2.4);
    N = normalize(N + vec3(rx, 0.0, rz) * 0.045);

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    // Schlick Fresnel reflection.
    float cosTheta = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = uFresnelBias + (1.0 - uFresnelBias) * pow(1.0 - cosTheta, uFresnelPower);

    // Shallow turquoise -> deep coastal teal gradient.
    float shoreDist = max(0.0, vWorldPos.x - uShorelineX);
    float depthFactor = smoothstep(0.0, 82.0, shoreDist);
    vec3 waterCol = mix(uShallowColor, uDeepColor, depthFactor);

    // Three-stop sunset sky reflection.
    vec3 R = reflect(-V, N);
    vec3 skyReflect = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.25, max(R.y, 0.0)));
    skyReflect = mix(skyReflect, uZenithColor, smoothstep(0.18, 0.65, max(R.y, 0.0)));

    // Blinn-Phong specular shimmer + wider sunset reflection trail.
    vec3 H = normalize(L + V);
    float ndh = max(dot(N, H), 0.0);
    float specSharp = pow(ndh, uSunShininess) * uSunSpecStrength;
    float specWide = pow(ndh, 22.0) * 0.08;

    vec3 col = mix(waterCol, skyReflect, clamp(fresnel, 0.0, 0.90)) + uSunColor * (specSharp + specWide);

    // Animated shoreline surf foam ribbons lapping gently near x = uShorelineX.
    float surfWave = sin(shoreDist * 0.72 - uTime * 2.4 + sin(vWorldPos.z * 0.12) * 2.2);
    float foamZone = (1.0 - smoothstep(0.0, 14.0, shoreDist));
    float surfBand = smoothstep(0.55, 0.92, surfWave) * foamZone * 0.68;
    float edgeFoam = (1.0 - smoothstep(0.0, 3.2, shoreDist)) * 0.55;
    float crestFoam = smoothstep(0.24, 0.34, vWaveHeight) * 0.18;
    float foam = clamp(surfBand + edgeFoam + crestFoam, 0.0, 0.82);
    col = mix(col, uFoamColor, foam);

    // Match Three.js FogExp2 distance attenuation cleanly into horizon.
    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    col = mix(col, uHorizonColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createOceanUniforms(sunDir) {
  const resolvedSunDir = sunDir
    ? sunDir.clone().normalize()
    : new THREE.Vector3(LIGHTING.sunDirection.x, LIGHTING.sunDirection.y, LIGHTING.sunDirection.z).normalize();

  return {
    uTime: { value: 0 },
    uShorelineX: { value: COAST.shorelineX },
    uDeepColor: { value: new THREE.Color(OCEAN.deepColor) },
    uShallowColor: { value: new THREE.Color(OCEAN.shallowColor) },
    uFoamColor: { value: new THREE.Color(OCEAN.foamColor) },
    uHorizonColor: { value: new THREE.Color(SKY.horizon) },
    uMidColor: { value: new THREE.Color(SKY.midSunset) },
    uZenithColor: { value: new THREE.Color(SKY.zenith) },
    uSunColor: { value: new THREE.Color(LIGHTING.sunColor) },
    uSunDir: { value: resolvedSunDir },
    uFogDensity: { value: SKY.fogDensity },
    uFresnelBias: { value: OCEAN.fresnelBias },
    uFresnelPower: { value: OCEAN.fresnelPower },
    uSunSpecStrength: { value: OCEAN.sunSpecularStrength },
    uSunShininess: { value: OCEAN.sunShininess }
  };
}
