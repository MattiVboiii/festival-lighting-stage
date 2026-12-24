import * as THREE from "three";

export const SKIP_SCENE_DEPTH = "skipSceneDepth";

export const sceneDepthUniforms = {
  uDepthTexture: { value: null as THREE.Texture | null },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uInverseProjection: { value: new THREE.Matrix4() },
  uInverseView: { value: new THREE.Matrix4() },
  uHasDepth: { value: 0 },
};

export const SCENE_DEPTH_GLSL = `
uniform sampler2D uDepthTexture;
uniform vec2 uResolution;
uniform mat4 uInverseProjection;
uniform mat4 uInverseView;
uniform float uHasDepth;

float unpackSceneDepth(vec4 packedDepth) {
  const vec4 factors = vec4(
    255.0 / 256.0,
    255.0 / 65536.0,
    255.0 / 16777216.0,
    1.0 / 16777216.0
  );
  return dot(packedDepth, factors);
}

float sceneHitDistance() {
  if (uHasDepth < 0.5) {
    return 1e5;
  }

  vec2 uv = gl_FragCoord.xy / max(uResolution, vec2(1.0));
  float depth = unpackSceneDepth(texture2D(uDepthTexture, uv));
  if (depth >= 0.99999) {
    return 1e5;
  }

  vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 viewPos = uInverseProjection * clip;
  viewPos /= max(viewPos.w, 1e-6);
  vec4 worldPos = uInverseView * viewPos;
  return length(worldPos.xyz / max(worldPos.w, 1e-6) - cameraPosition);
}
`;

const hiddenObjects: THREE.Object3D[] = [];
const hiddenVisibility: boolean[] = [];
const drawingBufferSize = new THREE.Vector2();
const previousClearColor = new THREE.Color();

export function createSceneDepthTarget(
  width = 1,
  height = 1,
): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: true,
    stencilBuffer: false,
  });
  target.texture.generateMipmaps = false;
  target.texture.colorSpace = THREE.NoColorSpace;
  return target;
}

function shouldSkipSceneDepth(object: THREE.Object3D): boolean {
  return (
    object.userData[SKIP_SCENE_DEPTH] === true ||
    object instanceof THREE.Line ||
    object instanceof THREE.Points
  );
}

export function captureSceneDepth(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  target: THREE.WebGLRenderTarget,
  depthMaterial: THREE.Material,
): void {
  renderer.getDrawingBufferSize(drawingBufferSize);
  const width = Math.max(1, Math.round(drawingBufferSize.x));
  const height = Math.max(1, Math.round(drawingBufferSize.y));
  const depthWidth = Math.max(1, Math.round(width * 0.5));
  const depthHeight = Math.max(1, Math.round(height * 0.5));
  if (target.width !== depthWidth || target.height !== depthHeight) {
    target.setSize(depthWidth, depthHeight);
  }

  hiddenObjects.length = 0;
  hiddenVisibility.length = 0;
  scene.traverse((object) => {
    if (!object.visible || !shouldSkipSceneDepth(object)) {
      return;
    }
    hiddenObjects.push(object);
    hiddenVisibility.push(object.visible);
    object.visible = false;
  });

  const previousTarget = renderer.getRenderTarget();
  const previousOverride = scene.overrideMaterial;
  const previousAutoClear = renderer.autoClear;
  const previousShadowUpdate = renderer.shadowMap.needsUpdate;
  const previousClearAlpha = renderer.getClearAlpha();
  renderer.getClearColor(previousClearColor);

  scene.overrideMaterial = depthMaterial;
  renderer.autoClear = true;
  renderer.shadowMap.needsUpdate = false;
  renderer.setClearColor(0xffffff, 1);
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.setRenderTarget(previousTarget);
  renderer.setClearColor(previousClearColor, previousClearAlpha);
  renderer.autoClear = previousAutoClear;
  renderer.shadowMap.needsUpdate = previousShadowUpdate;
  scene.overrideMaterial = previousOverride;

  for (let index = 0; index < hiddenObjects.length; index += 1) {
    hiddenObjects[index].visible = hiddenVisibility[index];
  }

  camera.updateMatrixWorld();
  sceneDepthUniforms.uDepthTexture.value = target.texture;
  sceneDepthUniforms.uResolution.value.set(width, height);
  sceneDepthUniforms.uInverseProjection.value.copy(
    camera.projectionMatrixInverse,
  );
  sceneDepthUniforms.uInverseView.value.copy(camera.matrixWorld);
  sceneDepthUniforms.uHasDepth.value = 1;
}
