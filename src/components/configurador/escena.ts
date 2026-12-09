import {
  BoxGeometry,
  EdgesGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Hueco } from '../../lib/configurador/cocina';
import type { Pieza } from '../../lib/configurador/pieza';
import { type Cubierta, CUBIERTA_POR_DEFECTO, MODELOS_TIRADOR, type Tirador, TIRADOR_POR_DEFECTO } from '../../lib/materiales';
import type { Vista } from './estado';
import {
  materialCubierta,
  materialFondo,
  materialMelamina,
  materialMetal,
  materialMuro,
  materialTirador,
  materialPiso,
  materialRanura,
  TESELA,
} from './materiales';

/** Las piezas vienen en cm; la escena trabaja en metros. */
const S = 0.01;
const ANGULO_PUERTA = (100 * Math.PI) / 180;
const DURACION_PUERTAS = 0.6;
const DURACION_CAMARA = 0.45;

export type Modelo = {
  piezas: Pieza[];
  color: string;
  cubierta?: Cubierta;
  /** Modelo y terminación; el modelo decide la forma que se dibuja (barra, perilla, gola…). */
  tirador?: Tirador;
  /** 'atras': solo el muro del fondo; 'L': también el muro izquierdo. */
  muros: 'atras' | 'L';
  /** Refrigerador y cocina de pie: se dibujan como silueta de referencia. */
  huecos?: Hueco[];
};

const NOMBRE_HUECO: Record<Hueco['tipo'], string> = { refrigerador: 'Refrigerador', cocina: 'Cocina' };
const materialHueco = new MeshBasicMaterial({ color: 0x737373, transparent: true, opacity: 0.1, depthWrite: false });
const lineaHueco = new LineBasicMaterial({ color: 0x737373 });

type Movible = { pivote: Object3D; base: Vector3; angulo?: number; desplazamiento?: Vector3 };
type VistaCamara = Vista | 'inicial';

const DIRECCIONES: Record<VistaCamara, Vector3> = {
  inicial: new Vector3(0.55, 0.3, 1).normalize(),
  frente: new Vector3(0, 0.1, 1).normalize(),
  lateral: new Vector3(1, 0.12, 0).normalize(),
  aerea: new Vector3(0, 1, 0.3).normalize(),
};

const formatoCm = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 });

/** Caja con UV en cm / TESELA, para que la veta y el grano no se estiren. */
function caja(w: number, h: number, d: number): BoxGeometry {
  const g = new BoxGeometry(w * S, h * S, d * S);
  const uv = g.getAttribute('uv');
  const lados: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let cara = 0; cara < 6; cara++) {
    for (let k = 0; k < 4; k++) {
      const i = cara * 4 + k;
      uv.setXY(i, (uv.getX(i) * lados[cara][0]) / TESELA, (uv.getY(i) * lados[cara][1]) / TESELA);
    }
  }
  return g;
}

function liberar(grupo: Group) {
  grupo.traverse((o) => {
    if (o instanceof Mesh || o instanceof LineSegments) o.geometry.dispose();
    if (o instanceof Sprite) {
      o.material.map?.dispose();
      o.material.dispose();
    }
  });
  grupo.clear();
}

function etiqueta(texto: string, altoM: number): Sprite {
  const c = document.createElement('canvas');
  const x = c.getContext('2d')!;
  const fuente = '600 56px Montserrat, "Helvetica Neue", Arial, sans-serif';
  x.font = fuente;
  const ancho = Math.ceil(x.measureText(texto).width) + 36;
  c.width = ancho;
  c.height = 84;
  x.font = fuente;
  x.fillStyle = 'rgba(255,255,255,0.92)';
  x.fillRect(0, 0, ancho, 84);
  x.fillStyle = '#000000';
  x.textBaseline = 'middle';
  x.fillText(texto, 18, 44);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  const s = new Sprite(new SpriteMaterial({ map: t, depthTest: false }));
  s.renderOrder = 10;
  s.scale.set((altoM * ancho) / 84, altoM, 1);
  return s;
}

