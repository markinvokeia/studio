// Escena 3D del visor (three.js). No guarda estado clínico: dibuja lo que le pasa el componente.
// Todo vive en el espacio del paciente del CBCT (LPS, mm); cada malla lleva su matriz 4x4.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { VolumeRenderShader1 } from 'three/examples/jsm/shaders/VolumeShader.js';

import type { Glyph } from '@/lib/dental3d/clinical-paint';
import type { Mat4 } from '@/lib/dental3d/math';
import type { Vec3 } from '@/lib/dental3d/types';
import type { VolumeData } from '@/lib/dental3d/volume';

export interface MeshLayer {
  id: string;
  color: string;
  opacity: number;
  visible: boolean;
  matrix: Mat4;
}

export type VolumeStyle = 'mip' | 'iso';

export interface ScenePick {
  id: string;
  world: Vec3;
  local: Vec3;
  /** Triángulo tocado de la malla (la geometría no es indexada) */
  triangle: number;
  /** Se tocó el número de un diente, no una malla */
  fdi: number | null;
}

/** sRGB (0–255) → lineal, el espacio en el que three.js mezcla los colores por vértice. */
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => new THREE.Color().setRGB(i / 255, 0, 0, THREE.SRGBColorSpace).r);

/** Lo que va por dentro de la raíz se ve a través del modelo: solo se dibuja en los dientes que se miran de frente. */
const ROOT_FACING = 0.35;

const toMatrix4 = (m: Mat4) => new THREE.Matrix4().set(...(m as [
  number, number, number, number, number, number, number, number,
  number, number, number, number, number, number, number, number,
]));

/** Hallazgo sobre la imagen, en LPS */
export interface FindingSphere {
  id: string;
  position: Vec3;
  radius: number;
  color: string;
  opacity: number;
  pending: boolean;
  active: boolean;
}

