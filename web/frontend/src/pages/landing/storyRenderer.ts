import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// One point keeps its identity across every chapter, so scrolling backwards
// retraces the same path instead of starting a new transition.
export async function createStory(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
) {
  const response = await fetch("/anatomy/atlas.glb", { signal });
  if (!response.ok) throw new Error("Atlas unavailable");
  const { scene: atlas } = await new GLTFLoader().parseAsync(
    await response.arrayBuffer(),
    "",
  );
  const vertices: T.Vector3[] = [];
  atlas.updateMatrixWorld(true);
  atlas.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    const attribute = node.geometry.getAttribute("position");
    if (attribute)
      for (let i = 0; i < attribute.count; i += 3) {
        vertices.push(
          new T.Vector3()
            .fromBufferAttribute(attribute, i)
            .applyMatrix4(node.matrixWorld),
        );
      }
    node.geometry.dispose();
    for (const material of [].concat(node.material))
      (material as T.Material).dispose();
  });
  signal.throwIfAborted();
  const bounds = new T.Box3().setFromPoints(vertices);
  const center = bounds.getCenter(new T.Vector3());
  const height = bounds.max.y - bounds.min.y;
  if (!height) throw new Error("Empty atlas");
  const count = Math.min(vertices.length, 14000);
  const frames = Array.from({ length: 7 }, () => new Float32Array(count * 3));
  for (let i = 0; i < count; i++) {
    const { x, y, z } = vertices[Math.floor((i * vertices.length) / count)]
      .clone()
      .sub(center)
      .multiplyScalar(2.7 / height);
    const theta = i * 2.399963,
      band = i % 3,
      radius = 0.76 + band * 0.14;
    const lower = Math.max(0, -y);
    const hipShift = Math.max(0, 1 - Math.abs(y + 0.28)) * 0.38;
    const points = [
      [x, Math.round(y * 44) / 44, z * 0.32],
      [x, y, z],
      [
        x,
        y - 0.33 * Math.max(0, 1 - lower),
        z + hipShift - 0.24 * Math.min(1, lower),
      ],
      [
        radius * Math.cos(theta),
        radius * Math.sin(theta),
        0.09 * Math.sin(i * 0.7) + band * 0.1,
      ],
      [
        (i % 180) / 75 - 1.2,
        0.42 * Math.sin((i % 180) / 18 + band) + band * 0.3 - 0.3,
        0.28 * Math.cos(theta),
      ],
      [x * 0.72, y * 0.72, z * 0.72],
      [x, y, z],
    ];
    if (i % 3 === 0)
      points[5] = [
        1.18 * Math.cos(theta),
        0.57 * Math.sin(theta) + ((i / 3) % 3 - 1) * 0.33,
        0.4 * Math.sin(theta),
      ];
    points.forEach((point, j) => frames[j].set(point, i * 3));
  }
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34, 1, 0.1, 20);
  const geometry = new T.BufferGeometry();
  const pos = new T.BufferAttribute(frames[0].slice(), 3).setUsage(
    T.DynamicDrawUsage,
  );
  geometry.setAttribute("position", pos);
  const material = new T.PointsMaterial({
    size: 0.012,
    color: 0x67e8dc,
    transparent: true,
    opacity: 0.83,
    depthWrite: false,
  });
  const cloud = new T.Points(geometry, material);
  cloud.frustumCulled = false;
  scene.add(cloud);
  let width = 0,
    heightPx = 0;
  function draw(progress: number) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (w !== width || h !== heightPx) {
      width = w;
      heightPx = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    camera.position.z = Math.max(5.1, 4.7 / camera.aspect);
    const index = Math.min(5, Math.floor(progress)),
      fraction = progress - index;
    // Let each silhouette settle briefly before the next morph begins.
    const mix = T.MathUtils.smoothstep(fraction, 0.1, 0.9);
    const from = frames[index],
      to = frames[index + 1];
    for (let i = 0; i < pos.array.length; i++)
      pos.array[i] = from[i] + (to[i] - from[i]) * mix;
    pos.needsUpdate = true;
    cloud.rotation.y = 0.52 * Math.sin(progress * 1.4) + 0.22 * progress;
    if (progress > 2 && progress < 5)
      cloud.rotation.y *= 1 - Math.sin(((progress - 2) * Math.PI) / 3);
    // Turn back toward the visitor as the last full-body view settles.
    cloud.rotation.y *= 1 - T.MathUtils.smoothstep(progress, 5, 6);
    material.color.setHSL(0.48 + 0.045 * Math.sin(progress), 0.72, 0.67);
    renderer.render(scene, camera);
  }
  return {
    draw,
    dispose() {
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
