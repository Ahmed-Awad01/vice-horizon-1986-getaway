/**
 * Restrained GLSL shader for briefcase pickup columns and the Marina Extraction Zone.
 * Produces a soft upward-fading vertical shimmer with grazing-angle edge softening.
 */
import * as THREE from 'three';

export const BEACON_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const BEACON_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 N = normalize(vWorldNormal);

    // Soften cylinder silhouette edges so columns blend smoothly against buildings and sky.
    float edgeFade = pow(abs(dot(N, V)), 0.85);

    // Grounded vertical falloff: strongest near the street/plaza, fading cleanly upward.
    float heightFade = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.65);

    // Subtle rising shimmer bands without harsh flashing.
    float shimmer = 0.78 + 0.22 * sin(vUv.y * 16.0 - uTime * 2.4 + vUv.x * 6.28318);

    float alpha = uOpacity * edgeFade * heightFade * shimmer;
    gl_FragColor = vec4(uColor, alpha);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createBeaconMaterial(hexColor, opacity = 0.26) {
  return new THREE.ShaderMaterial({
    vertexShader: BEACON_VERTEX_SHADER,
    fragmentShader: BEACON_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(hexColor) },
      uOpacity: { value: opacity }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: true
  });
}
