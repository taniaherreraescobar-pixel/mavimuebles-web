import {
  Box3,
  BufferGeometry,
  CanvasTexture,
  Color,
  CustomToneMapping,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  Ray,
  Scene,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type IdFila, mueble, type TipoMueble } from '../../lib/disenador/catalogo';
import type { Diseno } from '../../lib/disenador/diseno';
import { type Armado, armar, type Caja, contorno, deLado, type Mira, type Pieza, type Zona } from '../../lib/disenador/piezas';
import { CUBIERTA_POR_DEFECTO } from '../../lib/materiales';
import { materialCubierta, materialFondo, materialMelamina, materialMetal, prepararMateriales } from './materiales';
import { armarTirador, calado, type Frente, frenteDe, frentePara, lugarParaMirar } from './tiradores3d';
import { crearAmbiente } from './visor/ambiente';
import { MedidorDeGiro, type Nivel } from './visor/calidad';
import { encuadrar } from './visor/encuadre';
import { decorar } from './visor/decoracion';
import { cubiertaCalada, dibujarEquipo } from './visor/equipos';
import { corrimientoDe, placa, placaConHueco, S } from './visor/geometrias';
import { bajarManilla, manilla } from './visor/manillas';
import { dibujarMascaras } from './visor/mascaras';
import { halton, Refinado } from './visor/refinado';
import { armarSala } from './visor/sala';
import { instalarTono } from './visor/tono';

const ANGULO_PUERTA = (100 * Math.PI) / 180;
const DURACION_PUERTAS = 0.6;
const DURACION_CAMARA = 0.6;
const FOV = 30;
/** Entre dos muros se mira de más cerca y con más ángulo, como en una foto de interior: así se ven los frentes de los lados. */
const FOV_ENTRE_MUROS = 48;
/** Centímetros que se le quitan a cada puerta para que se note la separación. */
const JUNTA = 0.2;
/** Parte de la pantalla que ocupa el mueble. */
const MARGEN = 0.84;
/** Alto que ocupan los botones de arriba y de abajo sobre el visor, en píxeles. */
const BOTONES = 150;

/** Tomas que se promedian cuando la vista queda quieta, y desde cuál se empiezan a mostrar. */
const TOMAS = 64;
const TOMAS_ANTES_DE_MOSTRAR = 10;
/** El render final no demora mucho más que esto, en milisegundos. */
const TOPE_RENDER = 20_000;
/** Si dibujar una toma demora más que esto (en segundos), el equipo no está para afinar la imagen. */
const TOMA_LENTA = 0.12;

/**
 * Luz de la pieza: el ventanal que queda detrás de quien mira da la forma, el cielo rellena, el piso devuelve un poco
 * de luz tibia hacia arriba y las ventanas de la cocina dejan entrar la suya.
 */
const VENTANA = { color: new Color('#fffaf4'), fuerza: 1.55 };
const CIELO = { color: new Color('#f3f6ff'), fuerza: 2.35 };
const REBOTE = { color: new Color('#f1dfc9'), fuerza: 0.85 };
const AFUERA = { color: new Color('#f4f8ff'), fuerza: 2.1 };
/** Qué luz lleva cada toma, en orden: el promedio de cada vuelta de 8 ya tiene de todas. */
type Luz = 'ventanal' | 'cielo' | 'rebote' | 'afuera';
const VUELTA: Luz[] = ['ventanal', 'ventanal', 'rebote', 'cielo', 'cielo', 'cielo', 'cielo', 'cielo'];
const VUELTA_CON_VENTANA: Luz[] = ['ventanal', 'cielo', 'rebote', 'afuera', 'ventanal', 'cielo', 'cielo', 'afuera'];
/** Relleno parejo: con la vista en movimiento reemplaza al cielo; quieta, solo aclara los rincones. */
const RELLENO = { moviendo: 1.85, quieto: 0.4, entreMuros: 0.95 };

type Movible = { pivote: Object3D; base: Vector3; angulo?: number; desplazamiento?: Vector3 };
export type Vista = 'inicial' | 'frente' | 'lateral' | 'aerea' | 'manilla';
/** Un módulo del diseño: su fila y su número de izquierda a derecha. */
export type Lugar = { fila: IdFila; i: number };

/**
 * Desde dónde mira la cámara. Va casi a la altura del centro del mueble, como en una foto de arquitectura:
 * así los costados se ven derechos. La cocina recta se mira desde la izquierda, con el refrigerador al fondo.
 */
const DIRECCIONES = {
  alto: {
    inicial: new Vector3(0.5, 0.03, 1),
    frente: new Vector3(0, 0.02, 1),
    lateral: new Vector3(1, 0.06, 0.12),
    aerea: new Vector3(0.25, 0.75, 1),
  },
  cocina: {
    inicial: new Vector3(-0.42, 0.13, 1),
    frente: new Vector3(0, 0.08, 1),
    lateral: new Vector3(-1, 0.2, 0.35),
    aerea: new Vector3(-0.2, 0.95, 1),
  },
  L: {
    inicial: new Vector3(0.4, 0.17, 1),
    frente: new Vector3(0, 0.1, 1),
    lateral: new Vector3(1, 0.2, 0.3),
    aerea: new Vector3(0.2, 0.95, 1),
  },
  U: {
    inicial: new Vector3(0.08, 0.27, 1),
    frente: new Vector3(0, 0.12, 1),
    lateral: new Vector3(0.3, 0.35, 1),
    aerea: new Vector3(0, 1.5, 1),
  },
  // Con la península a la derecha; a la izquierda se mira en espejo.
  peninsula: {
    inicial: new Vector3(-0.55, 0.32, 1),
    frente: new Vector3(0, 0.25, 1),
    lateral: new Vector3(1, 0.3, 0.5),
    aerea: new Vector3(-0.2, 1.15, 1),
  },
  isla: {
    inicial: new Vector3(-0.72, 0.42, 1),
    frente: new Vector3(0, 0.3, 1),
    lateral: new Vector3(-1, 0.22, 0.12),
    aerea: new Vector3(-0.2, 1.15, 1),
  },
  bajo: {
    inicial: new Vector3(-0.45, 0.2, 1),
    frente: new Vector3(0, 0.08, 1),
    lateral: new Vector3(-1, 0.22, 0.4),
    aerea: new Vector3(-0.2, 0.95, 1),
  },
} satisfies Record<string, Record<Exclude<Vista, 'manilla'>, Vector3>>;