export class Escena {
  private renderer: WebGLRenderer;
  private escena = new Scene();
  private camara = new PerspectiveCamera(38, 1, 0.05, 60);
  private controles: OrbitControls;
  private luz = new DirectionalLight(0xfff6ea, 2.4);
  private mueble = new Group();
  private entorno = new Group();
  private cotas = new Group();
  private movibles: Movible[] = [];
  private medidas = { ancho: 1, alto: 1, fondo: 1 };
  private centro = { x: 0, z: 0 };
  private objetivo = new Vector3();
  private abierto = 0;
  private objetivoAbierto = 0;
  private viaje: { desde: Vector3; hasta: Vector3; t: number } | null = null;
  private pendiente = false;
  private ultimo = 0;
  private tipoActual = '';
  private observador: ResizeObserver;
  private quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private host: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    host.prepend(this.renderer.domElement);

    this.escena.background = new Color('#e4e5e7');
    const pmrem = new PMREMGenerator(this.renderer);
    this.escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.escena.environmentIntensity = 0.4;
    pmrem.dispose();

    this.escena.add(new HemisphereLight(0xffffff, 0xcfc8bd, 0.35));
    this.luz.castShadow = true;
    this.luz.shadow.mapSize.set(2048, 2048);
    this.luz.shadow.bias = -0.0004;
    this.luz.shadow.normalBias = 0.02;
    this.luz.shadow.radius = 3;
    this.escena.add(this.luz, this.luz.target, this.mueble, this.entorno, this.cotas);
    this.cotas.visible = false;

    this.controles = new OrbitControls(this.camara, this.renderer.domElement);
    this.controles.enableDamping = true;
    this.controles.dampingFactor = 0.12;
    this.controles.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controles.enablePan = false;
    this.controles.addEventListener('change', this.pedir);

