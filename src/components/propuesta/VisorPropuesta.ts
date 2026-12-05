/**
 * Visor 3D de una propuesta: carga el GLB exportado desde Blender, con cámaras, terminaciones,
 * puertas que se abren, cotas y selección de módulos. Adaptado del visor de la propuesta original.
 */
import {
  ACESFilmicToneMapping,
  Box3,
  Box3Helper,
  BufferGeometry,
  CanvasTexture,
  Clock,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Line,
  LineBasicMaterial,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Eleccion, GrupoTerminacion, Opcion, Propuesta } from '../../lib/propuesta/datos';

export type ModoVisor = 'propuesta' | 'vacio';

/** Plano en cm (x, y, z = altura) → three.js en metros (y arriba, z hacia el muro D). */
const V = (x: number, y: number, z: number) => new Vector3(x / 100, z / 100, -y / 100);

const CELESTE = '#17d4df';
const NEGRO = '#000000';
const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Generador repetible: las texturas salen iguales cada vez.
function azar(semilla: number) {
  let s = semilla;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function textura(c: HTMLCanvasElement, rx: number, ry: number): Texture {
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function texturaMadera(base: string, veta: string): Texture {
  const rnd = azar(11);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const x = c.getContext('2d')!;
  x.fillStyle = base;
  x.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 300; i++) {
    const u = rnd() * 512;
    const ancho = 0.5 + rnd() * 2.4;
    const alfa = 0.05 + rnd() * 0.17;
    const fase = rnd() * 6.3;
    const amplitud = 2 + rnd() * 7;
    const frecuencia = 0.003 + rnd() * 0.008;
    x.strokeStyle = veta;
    x.globalAlpha = alfa;
    x.lineWidth = ancho;
    x.beginPath();
    for (let v = 0; v <= 1024; v += 16) {
      const xx = u + Math.sin(v * frecuencia + fase) * amplitud;
      if (v) x.lineTo(xx, v);
      else x.moveTo(xx, v);
    }
    x.stroke();
  }
  x.globalAlpha = 1;
  return textura(c, 1, 1);
}

function texturaGrano(base: string, colores: string[]): Texture {
  const rnd = azar(29);
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d')!;
  x.fillStyle = base;
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) {
    x.fillStyle = colores[i % colores.length];
    x.globalAlpha = 0.35 + rnd() * 0.6;
    x.beginPath();
    x.arc(rnd() * 512, rnd() * 512, 0.4 + rnd() * 1.5, 0, 6.29);
    x.fill();
  }
  x.globalAlpha = 1;
  return textura(c, 2, 2);
}

function texturaBaldosa(): Texture {
  const rnd = azar(5);
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d')!;
  const tonos = ['#dcd6cc', '#d6d0c5', '#ddd8cf', '#d3cdc2'];
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      x.fillStyle = tonos[i * 2 + j];
      x.fillRect(i * 256, j * 256, 256, 256);
      for (let k = 0; k < 260; k++) {
        x.fillStyle = 'rgba(120,110,95,.06)';
        x.fillRect(i * 256 + rnd() * 256, j * 256 + rnd() * 256, 2, 2);
      }
    }
  }
  x.fillStyle = '#b5aea2';
  for (const p of [0, 255]) {
    x.fillRect(p, 0, 2, 512);
    x.fillRect(0, p, 512, 2);
  }
  return textura(c, 1 / 0.6, 1 / 0.6);
}

