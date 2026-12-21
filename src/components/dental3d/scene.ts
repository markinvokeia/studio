// Escena 3D del visor (three.js). No guarda estado clínico: dibuja lo que le pasa el componente.
// Todo vive en el espacio del paciente del CBCT (LPS, mm); cada malla lleva su matriz 4x4.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { VolumeRenderShader1 } from 'three/examples/jsm/shaders/VolumeShader.js';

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

const toMatrix4 = (m: Mat4) => new THREE.Matrix4().set(...(m as [
  number, number, number, number, number, number, number, number,
  number, number, number, number, number, number, number, number,
]));

export class Dental3dScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private meshes = new Map<string, THREE.Mesh>();
  private volumeMesh: THREE.Mesh | null = null;
  private markers = new THREE.Group();
  private crosshair = new THREE.Group();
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
    this.scene.add(this.camera, this.markers, this.crosshair);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  dispose(): void {
    this.disposed = true;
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
      this.renderer.render(this.scene, this.camera);
    });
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
  pick(clientX: number, clientY: number, onlyId?: string): { id: string; world: Vec3; local: Vec3 } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const targets = [...this.meshes.values()].filter((m) => m.visible && (!onlyId || m.userData.layerId === onlyId));
    const hit = this.raycaster.intersectObjects(targets, false)[0];
    if (!hit) return null;
    const mesh = hit.object as THREE.Mesh;
    const local = hit.point.clone().applyMatrix4(mesh.matrixWorld.clone().invert());
    return { id: mesh.userData.layerId, world: [hit.point.x, hit.point.y, hit.point.z], local: [local.x, local.y, local.z] };
  }
}