    this.observador = new ResizeObserver(() => this.ajustarTamano());
    this.observador.observe(host);
    this.ajustarTamano();
  }

  /** Reemplaza el mueble. Si cambia el tipo de mueble, la cámara vuelve a la vista inicial. */
  mostrar(m: Modelo) {
    liberar(this.mueble);
    this.movibles = [];
    const cajas = [...m.piezas, ...(m.huecos ?? [])];
    const xs = cajas.flatMap((p) => [p.x, p.x + p.w]);
    const ys = cajas.map((p) => p.y + p.h);
    const zs = cajas.flatMap((p) => [p.z, p.z + p.d]);
    const ancho = Math.max(...xs);
    const alto = Math.max(...ys);
    const fondo = Math.max(...zs);
    this.medidas = { ancho, alto, fondo };
    this.centro = { x: ancho / 2, z: fondo / 2 };

    for (const p of m.piezas) this.agregarPieza(p, m);
    for (const h of m.huecos ?? []) this.agregarHueco(h);
    this.aplicarApertura();
    this.armarEntorno(m.muros);
    this.armarCotas();

    const radio = 0.5 * Math.hypot(ancho, alto, fondo) * S;
    const sombra = this.luz.shadow.camera;
    sombra.left = sombra.bottom = -radio * 1.6;
    sombra.right = sombra.top = radio * 1.6;
    sombra.near = 0.1;
    sombra.far = radio * 8 + 6;
    sombra.updateProjectionMatrix();

    const tipo = `${m.muros}-${m.piezas.some((p) => p.tipo === 'cubierta') ? 'cocina' : 'closet'}`;
    this.objetivo.set(0, (alto / 2) * S, 0);
    this.luz.target.position.copy(this.objetivo);
    this.luz.position.copy(this.objetivo).add(new Vector3(1.5, 2.6, 2.3).multiplyScalar(Math.max(1, radio)));
    if (tipo !== this.tipoActual) {
      this.tipoActual = tipo;
      this.vista('inicial', false);
    } else {
      const direccion = this.camara.position.clone().sub(this.controles.target).normalize();
      this.controles.target.copy(this.objetivo);
      this.camara.position.copy(this.objetivo).addScaledVector(direccion, this.distancia());
      this.controles.update();
    }
    this.pedir();
  }

  abrir(si: boolean) {
    this.objetivoAbierto = si ? 1 : 0;
    if (this.quieto) {
      this.abierto = this.objetivoAbierto;
      this.aplicarApertura();
    }
    this.pedir();
  }

  verCotas(si: boolean) {
    this.cotas.visible = si;
    this.pedir();
  }

  vista(v: VistaCamara, animar = true) {
    const hasta = this.objetivo.clone().addScaledVector(DIRECCIONES[v], this.distancia());
    this.controles.target.copy(this.objetivo);
    if (!animar || this.quieto) {
      this.viaje = null;
      this.camara.position.copy(hasta);
      this.controles.update();
    } else {
      this.viaje = { desde: this.camara.position.clone(), hasta, t: 0 };
    }
    this.pedir();
  }

  /** Imagen de la vista actual (para la imagen de respaldo y la propuesta). */
  captura(): string {
    this.renderer.render(this.escena, this.camara);
    return this.renderer.domElement.toDataURL('image/jpeg', 0.86);
  }

  destruir() {
    this.observador.disconnect();
    this.controles.dispose();
    liberar(this.mueble);
    liberar(this.entorno);
    liberar(this.cotas);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ---------------------------------------------------------------------------

  private X = (x: number) => (x - this.centro.x) * S;
  private Y = (y: number) => y * S;
  private Z = (z: number) => (this.centro.z - z) * S;

  private distancia(): number {
    const { ancho, alto, fondo } = this.medidas;
    const radio = 0.5 * Math.hypot(ancho, alto, fondo) * S;
    const vertical = (this.camara.fov * Math.PI) / 360;
    const horizontal = Math.atan(Math.tan(vertical) * this.camara.aspect);
    return (radio / Math.sin(Math.min(vertical, horizontal))) * 1.02;
  }

  private materialDe(p: Pieza, m: Modelo) {
    if (p.tipo === 'cubierta') return materialCubierta(m.cubierta ?? CUBIERTA_POR_DEFECTO);
    if (p.tipo === 'barra') return materialMetal();
    if (p.id.endsWith('-fondo')) return materialFondo();
    return materialMelamina(m.color);
  }

  private agregarPieza(p: Pieza, m: Modelo) {
    const malla = new Mesh(caja(p.w, p.h, p.d), this.materialDe(p, m));
    malla.castShadow = true;
    malla.receiveShadow = true;
    const centro = new Vector3(this.X(p.x + p.w / 2), this.Y(p.y + p.h / 2), this.Z(p.z + p.d / 2));

    if (!p.abre) {
      malla.position.copy(centro);
      this.mueble.add(malla);
      return;
    }

    // Puertas y cajones cuelgan de un pivote para poder abrirlos.
    const pivote = new Group();
    const deFrente = p.d <= p.w; // la cara grande mira al frente; si no, mira a la derecha (muro B)
    const normal = deFrente ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0);
    let base = centro.clone();
    const movible: Movible = { pivote, base };

    if (p.abre === 'izq' || p.abre === 'der') {
      const izq = p.abre === 'izq';
      let tangente: Vector3;
      if (deFrente) {
        base = new Vector3(this.X(izq ? p.x : p.x + p.w), centro.y, this.Z(p.z + p.d));
        tangente = new Vector3(izq ? 1 : -1, 0, 0);
      } else {
        base = new Vector3(this.X(p.x), centro.y, this.Z(izq ? p.z : p.z + p.d));
        tangente = new Vector3(0, 0, izq ? -1 : 1);
      }
      // Gira hacia afuera: el sentido que lleva la tangente hacia la normal.
      const haciaAfuera = tangente.z * normal.x - tangente.x * normal.z > 0;
      movible.angulo = haciaAfuera ? ANGULO_PUERTA : -ANGULO_PUERTA;
    } else if (p.abre === 'tira') {
      movible.desplazamiento = normal.clone().multiplyScalar(Math.min(p.d * 0.7, 45) * S);
    } else if (p.abre === 'corre' && p.z === 0) {
      movible.desplazamiento = new Vector3(-p.x * S, 0, 0);
    }

    movible.base = base;
    pivote.position.copy(base);
    malla.position.copy(centro).sub(base);
    pivote.add(malla);
    const tirador = this.tirador(p, deFrente, m.tirador ?? TIRADOR_POR_DEFECTO);
    if (tirador) {
      tirador.position.sub(base);
      pivote.add(tirador);
    }
    this.mueble.add(pivote);
    if (movible.angulo !== undefined || movible.desplazamiento) this.movibles.push(movible);
  }

  /** Silueta del refrigerador o la cocina de pie, con su nombre. */
  private agregarHueco(h: Hueco) {
    const margen = 2;
    const g = caja(h.w - 2 * margen, h.h, h.d - margen);
    const silueta = new Mesh(g, materialHueco);
    const centro = new Vector3(this.X(h.x + h.w / 2), this.Y(h.h / 2), this.Z(h.z + margen + (h.d - margen) / 2));
    silueta.position.copy(centro);
    const bordes = new LineSegments(new EdgesGeometry(g), lineaHueco);
    bordes.position.copy(centro);
    // Mismo tamaño de letra que las cotas, para que se lea también en el celular.
    const { ancho, alto, fondo } = this.medidas;
    const nombre = etiqueta(NOMBRE_HUECO[h.tipo], Math.max(0.07, Math.hypot(ancho, alto, fondo) * S * 0.045));
    nombre.position.set(centro.x, this.Y(Math.min(h.h / 2, 60)), this.Z(h.z + margen));
    this.mueble.add(silueta, bordes, nombre);
  }

  /**
   * El tirador según la forma de su modelo, en el color de su terminación. Se arma sobre la cara del
   * frente: u corre a lo ancho de la cara, y hacia arriba y z hacia afuera (todo en cm).
   * Barras, arcos, perillas y embutidos: verticales en las puertas y horizontales en los cajones.
   * Perfiles y golas: en el canto de arriba (abajo en los aéreos); en las puertas altas del clóset,
   * a lo largo del canto que abre.
   */
  private tirador(p: Pieza, deFrente: boolean, t: Tirador): Group | null {
    const forma = MODELOS_TIRADOR.find((x) => x.clave === t.modelo)?.forma ?? 'barra';
    const cajon = p.abre === 'tira';
    if (forma === 'oculto' || (cajon && p.z < 2.5)) return null; // cajón interior: se abre con la mano por debajo

    const ancho = deFrente ? p.w : p.d; // ancho de la cara
    // El canto que abre: al inicio de la cara (u = 0) o al final (u = ancho).
    const alInicio = deFrente ? p.abre === 'der' || (p.abre === 'corre' && p.x === 0) : p.abre !== 'izq';
    const aereo = p.y >= 140;
    const alta = !cajon && p.h > 100;

    const g = new Group();
    g.position.set(this.X(deFrente ? p.x : p.x + p.w), 0, this.Z(p.z));
    if (!deFrente) g.rotation.y = Math.PI / 2;
    const metal = materialTirador(t.acabado);
    const poner = (geo: BufferGeometry, mat: typeof metal, u: number, y: number, z: number) => {
      const malla = new Mesh(geo, mat);
      malla.position.set(u * S, y * S, z * S);
      malla.castShadow = true;
      g.add(malla);
      return malla;
    };
    const bloque = (w: number, h: number, d: number) => new BoxGeometry(w * S, h * S, d * S);
    const tubo = (r: number, largo: number) => new CylinderGeometry(r * S, r * S, largo * S, 20);

    if (forma === 'perfil' || forma === 'gola') {
      // Franja a lo largo del canto: 1,5 cm que sobresale (perfil) o 3 cm hundidos (gola).
      const grosor = forma === 'perfil' ? 1.5 : 3;
      const largo = alta ? p.h : ancho;
      const vertical = alta;
      const borde = (desde: number) => (vertical ? (alInicio ? desde : ancho - desde) : aereo ? p.y + desde : p.y + p.h - desde);
      const franja = (g1: number, d: number, mat: typeof metal, desde: number, z: number) => {
        const geo = vertical ? bloque(g1, largo, d) : bloque(largo, g1, d);
        if (vertical) poner(geo, mat, borde(desde), p.y + p.h / 2, z);
        else poner(geo, mat, ancho / 2, borde(desde), z);
      };
      if (forma === 'perfil') franja(grosor, 1, metal, grosor / 2, 0.5);
      else {
        franja(grosor, 0.1, materialRanura(), grosor / 2, 0.05);
        franja(0.5, 0.2, metal, grosor - 0.25, 0.1); // el labio de la gola, en su terminación
      }
      return g;
    }

    // Barras, arcos, perillas y embutidos van en el mismo lugar que el tirador de barra de siempre.
    const largo = cajon ? Math.min(ancho * 0.4, 32) : Math.min(20, p.h * 0.3);
    let u: number, y: number;
    if (cajon) {
      u = ancho / 2;
      y = p.y + p.h - 4.4;
    } else {
      const arriba = p.y + p.h;
      let desde: number;
      if (aereo) desde = p.y + 6; // aéreo: tirador abajo
      else if (arriba <= 92) desde = arriba - 6 - largo; // mueble bajo: tirador arriba
      else desde = Math.min(Math.max(105 - largo / 2, p.y + 6), arriba - 6 - largo);
      y = desde + largo / 2;
      u = alInicio ? 3.6 : ancho - 3.6;
    }
    const horizontal = cajon;
    const acostar = (m: Mesh) => (horizontal ? (m.rotation.z = Math.PI / 2) : null);

    if (forma === 'perilla') {
      poner(tubo(1.5, 2), metal, u, y, 1).rotation.x = Math.PI / 2;
    } else if (forma === 'embutido') {
      const [w, h] = horizontal ? [8, 2] : [2, 8];
      poner(bloque(w, h, 0.1), metal, u, y, 0.05);
      poner(bloque(w - 1.2, h - 1.2, 0.1), materialRanura(), u, y, 0.1);
    } else if (forma === 'arco') {
      acostar(poner(tubo(0.5, largo), metal, u, y, 2.2));
      for (const lado of [-1, 1]) {
        const du = horizontal ? (lado * (largo - 1)) / 2 : 0;
        const dy = horizontal ? 0 : (lado * (largo - 1)) / 2;
        poner(tubo(0.45, 2.2), metal, u + du, y + dy, 1.1).rotation.x = Math.PI / 2;
      }
    } else if (forma === 'barra-cuadrada') {
      poner(horizontal ? bloque(largo, 1.3, 1.3) : bloque(1.3, largo, 1.3), metal, u, y, 0.85);
    } else {
      acostar(poner(tubo(0.6, largo), metal, u, y, 0.9));
    }
    return g;
  }

  private aplicarApertura() {
    const t = this.abierto;
    const suave = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    for (const m of this.movibles) {
      if (m.angulo !== undefined) m.pivote.rotation.y = m.angulo * suave;
      if (m.desplazamiento) m.pivote.position.copy(m.base).addScaledVector(m.desplazamiento, suave);
    }
  }

  private armarEntorno(muros: Modelo['muros']) {
    liberar(this.entorno);
    const { ancho, fondo } = this.medidas;
    const altoMuro = Math.max(270, this.medidas.alto + 30);

    const piso = new Mesh(new PlaneGeometry((ancho + 500) * S, (fondo + 500) * S), materialPiso());
    piso.rotation.x = -Math.PI / 2;
    piso.position.set(0, 0, this.Z(fondo) + ((fondo + 500) * S) / 2);
    piso.receiveShadow = true;

    const atras = new Mesh(new PlaneGeometry((ancho + 400) * S, altoMuro * S), materialMuro());
    atras.position.set(0, (altoMuro / 2) * S, this.Z(fondo));
    atras.receiveShadow = true;
    this.entorno.add(piso, atras);

    if (muros === 'L') {
      const largo = (fondo + 250) * S;
      const izquierdo = new Mesh(new PlaneGeometry(largo, altoMuro * S), materialMuro());
      izquierdo.rotation.y = Math.PI / 2;
      izquierdo.position.set(this.X(0), (altoMuro / 2) * S, this.Z(fondo) + largo / 2);
      izquierdo.receiveShadow = true;
      this.entorno.add(izquierdo);
    }
  }

  private armarCotas() {
    liberar(this.cotas);
    const { ancho, alto, fondo } = this.medidas;
    const separacion = 12;
    const tic = 4;
    const altoTexto = Math.max(0.07, Math.hypot(ancho, alto, fondo) * S * 0.055);
    const puntos: number[] = [];
    const linea = (a: Vector3, b: Vector3) => puntos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    const v = (x: number, y: number, z: number) => new Vector3(this.X(x), this.Y(y), this.Z(z));
    const yArriba = alto + separacion;
    const xDerecha = ancho + separacion;

    // Ancho, sobre el borde de arriba al frente.
    linea(v(0, yArriba, 0), v(ancho, yArriba, 0));
    linea(v(0, yArriba - tic, 0), v(0, yArriba + tic, 0));
    linea(v(ancho, yArriba - tic, 0), v(ancho, yArriba + tic, 0));
    // Alto, por el lado derecho al frente.
    linea(v(xDerecha, 0, 0), v(xDerecha, alto, 0));
    linea(v(xDerecha - tic, 0, 0), v(xDerecha + tic, 0, 0));
    linea(v(xDerecha - tic, alto, 0), v(xDerecha + tic, alto, 0));
    // Fondo, arriba a la derecha.
    linea(v(xDerecha, yArriba, 0), v(xDerecha, yArriba, fondo));
    linea(v(xDerecha - tic, yArriba, 0), v(xDerecha + tic, yArriba, 0));
    linea(v(xDerecha - tic, yArriba, fondo), v(xDerecha + tic, yArriba, fondo));

    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(puntos, 3));
    this.cotas.add(new LineSegments(g, new LineBasicMaterial({ color: 0x000000 })));

    const textos: [string, Vector3][] = [
      [`${formatoCm.format(ancho)} cm`, v(ancho / 2, yArriba + 6, 0)],
      [`${formatoCm.format(alto)} cm`, v(xDerecha + 6, alto / 2, 0)],
      [`${formatoCm.format(fondo)} cm`, v(xDerecha + 6, yArriba + 6, fondo / 2)],
    ];
    for (const [texto, lugar] of textos) {
      const s = etiqueta(texto, altoTexto);
      s.position.copy(lugar);
      this.cotas.add(s);
    }
  }

  private ajustarTamano() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camara.aspect = w / h;
    this.camara.updateProjectionMatrix();
    this.pedir();
  }

  private pedir = () => {
    if (this.pendiente) return;
    this.pendiente = true;
    requestAnimationFrame(this.cuadro);
  };

  private cuadro = (ahora: number) => {
    this.pendiente = false;
    const dt = this.ultimo ? Math.min((ahora - this.ultimo) / 1000, 0.05) : 1 / 60;
    this.ultimo = ahora;
    let sigue = false;

    if (this.abierto !== this.objetivoAbierto) {
      const paso = dt / DURACION_PUERTAS;
      this.abierto =
        this.objetivoAbierto > this.abierto
          ? Math.min(this.objetivoAbierto, this.abierto + paso)
          : Math.max(this.objetivoAbierto, this.abierto - paso);
      this.aplicarApertura();
      sigue = true;
    }

    if (this.viaje) {
      this.viaje.t = Math.min(1, this.viaje.t + dt / DURACION_CAMARA);
      const k = 1 - (1 - this.viaje.t) ** 3;
      this.camara.position.lerpVectors(this.viaje.desde, this.viaje.hasta, k);
      if (this.viaje.t >= 1) this.viaje = null;
      sigue = true;
    }

    if (this.controles.update(dt)) sigue = true;
    this.renderer.render(this.escena, this.camara);
    if (sigue) this.pedir();
    else this.ultimo = 0;
  };
}