export class Dental3dScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private meshes = new Map<string, THREE.Mesh>();
  private volumeMesh: THREE.Mesh | null = null;
  private markers = new THREE.Group();
  private crosshair = new THREE.Group();
  private findings = new THREE.Group();
  private glyphs = new THREE.Group();
  private glyphCache: { geometries: THREE.BufferGeometry[]; materials: Map<string, THREE.Material>; textures: THREE.Texture[] } =
    { geometries: [], materials: new Map(), textures: [] };
  private raycaster = new THREE.Raycaster();
  private frame = 0;
  private resizeObserver: ResizeObserver;
  private disposed = false;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x0b0f14);
    container.appendChild(this.renderer.domElement);
    // Sin tamaño CSS, el canvas se muestra a su tamaño en píxeles físicos (el doble en pantallas Retina)
    // y se sale de su recuadro: queda descentrado y tapado por las otras vistas.
    Object.assign(this.renderer.domElement.style, { display: 'block', width: '100%', height: '100%' });
    this.camera = new THREE.PerspectiveCamera(35, 1, 0.5, 5000);
    this.camera.up.set(0, 0, 1); // LPS: +Z es craneal
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.addEventListener('change', () => this.requestRender());
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.4));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(0, -1, 1);
    this.camera.add(key);
    this.scene.add(this.camera, this.markers, this.crosshair, this.glyphs, this.findings);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  dispose(): void {
    this.disposed = true;
    this.clearGlyphs();
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  requestRender(): void {
    if (this.disposed || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (this.controls.update()) this.requestRender();
      this.updateFacing();
      this.declutterLabels();
      this.renderer.render(this.scene, this.camera);
    });
  }

  setBackground(color: string): void {
    this.renderer.setClearColor(color);
    this.requestRender();
  }

  // ------------------------------------------------------------------ volumen

  setVolume(volume: VolumeData | null, style: VolumeStyle, threshold: number): void {
    if (this.volumeMesh) {
      this.scene.remove(this.volumeMesh);
      this.volumeMesh.geometry.dispose();
      (this.volumeMesh.material as THREE.ShaderMaterial).uniforms.u_data.value.dispose();
      (this.volumeMesh.material as THREE.Material).dispose();
      this.volumeMesh = null;
    }
    if (!volume) return this.requestRender();
    const reduced = volume.downsampled(192);
    const [nx, ny, nz] = reduced.dims;
    const texture = new THREE.Data3DTexture(reduced.data, nx, ny, nz);
    texture.format = THREE.RedFormat;
    texture.type = THREE.FloatType;
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    const ramp = new Uint8Array(256 * 4);
    for (let i = 0; i < 256; i++) ramp.set([i, i, Math.min(255, i * 1.05), 255], i * 4);
    const cmap = new THREE.DataTexture(ramp, 256, 1);
    cmap.needsUpdate = true;
    const shader = VolumeRenderShader1;
    const uniforms = THREE.UniformsUtils.clone(shader.uniforms);
    uniforms.u_data.value = texture;
    uniforms.u_size.value.set(nx, ny, nz);
    uniforms.u_clim.value.set(0, 1);
    uniforms.u_renderstyle.value = style === 'mip' ? 0 : 1;
    uniforms.u_renderthreshold.value = threshold;
    uniforms.u_cmdata.value = cmap;
    const material = new THREE.ShaderMaterial({
      uniforms, vertexShader: shader.vertexShader, fragmentShader: shader.fragmentShader, side: THREE.BackSide,
    });
    const geometry = new THREE.BoxGeometry(nx, ny, nz);
    geometry.translate(nx / 2 - 0.5, ny / 2 - 0.5, nz / 2 - 0.5);
    const mesh = new THREE.Mesh(geometry, material);
    // índice reducido -> índice original -> LPS
    const f = reduced.factor;
    const scale = new THREE.Matrix4().makeScale(f, f, f);
    const shift = new THREE.Matrix4().makeTranslation((f - 1) / 2, (f - 1) / 2, (f - 1) / 2);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(toMatrix4(volume.ijkToLps)).multiply(shift).multiply(scale);
    mesh.renderOrder = -1;
    this.volumeMesh = mesh;
    this.scene.add(mesh);
    this.requestRender();
  }

  setVolumeStyle(style: VolumeStyle, threshold: number, visible: boolean): void {
    if (!this.volumeMesh) return;
    const u = (this.volumeMesh.material as THREE.ShaderMaterial).uniforms;
    u.u_renderstyle.value = style === 'mip' ? 0 : 1;
    u.u_renderthreshold.value = threshold;
    this.volumeMesh.visible = visible;
    this.requestRender();
  }

  // ------------------------------------------------------------------ mallas

  addStl(id: string, buffer: ArrayBuffer): Float32Array {
    const geometry = new STLLoader().parse(buffer);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    const material = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.55, metalness: 0.05,
      transparent: true, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.userData.layerId = id;
    this.meshes.get(id)?.removeFromParent();
    this.meshes.set(id, mesh);
    this.scene.add(mesh);
    this.requestRender();
    return geometry.getAttribute('position').array as Float32Array;
  }

  removeMesh(id: string): void {
    const mesh = this.meshes.get(id);
    if (!mesh) return;
    mesh.removeFromParent();
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
    this.meshes.delete(id);
    this.requestRender();
  }

  updateMesh(layer: MeshLayer): void {
    const mesh = this.meshes.get(layer.id);
    if (!mesh) return;
    const material = mesh.material as THREE.MeshStandardMaterial;
    if (!material.vertexColors) material.color.set(layer.color);
    material.opacity = layer.opacity;
    material.depthWrite = layer.opacity > 0.95;
    mesh.visible = layer.visible && layer.opacity > 0.01;
    mesh.matrix.copy(toMatrix4(layer.matrix));
    mesh.matrixWorldNeedsUpdate = true;
    this.requestRender();
  }

  /**
   * Colores por triángulo (FDI por triángulo, 0 = encía). Con `null` vuelve al color de la capa.
   * La geometría del STL no es indexada: el vértice v pertenece al triángulo floor(v / 3).
   */
  setTriangleLabels(id: string, labels: Uint8Array | null, colorOf: (fdi: number) => string): void {
    const mesh = this.meshes.get(id);
    if (!mesh) return;
    const material = mesh.material as THREE.MeshStandardMaterial;
    const geometry = mesh.geometry;
    const count = geometry.getAttribute('position').count;
    if (!labels || labels.length * 3 !== count) {
      material.vertexColors = false;
      material.needsUpdate = true;
      return this.requestRender();
    }
    const colors = new Float32Array(count * 3);
    const cache = new Map<number, THREE.Color>();
    for (let t = 0; t < labels.length; t++) {
      const f = labels[t];
      let c = cache.get(f);
      if (!c) { c = new THREE.Color().setStyle(colorOf(f)); cache.set(f, c); }
      for (let k = 0; k < 3; k++) colors.set([c.r, c.g, c.b], (t * 3 + k) * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    material.vertexColors = true;
    material.color.set(0xffffff);
    material.needsUpdate = true;
    this.requestRender();
  }

  /** Color sRGB por triángulo (3 valores 0–255 cada uno); los triángulos sin diente (encía) pueden ser transparentes. */
  paintTriangles(id: string, colors: Uint8Array, fdi: Uint8Array, gumOpacity: number): void {
    const mesh = this.meshes.get(id);
    if (!mesh) return;
    const count = mesh.geometry.getAttribute('position').count;
    if (colors.length !== count) return;
    const rgba = new Float32Array(count * 4);
    for (let v = 0; v < count; v++) {
      const t = Math.floor(v / 3);
      rgba[v * 4] = LINEAR[colors[t * 3]];
      rgba[v * 4 + 1] = LINEAR[colors[t * 3 + 1]];
      rgba[v * 4 + 2] = LINEAR[colors[t * 3 + 2]];
      rgba[v * 4 + 3] = fdi[t] ? 1 : gumOpacity;
    }
    mesh.geometry.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
    const material = mesh.material as THREE.MeshStandardMaterial;
    material.vertexColors = true;
    material.color.set(0xffffff);
    material.needsUpdate = true;
    this.requestRender();
  }

  /** Orden de dibujo: lo transparente va después, para que se vea lo que tiene detrás. */
  setRenderOrder(id: string, order: number): void {
    const mesh = this.meshes.get(id);
    if (mesh) mesh.renderOrder = order;
  }

  // ------------------------------------------------------------------ piezas (conductos, sondas, números…)

  private clearGlyphs(): void {
    this.glyphs.clear();
    this.glyphCache.geometries.forEach((g) => g.dispose());
    this.glyphCache.materials.forEach((m) => m.dispose());
    this.glyphCache.textures.forEach((t) => t.dispose());
    this.glyphCache = { geometries: [], materials: new Map(), textures: [] };
  }

  setGlyphs(glyphs: Glyph[]): void {
    this.clearGlyphs();
    const { geometries, materials, textures } = this.glyphCache;
    const cylinder = new THREE.CylinderGeometry(1, 1, 1, 10, 1);
    const sphere = new THREE.SphereGeometry(1, 16, 12);
    // Perfil roscado: el radio sube y baja a lo largo de la pieza
    const screw = new THREE.LatheGeometry(
      Array.from({ length: 41 }, (_, i) => new THREE.Vector2(i === 0 || i === 40 ? 0 : (i % 2 ? 1 : 0.78) * (i > 34 ? 1 - (i - 34) * 0.08 : 1), 0.5 - i / 40)), 20);
    geometries.push(cylinder, sphere, screw);
    const material = (color: string, through: boolean, opacity = 1) => {
      const key = `${color}|${through}|${opacity}`;
      let m = materials.get(key);
      if (!m) {
        m = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.1, transparent: true, opacity,
          depthTest: !through, depthWrite: !through, emissive: color, emissiveIntensity: through ? 0.45 : 0.1 });
        materials.set(key, m);
      }
      return m;
    };
    const add = (object: THREE.Object3D, order: number, facing?: Vec3) => {
      object.renderOrder = order;
      if (facing) object.userData.facing = new THREE.Vector3(...facing);
      this.glyphs.add(object);
      return object;
    };
    const rod = (geometry: THREE.BufferGeometry, a: Vec3, b: Vec3, radius: number, mat: THREE.Material) => {
      const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.position.copy(from).add(to).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize());
      mesh.scale.set(radius, Math.max(0.01, from.distanceTo(to)), radius);
      return mesh;
    };
    for (const g of glyphs) {
      if (g.kind === 'tube') {
        const mat = material(g.color, !!g.through);
        for (let i = 1; i < g.points.length; i++) {
          const mesh = add(rod(cylinder, g.points[i - 1], g.points[i], g.radius, mat), g.through ? 6 : 4, g.facing);
          if (g.facing) mesh.userData.at = new THREE.Vector3(...g.points[0]);
          if (g.root) mesh.userData.minFacing = ROOT_FACING;
        }
      } else if (g.kind === 'ball') {
        const mesh = new THREE.Mesh(sphere, material(g.color, !!g.through, g.opacity));
        mesh.position.set(...g.at);
        mesh.scale.setScalar(g.radius);
        add(mesh, g.through ? 7 : 4, g.facing).userData.at = mesh.position;
        if (g.root) mesh.userData.minFacing = ROOT_FACING;
      } else if (g.kind === 'implant') {
        add(rod(screw, g.from, g.to, g.radius, material(g.color, true)), 5, g.facing).userData.minFacing = ROOT_FACING;
      } else {
        const sprite = new THREE.Sprite(this.labelMaterial(g.text, g.color, !!g.strong, !!g.filled));
        textures.push(sprite.material.map as THREE.Texture);
        materials.set(`label|${g.fdi}`, sprite.material);
        const h = g.strong ? 0.034 : 0.025;
        const { width, height } = (sprite.material.map as THREE.Texture).image as HTMLCanvasElement;
        sprite.scale.set((h * width) / height, h, 1);
        sprite.position.set(...g.at);
        sprite.userData.fdi = g.fdi;
        sprite.userData.priority = g.strong ? 3 : g.priority ?? 0;
        add(sprite, 8, g.facing).userData.minFacing = -0.3;
      }
    }
    this.requestRender();
  }

  private labelMaterial(text: string, color: string, strong: boolean, filled: boolean): THREE.SpriteMaterial {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = '600 40px system-ui, sans-serif';
    if (ctx) {
      ctx.font = font;
      canvas.width = Math.ceil(ctx.measureText(text).width) + 32;
      canvas.height = 56;
      ctx.font = font; // cambiar el tamaño del canvas borra el contexto
      ctx.fillStyle = strong || filled ? color : 'rgba(11, 15, 20, 0.72)';
      ctx.beginPath();
      ctx.roundRect(1, 1, canvas.width - 2, 54, 18);
      ctx.fill();
      ctx.fillStyle = strong ? '#0B0F14' : filled ? '#FFFFFF' : color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, canvas.width / 2, 30);
    }
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, sizeAttenuation: false });
  }

  /** Las sondas del lado que no se ve se ocultan: atraviesan el modelo y se confundirían con las de adelante. */
  private updateFacing(): void {
    const view = new THREE.Vector3();
    for (const o of this.glyphs.children) {
      const facing = o.userData.facing as THREE.Vector3 | undefined;
      o.visible = !facing || view.copy(this.camera.position).sub(o.userData.at ?? o.position).normalize().dot(facing) > (o.userData.minFacing ?? 0.12);
    }
  }

  /** Dos números encimados no se leen: queda el más importante y, a igual importancia, el más cercano a la cámara. */
  private declutterLabels(): void {
    const labels = this.glyphs.children.filter((o) => o.visible && o.userData.fdi);
    if (labels.length < 2) return;
    this.camera.updateMatrixWorld();
    // El tamaño de los números no depende de la distancia: en pantalla ocupan su escala por la proyección
    const kx = this.camera.projectionMatrix.elements[0], ky = this.camera.projectionMatrix.elements[5];
    const boxes = labels.map((o) => ({ o, at: o.position.clone().project(this.camera), w: o.scale.x * kx, h: o.scale.y * ky }));
    boxes.sort((a, b) => b.o.userData.priority - a.o.userData.priority || a.at.z - b.at.z);
    const kept: typeof boxes = [];
    for (const box of boxes) {
      const free = kept.every((k) => Math.abs(k.at.x - box.at.x) > (k.w + box.w) / 2 || Math.abs(k.at.y - box.at.y) > (k.h + box.h) / 2);
      box.o.visible = free;
      if (free) kept.push(box);
    }
  }

  /** Acerca la cámara a un punto, mirándolo desde `from`; en un recuadro angosto se aleja para que entre lo mismo a lo ancho. */
  focusOn(target: Vec3, from: Vec3, distanceMm = 75, adapt = true): void {
    const center = new THREE.Vector3(...target);
    this.controls.target.copy(center);
    this.camera.position.copy(center).addScaledVector(new THREE.Vector3(...from).normalize(), distanceMm * (adapt ? Math.max(1, 1.05 / this.camera.aspect) : 1));
    this.camera.near = 0.5;
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  /** Encuadra un conjunto de puntos con un borde de `pad` mm (a los lados, arriba y abajo), dejando libre abajo la franja de los botones. */
  fitPoints(points: Vec3[], from: Vec3, pad: [number, number], bottomPx = 56): void {
    if (!points.length) return;
    const back = new THREE.Vector3(...from).normalize();
    const right = new THREE.Vector3().crossVectors(this.camera.up, back).normalize();
    const up = new THREE.Vector3().crossVectors(back, right);
    const span = (axis: THREE.Vector3) => {
      const v = points.map((p) => axis.dot(new THREE.Vector3(...p)));
      return [Math.min(...v), Math.max(...v)];
    };
    const [x0, x1] = span(right), [y0, y1] = span(up), [z0, z1] = span(back);
    const free = 1 - bottomPx / Math.max(this.container.clientHeight, bottomPx * 2);
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const height = Math.max((y1 - y0 + 2 * pad[1]) / free, (x1 - x0 + 2 * pad[0]) / this.camera.aspect);
    const center = right.clone().multiplyScalar((x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2 - (height * (1 - free)) / 2).addScaledVector(back, (z0 + z1) / 2);
    this.focusOn([center.x, center.y, center.z], from, height / (2 * half) + (z1 - z0) / 2, false);
  }

  /** Centro de la caja de la malla, en sus propias coordenadas. */
  meshCenter(id: string): Vec3 | null {
    const box = this.meshes.get(id)?.geometry.boundingBox;
    if (!box) return null;
    const c = box.getCenter(new THREE.Vector3());
    return [c.x, c.y, c.z];
  }

  // ------------------------------------------------------------------ cámara, marcas y selección

  frameAll(): void {
    const box = new THREE.Box3();
    for (const m of this.meshes.values()) if (m.visible) box.expandByObject(m);
    if (this.volumeMesh?.visible) box.expandByObject(this.volumeMesh);
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    this.controls.target.copy(center);
    this.camera.position.copy(center).add(new THREE.Vector3(0, -size * 1.3, size * 0.25));
    this.camera.near = size / 200;
    this.camera.far = size * 20;
    this.camera.updateProjectionMatrix();
    this.requestRender();
  }

  setMarkers(points: { position: Vec3; color: string }[]): void {
    this.markers.children.forEach((c) => {
      const m = c as THREE.Mesh;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
    this.markers.clear();
    for (const p of points) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 12),
        new THREE.MeshBasicMaterial({ color: p.color, depthTest: false }));
      s.position.set(...p.position);
      s.renderOrder = 10;
      this.markers.add(s);
    }
    this.requestRender();
  }

  /** Los hallazgos se ven a través del diente: muchos están dentro de la raíz o del hueso. */
  setFindings(list: FindingSphere[]): void {
    for (const o of this.findings.children) {
      const m = o as THREE.Mesh | THREE.LineSegments;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.findings.clear();
    for (const f of list) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(f.radius, 24, 16),
        new THREE.MeshBasicMaterial({ color: f.color, transparent: true, opacity: f.opacity * 0.7, depthTest: false, depthWrite: false }));
      ball.position.set(...f.position);
      ball.renderOrder = 9;
      ball.userData.findingId = f.id;
      this.findings.add(ball);
      // Por revisar: solo la malla de alambre; el elegido, también, para que resalte
      if (f.pending || f.active) {
        const wire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(f.radius * 1.04, 12, 8)),
          new THREE.LineBasicMaterial({ color: f.active ? '#ffffff' : f.color, transparent: true, opacity: f.active ? 0.6 : 0.45, depthTest: false }));
        wire.position.set(...f.position);
        wire.renderOrder = 10;
        this.findings.add(wire);
      }
    }
    this.requestRender();
  }

  /** El hallazgo bajo el puntero, si hay uno. */
  pickFinding(clientX: number, clientY: number): string | null {
    this.aim(clientX, clientY);
    const hit = this.raycaster.intersectObjects(this.findings.children.filter((o) => o.userData.findingId), false)[0];
    return (hit?.object.userData.findingId as string | undefined) ?? null;
  }

  private aim(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
  }

  setCrosshair(point: Vec3 | null, size = 12): void {
    this.crosshair.clear();
    if (point) {
      const colors = [0xef4444, 0x22c55e, 0x3b82f6];
      for (let a = 0; a < 3; a++) {
        const d = new THREE.Vector3(a === 0 ? size : 0, a === 1 ? size : 0, a === 2 ? size : 0);
        const p = new THREE.Vector3(...point);
        const g = new THREE.BufferGeometry().setFromPoints([p.clone().sub(d), p.clone().add(d)]);
        const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: colors[a], depthTest: false }));
        line.renderOrder = 9;
        this.crosshair.add(line);
      }
    }
    this.requestRender();
  }

  /** Punto de una malla bajo el puntero: en LPS y en las coordenadas propias de la malla. */
  pick(clientX: number, clientY: number, onlyId?: string): ScenePick | null {
    this.aim(clientX, clientY);
    if (!onlyId) {
      const label = this.raycaster.intersectObjects(this.glyphs.children.filter((o) => o.visible && o.userData.fdi), false)[0];
      if (label) {
        const p: Vec3 = [label.point.x, label.point.y, label.point.z];
        return { id: 'label', world: p, local: p, triangle: -1, fdi: label.object.userData.fdi as number };
      }
    }
    const targets = [...this.meshes.values()].filter((m) => m.visible && (!onlyId || m.userData.layerId === onlyId));
    const hit = this.raycaster.intersectObjects(targets, false)[0];
    if (!hit) return null;
    const mesh = hit.object as THREE.Mesh;
    const local = hit.point.clone().applyMatrix4(mesh.matrixWorld.clone().invert());
    return { id: mesh.userData.layerId, world: [hit.point.x, hit.point.y, hit.point.z], local: [local.x, local.y, local.z], triangle: hit.faceIndex ?? -1, fdi: null };
  }
}