/** Rótulo plano que siempre mira a la cámara. */
function rotulo(texto: string, color: string, alto = 0.07): Sprite {
  const c = document.createElement('canvas');
  const x = c.getContext('2d')!;
  const fuente = '600 44px Inter, "Helvetica Neue", Arial, sans-serif';
  x.font = fuente;
  c.width = Math.ceil(x.measureText(texto).width) + 28;
  c.height = 66;
  x.fillStyle = 'rgba(255,255,255,0.92)';
  x.fillRect(0, 0, c.width, c.height);
  x.font = fuente;
  x.fillStyle = color;
  x.textBaseline = 'middle';
  x.fillText(texto, 14, c.height / 2 + 2);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  const s = new Sprite(new SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set((alto * c.width) / c.height, alto, 1);
  s.renderOrder = 12;
  return s;
}

function liberar(g: Group) {
  for (const o of [...g.children]) {
    g.remove(o);
    o.traverse((n) => {
      const m = n as Mesh;
      m.geometry?.dispose();
      const mats = (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) as (Material & { map?: Texture | null })[];
      for (const mat of mats) {
        mat.map?.dispose();
        mat.dispose();
      }
    });
  }
}

type Muro = { o: Object3D; opacidad: number };

export class VisorPropuesta {
  private renderer: WebGLRenderer;
  private escena = new Scene();
  private camara = new PerspectiveCamera(42, 1, 0.03, 80);
  private controles: OrbitControls;
  private cotas = new Group();
  private caja = new Box3();
  private marco: Box3Helper;
  private destino: { p: Vector3; t: Vector3 } | null = null;
  private raiz: Object3D | null = null;
  private nodos: Record<string, Object3D> = {};
  private materiales: Record<string, MeshStandardMaterial[]> = {};
  private porModulo: Record<string, Object3D[]> = {};
  private muros: Record<string, Muro> = {};
  private texturas = new Map<string, Texture>();
  private grupos: [RegExp, string][];
  private abierto = false;
  private apertura = 0;
  private modo: ModoVisor = 'propuesta';
  private seleccion: string | null = null;
  private activo = true;
  private reloj = new Clock();
  private observadores: (ResizeObserver | IntersectionObserver)[] = [];

  constructor(
    private host: HTMLElement,
    private p: Propuesta,
    private alElegir: (modulo: string | null) => void,
  ) {
    this.grupos = p.grupos.map(([patron, modulo]) => [new RegExp(patron), modulo]);
    const r = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer = r;
    r.setClearColor(0x000000, 0);
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 0.95;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    host.prepend(r.domElement);

    const pm = new PMREMGenerator(r);
    this.escena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    // Intensidades del visor original multiplicadas por π: three.js ya no usa luces "legacy".
    this.escena.add(new HemisphereLight(0xffffff, 0xd9d2c7, 0.35 * Math.PI));
    const sol = new DirectionalLight(0xfff2df, 1.15 * Math.PI);
    sol.position.copy(V(420, 40, 520));
    sol.target.position.copy(V(100, 80, 0));
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.5, far: 14 });
    sol.shadow.bias = -0.0004;
    sol.shadow.normalBias = 0.02;
    this.escena.add(sol, sol.target, this.cotas);

    this.controles = new OrbitControls(this.camara, r.domElement);
    this.controles.enableDamping = true;
    this.controles.minDistance = 0.3;
    this.controles.maxDistance = 9;
    this.camaraA(p.camaras[0].id, true);

    this.marco = new Box3Helper(this.caja, new Color(CELESTE));
    this.marco.visible = false;
    this.marco.renderOrder = 20;
    const mat = this.marco.material as LineBasicMaterial;
    mat.depthTest = false;
    mat.transparent = true;
    this.escena.add(this.marco);

    const redimension = new ResizeObserver(() => this.ajustarTamano());
    redimension.observe(host);
    // El cuadro solo se dibuja mientras el visor está en pantalla.
    const visibilidad = new IntersectionObserver((e) => {
      this.activo = e.some((x) => x.isIntersecting);
      if (this.activo) this.reloj.getDelta();
    });
    visibilidad.observe(host);
    this.observadores.push(redimension, visibilidad);
    this.ajustarTamano();

    let inicio: [number, number] | null = null;
    r.domElement.addEventListener('pointerdown', (e) => {
      inicio = [e.clientX, e.clientY];
      this.destino = null;
    });
    r.domElement.addEventListener('pointerup', (e) => {
      if (!inicio) return;
      const d = Math.hypot(e.clientX - inicio[0], e.clientY - inicio[1]);
      inicio = null;
      if (d < 6) this.tocar(e);
    });
    this.bucle();
  }

  async cargar(url: string, eleccion: Eleccion) {
    const gltf = await new GLTFLoader().loadAsync(url);
    this.alCargar(gltf.scene, eleccion);
  }

  // --- Acciones del panel -------------------------------------------------------

  camaraA(id: string, ahora = false) {
    const c = this.p.camaras.find((x) => x.id === id);
    if (!c) return;
    const g = { p: V(...c.posicion), t: V(...c.mira) };
    if (ahora || sinMovimiento()) {
      this.camara.position.copy(g.p);
      this.controles.target.copy(g.t);
      this.destino = null;
    } else {
      this.destino = g;
    }
  }

  abrir(si: boolean) {
    this.abierto = si;
  }

  verCotas(si: boolean) {
    this.cotas.visible = si;
  }

  cambiarModo(m: ModoVisor) {
    this.modo = m;
    if (this.nodos.GRP_muebles) this.nodos.GRP_muebles.visible = m === 'propuesta';
    this.armarCotas();
  }

  terminacion(grupo: GrupoTerminacion, id: string) {
    const t = this.p.terminaciones[grupo];
    const o = t.opciones.find((x) => x.id === id);
    if (!o) return;
    for (const m of this.materiales[t.material] ?? []) this.aplicar(m, o);
  }

  seleccionar(modulo: string | null, volar = false) {
    this.seleccion = modulo;
    if (volar && modulo) this.enfocar(modulo);
  }

  destruir() {
    for (const o of this.observadores) o.disconnect();
    this.controles.dispose();
    liberar(this.cotas);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // --- Interno ------------------------------------------------------------------

  private moduloDe(nombre: string): string | null {
    for (const [r, k] of this.grupos) if (r.test(nombre)) return k;
    return null;
  }

  private ajustarTamano() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camara.aspect = w / h;
    // En pantallas angostas se abre el ángulo vertical para no perder los costados de la cocina.
    const horizontalMin = (50 * Math.PI) / 180;
    this.camara.fov = Math.max(42, (2 * Math.atan(Math.tan(horizontalMin / 2) / this.camara.aspect) * 180) / Math.PI);
    this.camara.updateProjectionMatrix();
  }

  private aplicar(m: MeshStandardMaterial, o: Opcion) {
    if (o.madera) {
      const k = `m${o.madera.join()}`;
      if (!this.texturas.has(k)) this.texturas.set(k, texturaMadera(...o.madera));
      m.map = this.texturas.get(k)!;
      m.color.set(0xffffff);
    } else if (o.grano) {
      const k = `g${o.grano[0]}`;
      if (!this.texturas.has(k)) this.texturas.set(k, texturaGrano(o.grano[0], o.grano[1]));
      m.map = this.texturas.get(k)!;
      m.color.set(0xffffff);
    } else {
      m.map = null;
      m.color.set(o.color ?? '#ffffff');
    }
    m.roughness = o.aspereza;
    if (o.metal !== undefined) m.metalness = o.metal;
    m.needsUpdate = true;
  }

  private alCargar(raiz: Object3D, eleccion: Eleccion) {
    this.raiz = raiz;
    const sobran: Object3D[] = [];
    raiz.traverse((o) => {
      if ((o as { isLight?: boolean }).isLight || (o as { isCamera?: boolean }).isCamera) {
        sobran.push(o);
        return;
      }
      if (o.name) this.nodos[o.name] ??= o;
      const malla = o as Mesh;
      if (malla.isMesh) {
        malla.castShadow = true;
        malla.receiveShadow = true;
        const mats = (Array.isArray(malla.material) ? malla.material : [malla.material]) as MeshStandardMaterial[];
        for (const m of mats) {
          const lista = (this.materiales[m.name] ??= []);
          if (!lista.includes(m)) lista.push(m);
        }
      }
    });
    for (const o of sobran) o.parent?.remove(o);

    for (const g of ['GRP_muebles', 'GRP_refrigerador']) {
      for (const o of this.nodos[g]?.children ?? []) {
        const k = this.moduloDe(o.name);
        if (k) (this.porModulo[k] ??= []).push(o);
      }
    }
    for (const n of Object.keys(this.p.movimientos)) {
      const o = this.nodos[n];
      if (o) o.userData.x0 = o.position.x;
    }
    // Muros con material propio, para desvanecerlos cuando tapan la vista.
    for (const w of 'ABCD') {
      const o = this.nodos[`ENV_muro_${w}`];
      if (!o) continue;
      o.traverse((m) => {
        const malla = m as Mesh;
        if (malla.isMesh) {
          malla.material = (malla.material as Material).clone();
          (malla.material as Material).transparent = true;
          malla.castShadow = w === 'B';
        }
      });
      this.muros[w] = { o, opacidad: 1 };
    }
    for (const m of this.materiales.MAT_vidrio ?? []) {
      m.transparent = true;
      m.opacity = 0.2;
      m.depthWrite = false;
      m.roughness = 0.05;
    }
    for (const m of this.materiales.MAT_piso ?? []) {
      m.map = texturaBaldosa();
      m.color.set(0xffffff);
      m.needsUpdate = true;
    }
    for (const m of this.materiales.MAT_led ?? []) m.emissiveIntensity = 1.2;

    this.escena.add(raiz);
    for (const g of Object.keys(eleccion) as GrupoTerminacion[]) this.terminacion(g, eleccion[g]);
    this.cambiarModo(this.modo);
  }

  private cota(a: number[], b: number[], texto: string) {
    const g = new Group();
    const A = V(a[0], a[1], a[2]);
    const B = V(b[0], b[1], b[2]);
    const linea = new Line(new BufferGeometry().setFromPoints([A, B]), new LineBasicMaterial({ color: CELESTE, depthTest: false, transparent: true }));
    linea.renderOrder = 10;
    g.add(linea);
    for (const P of [A, B]) {
      const punto = new Mesh(new SphereGeometry(0.009, 8, 6), new MeshBasicMaterial({ color: CELESTE, depthTest: false, transparent: true }));
      punto.position.copy(P);
      punto.renderOrder = 10;
      g.add(punto);
    }
    const r = rotulo(texto, NEGRO);
    r.position.copy(A.clone().add(B).multiplyScalar(0.5));
    g.add(r);
    return g;
  }

  private armarCotas() {
    const visibles = this.cotas.visible;
    liberar(this.cotas);
    const c = this.p.cotas3d;
    for (const [a, b, t] of c.recinto) this.cotas.add(this.cota(a, b, t));
    if (this.modo === 'propuesta') {
      for (const [a, b, t] of c.propuesta) this.cotas.add(this.cota(a, b, t));
      for (const [t, [x, y, z]] of c.etiquetas) {
        const r = rotulo(t, NEGRO, 0.055);
        r.position.copy(V(x, y, z));
        this.cotas.add(r);
      }
    }
    this.cotas.visible = visibles;
  }

  private enfocar(k: string) {
    const objetos = this.porModulo[k];
    if (!objetos) return;
    const caja = new Box3();
    for (const o of objetos) caja.expandByObject(o);
    const centro = caja.getCenter(new Vector3());
    const lado = this.p.modulos[k]?.muro.startsWith('B') ? -1 : 1;
    const dy = centro.y > 1.3 ? -0.2 : 0.7;
    const p = centro.clone().add(new Vector3(0.95 * lado, dy, 0.6));
    if (sinMovimiento()) {
      this.camara.position.copy(p);
      this.controles.target.copy(centro);
    } else {
      this.destino = { p, t: centro };
    }
  }

  private desvanecerMuros() {
    const { x, z } = this.camara.position;
    const rx = x * 100;
    const ry = -z * 100;
    const { ancho, largo } = this.p.recinto;
    const ocultar: Record<string, boolean> = { A: rx < -1, B: rx > ancho + 1, C: ry > largo + 1, D: ry < -1 };
    for (const [w, m] of Object.entries(this.muros)) {
      const meta = ocultar[w] ? 0.06 : 1;
      m.opacidad += (meta - m.opacidad) * 0.2;
      if (Math.abs(m.opacidad - meta) < 0.005) m.opacidad = meta;
      m.o.traverse((n) => {
        const malla = n as Mesh;
        if (!malla.isMesh) return;
        const mat = malla.material as Material;
        mat.opacity = m.opacidad;
        mat.depthWrite = m.opacidad > 0.97;
        malla.castShadow = m.opacidad > 0.97 && w === 'B';
      });
    }
    if (this.nodos.ENV_ventana) this.nodos.ENV_ventana.visible = !ocultar.B;
    if (this.nodos.ENV_puerta_patio) this.nodos.ENV_puerta_patio.visible = !ocultar.C;
  }

  private tocar(e: PointerEvent) {
    if (!this.raiz) return;
    const r = new Raycaster();
    const b = this.renderer.domElement.getBoundingClientRect();
    r.setFromCamera(new Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), this.camara);
    const objetivos = [this.nodos.GRP_refrigerador];
    if (this.modo === 'propuesta') objetivos.push(this.nodos.GRP_muebles);
    const visibleHastaArriba = (o: Object3D | null): boolean => {
      for (let x = o; x; x = x.parent) if (!x.visible) return false;
      return true;
    };
    const golpe = r.intersectObjects(objetivos.filter(Boolean), true).find((h) => visibleHastaArriba(h.object));
    let o: Object3D | null = golpe?.object ?? null;
    while (o && !this.moduloDe(o.name)) o = o.parent;
    const k = o ? this.moduloDe(o.name) : null;
    this.seleccion = k;
    this.alElegir(k);
  }

  private bucle = () => {
    requestAnimationFrame(this.bucle);
    if (!this.activo) return;
    const dt = Math.min(this.reloj.getDelta(), 0.05);
    if (this.destino) {
      this.camara.position.lerp(this.destino.p, 0.1);
      this.controles.target.lerp(this.destino.t, 0.1);
      if (this.camara.position.distanceTo(this.destino.p) < 0.005) this.destino = null;
    }
    this.controles.update();
    if (this.raiz) {
      const meta = this.abierto ? 1 : 0;
      this.apertura = sinMovimiento() ? meta : this.apertura + (meta - this.apertura) * Math.min(1, dt * 6);
      const k = this.apertura;
      const suave = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      for (const [n, mv] of Object.entries(this.p.movimientos)) {
        const o = this.nodos[n];
        if (!o) continue;
        if (mv.ry) o.rotation.y = mv.ry * suave;
        if (mv.rz) o.rotation.z = mv.rz * suave;
        if (mv.px) o.position.x = (o.userData.x0 as number) + mv.px * suave;
      }
      this.desvanecerMuros();
      const objetos = this.seleccion ? this.porModulo[this.seleccion] : null;
      if (objetos) {
        this.caja.makeEmpty();
        for (const o of objetos) if (o.visible && visibleArriba(o)) this.caja.expandByObject(o);
        this.marco.visible = !this.caja.isEmpty();
      } else {
        this.marco.visible = false;
      }
    }
    this.renderer.render(this.escena, this.camara);
  };
}

function visibleArriba(o: Object3D): boolean {
  for (let x: Object3D | null = o; x; x = x.parent) if (!x.visible) return false;
  return true;
}