const CAMARA: Record<TipoMueble, keyof typeof DIRECCIONES> = {
  'cocina-lineal': 'cocina',
  'cocina-l': 'L',
  'cocina-u': 'U',
  'cocina-paralela': 'U',
  'cocina-peninsula': 'peninsula',
  'cocina-isla': 'isla',
  'torre-despensa': 'alto',
  closet: 'alto',
  'walk-in': 'alto',
  escritorio: 'bajo',
  'mueble-tv': 'bajo',
  repisas: 'bajo',
  recibidor: 'bajo',
};

/** Celeste de la marca, para el marco del módulo elegido. */
const CELESTE = new Color('#17d4df');
/** Más que esto (en píxeles) es girar la vista, no tocar un módulo. */
const TOQUE = 6;

const formatoCm = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 });

function liberar(grupo: Group) {
  grupo.traverse((o) => {
    if ((o instanceof Mesh || o instanceof LineSegments) && !o.userData.compartida) o.geometry.dispose();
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
  const fuente = '600 56px "Montserrat Variable", Montserrat, "Helvetica Neue", Arial, sans-serif';
  x.font = fuente;
  const ancho = Math.ceil(x.measureText(texto).width) + 36;
  c.width = ancho;
  c.height = 84;
  x.font = fuente;
  x.fillStyle = 'rgba(255,255,255,0.94)';
  x.fillRect(0, 0, ancho, 84);
  x.fillStyle = '#000000';
  x.textBaseline = 'middle';
  x.fillText(texto, 18, 44);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  const s = new Sprite(new SpriteMaterial({ map: t, depthTest: false, toneMapped: false }));
  s.renderOrder = 10;
  s.scale.set((altoM * ancho) / 84, altoM, 1);
  return s;
}

/** Hacia dónde corre la veta: parada en frentes y costados, a lo largo en lo que va acostado. */
function vetaDe(p: Pieza): 'x' | 'y' | 'z' {
  const acostada = p.tipo === 'cubierta' || p.tipo === 'zocalo' || (p.tipo === 'repisa' || p.tipo === 'casco' ? p.h < Math.min(p.w, p.d) : false);
  if (!acostada) return 'y';
  return p.w >= p.d ? 'x' : 'z';
}

export type OpcionesEscena = {
  nivel: Nivel;
  /** Avisa si el visor bajó solo a calidad liviana, para que el selector lo muestre. */
  alCambiarNivel?: (n: Nivel) => void;
  /** La persona tocó un módulo (o el vacío: null). */
  alElegir?: (l: Lugar | null) => void;
};

export class Escena {
  private renderer: WebGLRenderer;
  private escena = new Scene();
  private camara = new PerspectiveCamera(FOV, 1, 0.05, 60);
  private controles: OrbitControls;
  private luz = new DirectionalLight();
  private relleno = new HemisphereLight(0xffffff, 0xe9e5df, RELLENO.moviendo);
  private mueble = new Group();
  private entorno = new Group();
  /** Muros y cielo: dan sombra solo cuando la luz viene de afuera. */
  private tapan: Mesh[] = [];
  private adornos = new Group();
  /** Mientras se hace el render final, el visor no dibuja nada más. */
  private ocupado = false;
  private cotas = new Group();
  private refinado: Refinado | null = null;
  private nivel: Nivel;
  private alCambiarNivel?: (n: Nivel) => void;
  private medidor = new MedidorDeGiro();

  private diseno: Diseno | null = null;
  private armado: Armado | null = null;
  /** Marco celeste del módulo elegido. */
  private marca = new Group();
  private elegido: Lugar | null = null;
  private alElegir?: (l: Lugar | null) => void;
  private movibles: Movible[] = [];
  /** Lo que se ve, en cm: `desde` es el borde de abajo (las repisas no llegan al piso). */
  private medidas = { ancho: 1, alto: 1, fondo: 1, desde: 0 };
  private centro = { x: 0, z: 0 };
  private objetivo = new Vector3();
  /** Las esquinas de todo lo dibujado, para encuadrarlo. */
  private bordes: Vector3[] = [];
  private radio = 1;
  /** Media anchura de lo que cubre la sombra, en metros. */
  private alcance = 1;
  private abierto = 0;
  private objetivoAbierto = 0;
  private viaje: { desde: Vector3; hasta: Vector3; miraDesde: Vector3; miraHasta: Vector3; t: number } | null = null;
  /** La manilla que se muestra de cerca y hacia dónde mira su puerta. */
  private lugarManilla: { punto: Vector3; normal: Vector3; lejos: number } | null = null;
  private vistaActual: Vista | 'libre' = 'inicial';

  private sucio = true;
  private toma = 0;
  private tomaLenta = false;
  private agendado = 0;
  private ultimo = 0;
  private tipoActual = '';
  private observador: ResizeObserver;
  private quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    private host: HTMLElement,
    { nivel, alCambiarNivel, alElegir }: OpcionesEscena,
  ) {
    this.nivel = nivel;
    this.alCambiarNivel = alCambiarNivel;
    this.alElegir = alElegir;
    instalarTono();
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = CustomToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    // Las sombras se calculan solo cuando algo cambia: girar la vista no las recalcula.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    host.prepend(this.renderer.domElement);

    const ambiente = crearAmbiente(this.renderer);
    prepararMateriales({ mascaras: dibujarMascaras(this.renderer, nivel), ambiente, nivel });
    this.escena.background = new Color('#dddad4');
    this.escena.environment = ambiente;
    this.escena.environmentIntensity = 0.22;

    this.luz.castShadow = true;
    const lado = nivel === 'alta' ? 2048 : 1024;
    this.luz.shadow.mapSize.set(lado, lado);
    this.luz.shadow.bias = -0.0004;
    this.luz.shadow.normalBias = 0.012;
    this.luz.shadow.radius = 4;
    this.escena.add(this.luz, this.luz.target, this.relleno, this.mueble, this.entorno, this.adornos, this.cotas, this.marca);
    this.cotas.visible = false;

    this.controles = new OrbitControls(this.camara, this.renderer.domElement);
    this.controles.enableDamping = true;
    this.controles.dampingFactor = 0.12;
    this.controles.maxPolarAngle = Math.PI / 2 - 0.03;
    this.controles.enablePan = false;
    this.controles.addEventListener('change', this.pedir);
    this.controles.addEventListener('start', this.alTomar);

    this.escucharToques();
    this.ponerNivel(nivel);
    this.observador = new ResizeObserver(() => this.ajustarTamano());
    this.observador.observe(host);
    this.ajustarTamano();
  }

  get calidad(): Nivel {
    return this.nivel;
  }

  /** Alta o liviana. Las texturas quedan como al abrir; cambian la nitidez y el afinado de sombras. */
  ponerNivel(nivel: Nivel) {
    this.nivel = nivel;
    this.renderer.setPixelRatio(nivel === 'alta' ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, 1.5));
    if (nivel === 'alta') {
      this.refinado ??= new Refinado(this.renderer);
      this.tomaLenta = false;
    } else {
      this.refinado?.liberar();
      this.refinado = null;
    }
    this.ajustarTamano();
  }

  /** Reemplaza el mueble. Si cambia el tipo de mueble, la cámara vuelve a la vista inicial. */
  mostrar(d: Diseno) {
    this.diseno = d;
    const m = armar(d);
    this.armado = m;
    this.pedirManilla(d.materiales.tirador.modelo);
    liberar(this.mueble);
    this.movibles = [];
    this.lugarManilla = null;
    const { ancho, alto, fondo } = m.medidas;
    const base = Math.min(...[...m.piezas, ...m.equipos].map((p) => p.y));
    this.medidas = { ancho, alto, fondo, desde: base > 20 && Number.isFinite(base) ? base - 15 : 0 };
    this.centro = { x: ancho / 2, z: fondo / 2 };

    this.armarMueble(m);
    for (const e of m.equipos) {
      const g = this.marco(e);
      g.position.y = this.Y(e.y);
      g.add(dibujarEquipo(e));
      this.mueble.add(g);
    }
    this.aplicarApertura();
    liberar(this.entorno);
    this.tapan = armarSala(this.entorno, m, this.X, this.Z);
    this.armarCotas();
    this.armarMarca();

    const { desde } = this.medidas;
    this.radio = 0.5 * Math.hypot(ancho, alto - desde, fondo) * S;
    this.bordes = [...m.piezas, ...m.equipos, ...m.zonas.filter((z) => z.parte === 'abajo')].flatMap((c) =>
      [c.x, c.x + c.w].flatMap((x) => [c.y, c.y + c.h].flatMap((y) => [c.z, c.z + c.d].map((z) => new Vector3(this.X(x), this.Y(y), this.Z(z))))),
    );
    this.objetivo.set(0, ((alto + desde) / 2) * S, 0);
    this.enfocarSombras(this.objetivo, this.radio * 1.9);
    // No se puede mirar desde detrás de un muro lateral.
    const { izq, der } = m.muros;
    this.camara.fov = izq && der ? FOV_ENTRE_MUROS : FOV;
    this.camara.updateProjectionMatrix();
    this.controles.minAzimuthAngle = izq ? (der ? -0.32 : -0.12) : -1.45;
    this.controles.maxAzimuthAngle = der ? (izq ? 0.32 : 0.12) : 1.45;

    const tipo = `${d.tipo}-${izq}-${der}-${d.opciones.lado}`;
    if (tipo !== this.tipoActual) {
      this.tipoActual = tipo;
      this.vista('inicial', false);
    } else if (this.vistaActual === 'libre') {
      const direccion = this.camara.position.clone().sub(this.controles.target).normalize();
      const { centro, distancia } = this.encuadre(direccion);
      this.controles.target.copy(centro);
      this.camara.position.copy(centro).addScaledVector(direccion, distancia);
      this.controles.update();
    } else this.vista(this.vistaActual, false);
    this.pedir();
  }

  /** Marca un módulo con el marco celeste; null lo saca. */
  elegir(l: Lugar | null) {
    if (l?.fila === this.elegido?.fila && l?.i === this.elegido?.i) return;
    this.elegido = l;
    this.armarMarca();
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

  vista(v: Vista, animar = true) {
    this.vistaActual = v;
    let mira = this.objetivo;
    let hasta: Vector3;
    if (v === 'manilla' && this.lugarManilla) {
      const { punto, normal } = this.lugarManilla;
      mira = punto;
      const costado = new Vector3(0, 1, 0).cross(normal);
      hasta = normal.clone().addScaledVector(costado, 0.62).add(new Vector3(0, 0.32, 0)).normalize();
      hasta.multiplyScalar(this.distanciaManilla() / Math.min(1, this.camara.aspect)).add(punto);
      this.enfocarSombras(punto, 0.7);
    } else {
      this.enfocarSombras(this.objetivo, this.radio * 1.9);
      const d = this.direcciones[v === 'manilla' ? 'inicial' : v].clone().normalize();
      // En el celular los botones de vista van sobre el visor: el mueble sube un poco para que no lo tapen.
      const { centro, distancia } = this.encuadre(d);
      mira = centro;
      hasta = mira.clone().addScaledVector(d, distancia);
    }
    this.controles.minDistance = 0.3;
    this.controles.maxDistance = this.encuadre(this.direcciones.frente.clone().normalize()).distancia * 1.7;
    if (!animar || this.quieto) {
      this.viaje = null;
      this.controles.target.copy(mira);
      this.camara.position.copy(hasta);
      this.controles.update();
    } else {
      this.viaje = { desde: this.camara.position.clone(), hasta, miraDesde: this.controles.target.clone(), miraHasta: mira.clone(), t: 0 };
    }
    this.pedir();
  }

  /** Imagen de la vista actual, afinada y al tamaño pedido (para las imágenes fijas de la web). */
  captura(ancho = 1600, alto = 1200, tomas = 64, conMarca = false, conDecoracion = false): HTMLCanvasElement {
    const taller = this.montar(ancho, alto, conMarca, conDecoracion);
    for (let i = 0; i < tomas; i++) taller.tomar(i);
    taller.revelar();
    taller.cerrar();
    return taller.lienzo;
  }

  /**
   * El render final: la vista actual, ambientada y con muchas más tomas que el visor. Va de a poco para no trabar el
   * teléfono, y el lienzo se puede mirar mientras se aclara. Devuelve null si se cancela.
   */
  async render(ancho: number, alto: number, tomas: number, avisar: (lienzo: HTMLCanvasElement, avance: number) => void, senal: AbortSignal): Promise<HTMLCanvasElement | null> {
    if (this.ocupado) return null;
    this.viaje = null;
    const taller = this.montar(ancho, alto, false, true);
    try {
      let mostrado = 0;
      const partida = performance.now();
      for (let i = 0; i < tomas; ) {
        const inicio = performance.now();
        // Tandas cortas: la página sigue respondiendo.
        do taller.tomar(i++);
        while (i < tomas && performance.now() - inicio < 40);
        if (i >= VUELTA.length && (i === tomas || i >= mostrado * 1.35)) {
          mostrado = i;
          taller.revelar();
        }
        avisar(taller.lienzo, i / tomas);
        await new Promise((r) => setTimeout(r));
        if (senal.aborted) return null;
        // En un equipo lento se queda con las vueltas completas que alcanzó a dar.
        if (performance.now() - partida > TOPE_RENDER && i >= 32) tomas = Math.min(tomas, Math.ceil(i / VUELTA.length) * VUELTA.length);
      }
      return taller.lienzo;
    } finally {
      taller.cerrar();
    }
  }

  /** Prepara el visor para una imagen fija y lo deja como estaba al cerrar. */
  private montar(ancho: number, alto: number, conMarca: boolean, conDecoracion: boolean) {
    const refinado = new Refinado(this.renderer);
    const antes = { posicion: this.camara.position.clone(), giro: this.camara.quaternion.clone(), aspecto: this.camara.aspect, cotas: this.cotas.visible, razon: this.renderer.getPixelRatio() };
    this.ocupado = true;
    // El lienzo del visor cambia de tamaño mientras tanto: se esconde para que no se vea deformado.
    this.renderer.domElement.style.visibility = 'hidden';
    this.marca.visible = conMarca;
    if (conDecoracion) this.cotas.visible = false;
    if (conDecoracion && this.diseno && this.armado && mueble(this.diseno.tipo).cubierta) decorar(this.adornos, this.diseno, this.armado, (z) => this.marco(z));
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(ancho, alto, false);
    this.camara.aspect = ancho / alto;
    this.camara.updateProjectionMatrix();
    if (this.vistaActual !== 'libre' && this.vistaActual !== 'manilla') {
      const d = this.camara.position.clone().sub(this.controles.target).normalize();
      const { centro, distancia } = this.encuadre(d, true);
      this.camara.position.copy(centro).addScaledVector(d, distancia);
      this.camara.lookAt(centro);
    } else {
      // Misma mirada: lo que se veía a lo ancho sigue cabiendo a lo ancho.
      this.camara.position.sub(this.controles.target).multiplyScalar(antes.aspecto / this.camara.aspect).add(this.controles.target);
    }
    this.camara.updateMatrixWorld();
    refinado.tamano(ancho, alto);
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    return {
      lienzo,
      tomar: (i: number) => {
        this.iluminar(i);
        refinado.agregar(this.escena, this.camara, i);
      },
      revelar: () => {
        refinado.mostrar(1);
        lienzo.getContext('2d')!.drawImage(this.renderer.domElement, 0, 0);
      },
      cerrar: () => {
        refinado.liberar();
        liberar(this.adornos);
        this.marca.visible = true;
        this.cotas.visible = antes.cotas;
        this.ocupado = false;
        this.renderer.domElement.style.visibility = '';
        this.renderer.setPixelRatio(antes.razon);
        this.camara.position.copy(antes.posicion);
        this.camara.quaternion.copy(antes.giro);
        const libre = this.vistaActual === 'libre' || this.vistaActual === 'manilla';
        this.ajustarTamano();
        if (!libre) return;
        this.camara.position.copy(antes.posicion);
        this.controles.update();
      },
    };
  }

  destruir() {
    cancelAnimationFrame(this.agendado);
    this.observador.disconnect();
    this.controles.dispose();
    for (const g of [this.mueble, this.entorno, this.adornos, this.cotas, this.marca]) liberar(g);
    this.refinado?.liberar();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ---------------------------------------------------------------------------

  private X = (x: number) => (x - this.centro.x) * S;
  private Y = (y: number) => y * S;
  private Z = (z: number) => (this.centro.z - z) * S;

  private get direcciones() {
    const { izq, der } = this.armado?.muros ?? {};
    const cual = DIRECCIONES[izq !== der ? 'L' : this.diseno ? CAMARA[this.diseno.tipo] : 'alto'];
    // El dibujo parte de la esquina a la izquierda y de la península a la derecha: del otro lado se mira en espejo.
    if (!der && !(this.diseno?.tipo === 'cocina-peninsula' && this.diseno.opciones.lado === 'izq')) return cual;
    if (izq) return cual;
    const espejo = (v: Vector3) => new Vector3(-v.x, v.y, v.z);
    return { inicial: espejo(cual.inicial), frente: cual.frente, lateral: espejo(cual.lateral), aerea: espejo(cual.aerea) };
  }

  /**
   * Un grupo puesto en la cara de adelante de una caja, con el origen en su canto izquierdo a nivel del piso:
   * adentro, x corre a lo ancho de la cara, y sube y z sale hacia quien la mira. Así un frente se arma igual en el
   * muro principal, en el lateral o en la isla.
   */
  private marco({ x, z, w, d, mira }: Caja & { mira: Mira }): Group {
    const g = new Group();
    if (mira === 'frente') g.position.set(this.X(x), 0, this.Z(z));
    else if (mira === 'derecha') {
      g.position.set(this.X(x + w), 0, this.Z(z));
      g.rotation.y = Math.PI / 2;
    } else if (mira === 'izquierda') {
      g.position.set(this.X(x), 0, this.Z(z + d));
      g.rotation.y = -Math.PI / 2;
    } else {
      g.position.set(this.X(x + w), 0, this.Z(z + d));
      g.rotation.y = Math.PI;
    }
    return g;
  }

  private encuadre(direccion: Vector3, completo = false) {
    // Con las medidas a la vista se aleja, para que quepan los números.
    const margen = this.cotas.visible ? MARGEN - 0.16 : MARGEN;
    // Los botones van sobre el visor, arriba y abajo: el mueble queda entre ellos.
    const libre = completo ? 1 : 1 - BOTONES / Math.max(this.host.clientHeight, 2 * BOTONES);
    return encuadrar(this.bordes, direccion, this.camara.fov, this.camara.aspect, margen, Math.min(margen, libre));
  }

  /** Una perilla se mira de más cerca que una barra de 20 cm. */
  private distanciaManilla(): number {
    const g = manilla(this.diseno?.materiales.tirador.modelo ?? '');
    if (!g) return 0.6;
    if (!g.boundingBox) g.computeBoundingBox();
    const largo = g.boundingBox!.max.x - g.boundingBox!.min.x;
    return 0.3 + largo * 1.7;
  }

  private pedirManilla(modelo: string) {
    if (manilla(modelo)) return;
    void bajarManilla(modelo).then((lista) => {
      if (lista && this.diseno?.materiales.tirador.modelo === modelo) this.mostrar(this.diseno);
    });
  }

  private materialDe(p: Pieza): Material {
    const { frentes, aereos = frentes, cuerpo, cubierta } = this.diseno!.materiales;
    switch (p.color) {
      case 'cubierta':
        return materialCubierta(cubierta ?? CUBIERTA_POR_DEFECTO);
      case 'metal':
        return materialMetal();
      case 'fondo':
        return materialFondo();
      case 'frentes':
        return materialMelamina(frentes);
      case 'aereos':
        return materialMelamina(aereos);
      case 'cuerpo':
        return materialMelamina(cuerpo ?? frentes);
      case 'cuerpo-aereo':
        return materialMelamina(cuerpo ?? aereos);
    }
  }

  private armarMueble(m: Armado) {
    // Lo que no se mueve se junta por material: son muchas piezas y así se dibujan de una vez.
    const fijas = new Map<Material, BufferGeometry[]>();
    for (const p of m.piezas) {
      const material = this.materialDe(p);
      const veta = vetaDe(p);
      const corrimiento = p.tipo === 'cubierta' ? ([p.x * S, 0] as [number, number]) : corrimientoDe(p.id);
      if (p.abre) {
        this.agregarFrente(p, material, corrimiento);
        continue;
      }
      const g = p.calados ? cubiertaCalada(p, { corrimiento, veta: veta === 'x' ? 'x' : 'y' }) : placa(p.w, p.h, p.d, { corrimiento, veta });
      g.translate(this.X(p.x + p.w / 2), this.Y(p.y + p.h / 2), this.Z(p.z + p.d / 2));
      fijas.set(material, [...(fijas.get(material) ?? []), g]);
    }
    for (const [material, partes] of fijas) this.mueble.add(this.juntar(partes, material));
  }

  private juntar(partes: BufferGeometry[], material: Material): Mesh {
    const malla = new Mesh(mergeGeometries(partes), material);
    malla.castShadow = malla.receiveShadow = true;
    for (const g of partes) g.dispose();
    return malla;
  }

  /** Puertas y cajones cuelgan de un pivote para poder abrirlos. */
  private agregarFrente(pieza: Pieza, material: Material, corrimiento: [number, number]) {
    const { tirador } = this.diseno!.materiales;
    const original = frenteDe(pieza);
    const f = frentePara(original, tirador);
    const hueco = calado(original, tirador);
    const geo = hueco
      ? placaConHueco(f.w, f.h, f.d, hueco, { corrimiento })
      : // Un milímetro menos por lado: la sombra entre puertas se nota también en las maderas oscuras.
        placa(f.w - JUNTA, f.h - JUNTA, f.d, { corrimiento });
    const malla = new Mesh(geo, material);
    malla.castShadow = malla.receiveShadow = true;
    malla.position.set((f.x + f.w / 2) * S, this.Y(f.y + f.h / 2), (-f.d / 2) * S);

    const marco = this.marco(pieza);
    const pivote = new Group();
    const movible: Movible = { pivote, base: new Vector3() };
    if (f.abre === 'izq' || f.abre === 'der') {
      const izq = f.abre === 'izq';
      movible.base.set((izq ? f.x : f.x + f.w) * S, 0, 0);
      movible.angulo = izq ? -ANGULO_PUERTA : ANGULO_PUERTA;
    } else if (f.abre === 'tira') {
      // Escalonados, el de más abajo sale más: así se ven todos.
      movible.desplazamiento = new Vector3(0, 0, Math.max(Math.min((pieza.caja ?? 40) * 0.7, 40) - (pieza.orden ?? 0) * 9, 0) * S);
      if (pieza.caja) pivote.add(this.cajaDeCajon(original, pieza.caja));
    } else if (f.abre === 'corre-der') {
      movible.desplazamiento = new Vector3(-pieza.x * S, 0, 0);
    }
    malla.position.sub(movible.base);
    pivote.position.copy(movible.base);
    pivote.add(malla);
    const armado = armarTirador(original, tirador, manilla(tirador.modelo));
    if (armado) {
      armado.position.sub(movible.base);
      pivote.add(armado);
    }
    marco.add(pivote);
    this.mueble.add(marco);
    this.anotarManilla(pieza, original, marco);
    this.movibles.push(movible);
  }

  /** La caja abierta por arriba que lleva el cajón detrás de su frente. */
  private cajaDeCajon(f: Frente, fondo: number): Mesh {
    const [e, aire] = [1.5, 2.2];
    const alto = Math.max(6, f.h * 0.62);
    const [w, y] = [f.w - 2 * aire, f.y + 1.5];
    const lado = (x: number, ancho: number, z: number, d: number, h: number, sube = 0) =>
      placa(ancho, h, d, { veta: ancho > d ? 'x' : 'z' }).translate(x * S, this.Y(y + sube + h / 2), z * S);
    const atras = -f.d - fondo;
    return this.juntar(
      [
        lado(aire + e / 2, e, atras + fondo / 2, fondo, alto),
        lado(f.w - aire - e / 2, e, atras + fondo / 2, fondo, alto),
        lado(f.w / 2, w - 2 * e, atras + e / 2, e, alto),
        lado(f.w / 2, w - 2 * e, atras + fondo / 2, fondo, 0.8),
      ],
      materialMelamina(this.diseno!.materiales.cuerpo ?? 'blanco'),
    );
  }

  /** La manilla para mirar de cerca: la más cercana al centro del mueble, ojalá una que mire al frente. */
  private anotarManilla(p: Pieza, f: Frente, marco: Group) {
    if (p.mira === 'atras' || p.interior || p.y >= 140) return;
    const { u, y } = lugarParaMirar(f, this.diseno!.materiales.tirador);
    const punto = new Vector3(u * S, y * S, 0).applyEuler(marco.rotation).add(marco.position);
    const lejos = Math.abs(punto.x) + (p.mira === 'frente' ? 0 : 100);
    if (!this.lugarManilla || lejos < this.lugarManilla.lejos) this.lugarManilla = { punto, normal: new Vector3(0, 0, 1).applyEuler(marco.rotation), lejos };
  }

  // Elegir un módulo ---------------------------------------------------------------

  private zonasDe = (l: Lugar): Zona[] => (this.armado?.zonas ?? []).filter((z) => z.fila === l.fila && z.i === l.i);

  /** Marco celeste, abierto abajo como el del logo, sobre la cara del módulo elegido. */
  private armarMarca() {
    liberar(this.marca);
    if (!this.elegido) return;
    const material = new MeshBasicMaterial({ color: CELESTE, toneMapped: false, depthTest: false, transparent: true });
    const grosor = Math.max(1.2, this.medidas.ancho * 0.006);
    for (const z of this.zonasDe(this.elegido)) {
      const g = this.marco(z);
      const [w, y0, y1] = [deLado(z.mira) ? z.d : z.w, z.y, z.y + z.h];
      for (const [x, y, ancho, alto] of [
        [w / 2, y1 - grosor / 2, w, grosor],
        [grosor / 2, (y0 + y1) / 2, grosor, y1 - y0],
        [w - grosor / 2, (y0 + y1) / 2, grosor, y1 - y0],
      ]) {
        const m = new Mesh(placa(ancho, alto, 0.4), material);
        m.position.set(x * S, y * S, 0.02);
        m.renderOrder = 5;
        g.add(m);
      }
      this.marca.add(g);
    }
  }

  private escucharToques() {
    const lienzo = this.renderer.domElement;
    let inicio: { x: number; y: number; id: number } | null = null;
    lienzo.addEventListener('pointerdown', (e) => (inicio = e.isPrimary ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null));
    lienzo.addEventListener('pointerup', (e) => {
      if (!inicio || e.pointerId !== inicio.id || Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > TOQUE) return;
      const { left, top, width, height } = lienzo.getBoundingClientRect();
      this.alElegir?.(this.moduloEn(((e.clientX - left) / width) * 2 - 1, 1 - ((e.clientY - top) / height) * 2));
    });
  }

  /** El módulo que hay en ese punto de la pantalla (de -1 a 1), o null. */
  private moduloEn(x: number, y: number): Lugar | null {
    this.camara.updateMatrixWorld();
    const origen = this.camara.position;
    const rayo = new Ray(origen, new Vector3(x, y, 0.5).unproject(this.camara).sub(origen).normalize());
    let mejor: { zona: Zona; lejos: number } | null = null;
    for (const zona of this.armado?.zonas ?? []) {
      const caja = new Box3(
        new Vector3(this.X(zona.x), this.Y(zona.y), this.Z(zona.z + zona.d)),
        new Vector3(this.X(zona.x + zona.w), this.Y(zona.y + zona.h), this.Z(zona.z)),
      );
      const toca = rayo.intersectBox(caja, new Vector3());
      const lejos = toca?.distanceTo(origen);
      if (lejos !== undefined && (!mejor || lejos < mejor.lejos)) mejor = { zona, lejos };
    }
    return mejor && { fila: mejor.zona.fila, i: mejor.zona.i };
  }

  private aplicarApertura() {
    const t = this.abierto;
    const suave = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    for (const m of this.movibles) {
      if (m.angulo !== undefined) m.pivote.rotation.y = m.angulo * suave;
      if (m.desplazamiento) m.pivote.position.copy(m.base).addScaledVector(m.desplazamiento, suave);
    }
  }

  private armarCotas() {
    liberar(this.cotas);
    const { zonas } = this.armado!;
    const { x: [x0, x1], y: [y0, y1], z0 } = contorno(this.armado!);
    const z1 = this.medidas.fondo;
    const separacion = 12;
    const tic = 4;
    const altoTexto = Math.max(0.045, Math.hypot(x1 - x0, y1 - y0, z1 - z0) * S * 0.045);
    const puntos: number[] = [];
    const v = (x: number, y: number, z: number) => new Vector3(this.X(x), this.Y(y), this.Z(z));
    const cota = (a: Vector3, b: Vector3, ticEje: Vector3, valor: number, sale: Vector3, escala = 1) => {
      const t = ticEje.clone().multiplyScalar(tic * escala * S);
      for (const [p, q] of [[a, b], [a.clone().sub(t), a.clone().add(t)], [b.clone().sub(t), b.clone().add(t)]]) puntos.push(...p.toArray(), ...q.toArray());
      const s = etiqueta(`${formatoCm.format(valor)} cm`, altoTexto * escala);
      s.position.copy(a).add(b).multiplyScalar(0.5).addScaledVector(sale, altoTexto * escala * 0.9);
      this.cotas.add(s);
    };
    const [ejeX, ejeY] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0)];
    // Donde hay un muro a la derecha, los números van por delante de él.
    const [yArriba, xDerecha] = [y1 + separacion, this.armado!.muros.der ? x1 - 3 : x1 + separacion];
    const zAlto = this.armado!.muros.der ? z0 - 5 : z0;
    cota(v(x0, yArriba, z0), v(x1, yArriba, z0), ejeY, x1 - x0, ejeY);
    cota(v(xDerecha, y0, zAlto), v(xDerecha, y1, zAlto), ejeX, y1 - y0, ejeX);
    cota(v(xDerecha, yArriba, z0), v(xDerecha, yArriba, z1), ejeX, z1 - z0, ejeX);

    // El ancho de cada módulo, delante de él y a ras de piso (o debajo, en las repisas de muro).
    const abajo = zonas.filter((z) => z.parte === 'abajo');
    if (abajo.length > 1) {
      for (const z of abajo) {
        const y = y0 > 20 ? y0 - 8 : 1;
        const [w, aire] = [deLado(z.mira) ? z.d : z.w, 9];
        if (z.mira === 'derecha') cota(v(z.x + z.w + aire, y, z.z), v(z.x + z.w + aire, y, z.z + z.d), ejeX, w, ejeY, 0.75);
        else if (z.mira === 'izquierda') cota(v(z.x - aire, y, z.z), v(z.x - aire, y, z.z + z.d), ejeX, w, ejeY, 0.75);
        else cota(v(z.x, y, z.z - aire), v(z.x + z.w, y, z.z - aire), new Vector3(0, 0, 1), w, ejeY, 0.75);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(puntos, 3));
    this.cotas.add(new LineSegments(g, new LineBasicMaterial({ color: 0x000000 })));
  }

  private ajustarTamano() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h || this.ocupado) return;
    this.renderer.setSize(w, h, false);
    const { width, height } = this.renderer.domElement;
    this.refinado?.tamano(width, height);
    this.camara.aspect = w / h;
    this.camara.updateProjectionMatrix();
    if (this.diseno && this.vistaActual !== 'libre') this.vista(this.vistaActual, false);
    this.pedir();
  }

  // Luz ------------------------------------------------------------------------

  /** De cerca, toda la nitidez de la sombra se gasta alrededor de la manilla. */
  private enfocarSombras(centro: Vector3, alcance: number) {
    this.alcance = alcance;
    this.luz.target.position.copy(centro);
    this.abrirSombra(alcance, alcance < 1 ? 0.002 : 0.012);
  }

  private abrirSombra(alcance: number, sesgo: number) {
    const c = this.luz.shadow.camera;
    this.luz.shadow.normalBias = sesgo;
    if (c.right === alcance) return;
    c.left = c.bottom = -alcance;
    c.right = c.top = alcance;
    c.near = 0.1;
    c.far = this.radio * 14 + 12;
    c.updateProjectionMatrix();
  }

  /** Pone la luz de la toma i, o la luz única de la vista en movimiento (null). */
  private iluminar(i: number | null) {
    const { muros, ventanas = [] } = this.armado ?? {};
    const [soloIzq, soloDer] = [muros?.izq && !muros.der, muros?.der && !muros.izq];
    const p = this.luz.position;
    let lejos = Math.max(1, this.radio) * 3.4;
    let deAfuera = false;
    if (i === null) {
      this.luz.color.copy(VENTANA.color);
      this.luz.intensity = VENTANA.fuerza;
      p.set(-1.5, 2.1, 2.5);
      this.relleno.intensity = RELLENO.moviendo;
    } else {
      const vuelta = ventanas.length ? VUELTA_CON_VENTANA : VUELTA;
      const paso = i % vuelta.length;
      const cual = vuelta[paso];
      const veces = vuelta.filter((x) => x === cual).length;
      // La toma número n de esa luz: así cada una reparte parejo sus propios puntos.
      const n = Math.floor(i / vuelta.length) * veces + vuelta.slice(0, paso).filter((x) => x === cual).length;
      const [a, b] = [halton(n, 2), halton(n, 3)];
      const luz = { ventanal: VENTANA, cielo: CIELO, rebote: REBOTE, afuera: AFUERA }[cual];
      // Tres muros claros se devuelven la luz entre ellos.
      this.relleno.intensity = muros?.izq && muros.der ? RELLENO.entreMuros : RELLENO.quieto;
      this.luz.color.copy(luz.color);
      this.luz.intensity = (luz.fuerza * vuelta.length) / veces;
      // Entre dos muros la luz entra una vez por cada lado: así no queda uno a oscuras.
      const lado = muros?.izq && muros.der ? (n % 2 ? 0.9 : -0.9) : -1.5;
      if (cual === 'ventanal') p.set(lado, 2.1 + (a - 0.5) * 1.5, 2.5 + (b - 0.5) * 1.7);
      else if (cual === 'afuera') {
        deAfuera = true;
        const { mira } = ventanas[n % ventanas.length];
        this.luz.intensity *= ventanas.length;
        // De lado a lado y de arriba hacia abajo, como entra la luz del cielo por el vano.
        const [lado, alto] = [(halton(Math.floor(n / ventanas.length), 2) - 0.5) * 2.4, 0.25 + halton(Math.floor(n / ventanas.length), 3) * 0.85];
        if (mira === 'frente') p.set(lado, alto, -1);
        else p.set(mira === 'derecha' ? -1 : 1, alto, lado);
        lejos = Math.max(1, this.radio) * 6;
      } else {
        // Reparte las direcciones en la media esfera de arriba (o de abajo), siempre por delante del muro del fondo.
        const y = Math.sqrt(1 - a * 0.98);
        const plano = Math.sqrt(1 - y * y);
        const giro = b * Math.PI * 2;
        const x = Math.cos(giro) * plano;
        p.set(soloIzq || soloDer ? Math.abs(x) : x, y * (cual === 'cielo' ? 0.92 : -0.92), Math.abs(Math.sin(giro)) * plano + 0.22);
      }
    }
    if (!deAfuera) {
      // Con muro a la izquierda el ventanal queda a la derecha; entre dos muros, casi al frente.
      if (soloIzq) p.x = Math.abs(p.x);
      else if (soloDer) p.x = -Math.abs(p.x);
      else if (muros?.izq && muros.der && i === null) p.x = 0.15;
    }
    for (const m of this.tapan) m.castShadow = deAfuera;
    if (deAfuera) this.abrirSombra(this.radio * 4.5, 0.03);
    else this.abrirSombra(this.alcance, this.alcance < 1 ? 0.002 : 0.012);
    p.normalize().multiplyScalar(lejos).add(this.luz.target.position);
    this.renderer.shadowMap.needsUpdate = true;
  }

  // Cuadros --------------------------------------------------------------------

  private alTomar = () => {
    this.viaje = null;
    this.vistaActual = 'libre';
  };

  /** Algo cambió: se dibuja de nuevo y, cuando quede quieto, se afina otra vez. */
  private pedir = () => {
    this.sucio = true;
    this.agendar();
  };

  private agendar() {
    if (!this.agendado && !this.ocupado) this.agendado = requestAnimationFrame(this.cuadro);
  }

  private cuadro = (ahora: number) => {
    this.agendado = 0;
    if (this.ocupado) return;
    const real = this.ultimo ? (ahora - this.ultimo) / 1000 : 1 / 60;
    this.ultimo = ahora;
    const dt = Math.min(real, 0.05);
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
      const v = this.viaje;
      v.t = Math.min(1, v.t + dt / DURACION_CAMARA);
      const k = 1 - (1 - v.t) ** 3;
      this.camara.position.lerpVectors(v.desde, v.hasta, k);
      this.controles.target.lerpVectors(v.miraDesde, v.miraHasta, k);
      if (v.t >= 1) this.viaje = null;
      sigue = true;
    }
    if (this.controles.update(dt)) sigue = true;

    if (sigue || this.sucio) {
      this.sucio = false;
      this.toma = 0;
      this.iluminar(null);
      this.renderer.render(this.escena, this.camara);
      if (sigue && this.medidor.cuadro(real) && this.nivel === 'alta') {
        this.ponerNivel('liviana');
        this.alCambiarNivel?.('liviana');
      }
      this.agendar();
      return;
    }
    if (this.afinar()) this.agendar();
    else this.ultimo = 0;
  };

  /** Una toma más de la vista quieta. Devuelve false cuando ya no hay nada que afinar. */
  private afinar(): boolean {
    if (!this.refinado || this.tomaLenta || this.toma >= TOMAS || document.hidden) return false;
    const inicio = performance.now();
    if (this.toma === 0) this.refinado.guardarBase(this.escena, this.camara);
    this.iluminar(this.toma);
    this.refinado.agregar(this.escena, this.camara, this.toma);
    this.toma += 1;
    const avance = (this.toma - TOMAS_ANTES_DE_MOSTRAR) / 14;
    if (avance > 0) this.refinado.mostrar(Math.min(1, avance));
    else this.refinado.mostrar(0);
    // Las primeras tomas compilan materiales y no sirven para medir.
    if (this.toma > 4 && (performance.now() - inicio) / 1000 > TOMA_LENTA) this.tomaLenta = true;
    return !this.tomaLenta;
  }
}
