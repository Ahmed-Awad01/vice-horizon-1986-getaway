/**
 * Procedural 1986 Miami golden-hour sunset sky dome using an inverted sphere and GLSL shader.
 * Blends warm peach-coral horizon -> dusty magenta mid-band -> twilight coastal blue zenith,
 * with a crisp retro-striped low solar disc and subtle glowing horizon cloud wisps.
 */
import * as THREE from 'three';
import { LIGHTING, SKY } from '../core/Constants.js';

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;

  void main() {
    vWorldDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uHorizonColor;
  uniform vec3 uMidColor;
  uniform vec3 uZenithColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uTime;

  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = max(dir.y, 0.0);

    // Three-stop golden-hour -> magenta-rose -> twilight-indigo gradient.
    vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, y));
    col = mix(col, uZenithColor, smoothstep(0.16, 0.72, y));

    // Soft sunset cloud bands drifting very gently across the sky.
    if (dir.y > 0.01) {
      vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.4 + vec2(uTime * 0.008, uTime * 0.003);
      float c = noise(cloudUv) * 0.6 + noise(cloudUv * 2.3 + 4.1) * 0.4;
      float cloudMask = smoothstep(0.48, 0.82, c) * smoothstep(0.02, 0.14, y) * (1.0 - smoothstep(0.42, 0.85, y));
      vec3 cloudTint = mix(uHorizonColor, uSunColor, 0.35) * 1.04;
      col = mix(col, cloudTint, cloudMask * 0.22);
    }

    // Restrained late-afternoon coastal sun + gentle atmospheric scatter.
    vec3 sunD = normalize(uSunDir);
    float sunDot = max(dot(dir, sunD), 0.0);
    float wideGlow = pow(sunDot, 10.0) * 0.16;
    float tightGlow = pow(sunDot, 72.0) * 0.30;
    col += uSunColor * (wideGlow + tightGlow) * smoothstep(-0.08, 0.08, dir.y);

    // Clean low solar disc without exaggerated neon glow.
    float discEdge = smoothstep(0.9970, 0.9978, sunDot);
    vec3 discCol = mix(vec3(0.98, 0.78, 0.62), vec3(1.0, 0.95, 0.86), clamp((dir.y - sunD.y + 0.05) * 8.0, 0.0, 1.0));
    col = mix(col, discCol * 1.08, discEdge * smoothstep(-0.02, 0.02, dir.y));

    gl_FragColor = vec4(col, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSky(scene, sunDir) {
  const geometry = new THREE.SphereGeometry(SKY.domeRadius, 36, 24);
  const resolvedSunDir = sunDir
    ? sunDir.clone().normalize()
    : new THREE.Vector3(LIGHTING.sunDirection.x, LIGHTING.sunDirection.y, LIGHTING.sunDirection.z).normalize();

  const material = new THREE.ShaderMaterial({
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    uniforms: {
      uHorizonColor: { value: new THREE.Color(SKY.horizon) },
      uMidColor: { value: new THREE.Color(SKY.midSunset) },
      uZenithColor: { value: new THREE.Color(SKY.zenith) },
      uSunColor: { value: new THREE.Color(LIGHTING.sunColor) },
      uSunDir: { value: resolvedSunDir },
      uTime: { value: 0 }
    },
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    toneMapped: true
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'SkyDome';
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;

  scene.add(mesh);

  return {
    mesh,
    update(cameraPosition, dt = 0) {
      mesh.position.copy(cameraPosition);
      material.uniforms.uTime.value += dt;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      scene.remove(mesh);
    }
  };
}
