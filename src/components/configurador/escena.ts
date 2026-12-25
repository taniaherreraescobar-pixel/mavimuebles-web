import {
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
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Hueco } from '../../lib/configurador/cocina';
import type { Pieza } from '../../lib/configurador/pieza';
import { type Cubierta, CUBIERTA_POR_DEFECTO, type Tirador, TIRADOR_POR_DEFECTO } from '../../lib/materiales';
import type { Vista } from './estado';
import { materialCubierta, materialFondo, materialMelamina, materialMetal, prepararMateriales } from './materiales';
import { armarTirador, calado, frentePara, lugarParaMirar } from './tiradores3d';
import { crearAmbiente } from './visor/ambiente';
import { MedidorDeGiro, type Nivel } from './visor/calidad';
import { distanciaPara } from './visor/encuadre';
import { campana, cocinaDePie, cubiertaCalada, lavaplatos, lugarLavaplatos, refrigerador } from './visor/equipos';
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
/** Centímetros que se le quitan a cada puerta para que se note la separación. */
const JUNTA = 0.2;
/** Parte de la pantalla que ocupa el mueble. */
const MARGEN = 0.84;

/** Tomas que se promedian cuando la vista queda quieta, y desde cuál se empiezan a mostrar. */
const TOMAS = 64;
const TOMAS_ANTES_DE_MOSTRAR = 10;
/** Si dibujar una toma demora más que esto (en segundos), el equipo no está para afinar la imagen. */
const TOMA_LENTA = 0.12;

/** Luz de la pieza: la ventana da la forma y el cielo rellena. */
const VENTANA = { color: new Color('#fffaf4'), fuerza: 1.55 };
const CIELO = { color: new Color('#f3f6ff'), fuerza: 2 };
/** Relleno parejo: con la vista en movimiento reemplaza al cielo; quieta, solo aclara los rincones. */
const RELLENO = { moviendo: 1.7, quieto: 0.75 };

export type Modelo = {
  piezas: Pieza[];
  /** Melamina de los frentes. */
  color: string;
  /** Melamina del cuerpo y de los muebles aéreos, si son de otro color. */
  colorCuerpo?: string;
  colorAereos?: string;
  cubierta?: Cubierta;
  /** Modelo y terminación; el modelo decide la forma que se dibuja (barra, perilla, gola…). */
  tirador?: Tirador;
  /** 'atras': solo el muro del fondo; 'L': también el muro izquierdo. */
  muros: 'atras' | 'L';
  /** Refrigerador y cocina de pie, que se dibujan de referencia. */
  huecos?: Hueco[];
};

type Movible = { pivote: Object3D; base: Vector3; angulo?: number; desplazamiento?: Vector3 };
type VistaCamara = Vista | 'inicial';

/**
 * Desde dónde mira la cámara. Va casi a la altura del centro del mueble, como en una foto de arquitectura:
 * así los costados se ven derechos. La cocina recta se mira desde la izquierda, con el refrigerador al fondo.
 */
const DIRECCIONES: Record<'closet' | 'cocina' | 'cocina-L', Record<Exclude<VistaCamara, 'manilla'>, Vector3>> = {
  closet: {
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
  'cocina-L': {
    inicial: new Vector3(0.4, 0.17, 1),
    frente: new Vector3(0, 0.1, 1),
    lateral: new Vector3(1, 0.2, 0.3),
    aerea: new Vector3(0.2, 0.95, 1),
  },
};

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
  private cotas = new Group();
  private refinado: Refinado | null = null;
  private nivel: Nivel;
  private alCambiarNivel?: (n: Nivel) => void;
  private medidor = new MedidorDeGiro();

  private modelo: Modelo | null = null;
  private movibles: Movible[] = [];
  private medidas = { ancho: 1, alto: 1, fondo: 1 };
  private centro = { x: 0, z: 0 };
  private objetivo = new Vector3();
  private radio = 1;
  private abierto = 0;
  private objetivoAbierto = 0;
  private viaje: { desde: Vector3; hasta: Vector3; miraDesde: Vector3; miraHasta: Vector3; t: number } | null = null;
  /** La manilla que se muestra de cerca y hacia dónde mira su puerta. */
  private lugarManilla: { punto: Vector3; normal: Vector3 } | null = null;
  private vistaActual: VistaCamara | 'libre' = 'inicial';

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
    { nivel, alCambiarNivel }: OpcionesEscena,
  ) {
    this.nivel = nivel;
    this.alCambiarNivel = alCambiarNivel;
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
    this.escena.add(this.luz, this.luz.target, this.relleno, this.mueble, this.entorno, this.cotas);
    this.cotas.visible = false;

    this.controles = new OrbitControls(this.camara, this.renderer.domElement);
    this.controles.enableDamping = true;
    this.controles.dampingFactor = 0.12;
    this.controles.maxPolarAngle = Math.PI / 2 - 0.03;
    this.controles.enablePan = false;
    this.controles.addEventListener('change', this.pedir);
    this.controles.addEventListener('start', this.alTomar);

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
  mostrar(m: Modelo) {
    this.modelo = m;
    this.pedirManilla(m.tirador?.modelo);
    liberar(this.mueble);
    this.movibles = [];
    this.lugarManilla = null;
    const cajas = [...m.piezas, ...(m.huecos ?? [])];
    const ancho = Math.max(...cajas.map((p) => p.x + p.w));
    const alto = Math.max(...cajas.map((p) => p.y + p.h));
    const fondo = Math.max(...cajas.map((p) => p.z + p.d));
    this.medidas = { ancho, alto, fondo };
    this.centro = { x: ancho / 2, z: fondo / 2 };

    const esCocina = m.piezas.some((p) => p.tipo === 'cubierta');
    this.armarMueble(m);
    if (esCocina) this.armarEquipos(m);
    this.aplicarApertura();
    liberar(this.entorno);
    armarSala(this.entorno, this.medidas, m.muros === 'L', this.X, this.Z);
    this.armarCotas();

    this.radio = 0.5 * Math.hypot(ancho, alto, fondo) * S;
    this.objetivo.set(0, (alto / 2) * S, 0);
    this.enfocarSombras(this.objetivo, this.radio * 1.9);
    // En L no se puede mirar desde detrás del muro izquierdo.
    this.controles.minAzimuthAngle = m.muros === 'L' ? -0.12 : -1.45;
    this.controles.maxAzimuthAngle = 1.45;

    const tipo = `${m.muros}-${esCocina ? 'cocina' : 'closet'}`;
    if (tipo !== this.tipoActual) {
      this.tipoActual = tipo;
      this.vista('inicial', false);
    } else if (this.vistaActual === 'libre') {
      const direccion = this.camara.position.clone().sub(this.controles.target).normalize();
      this.controles.target.copy(this.objetivo);
      this.camara.position.copy(this.objetivo).addScaledVector(direccion, this.distancia(direccion));
      this.controles.update();
    } else this.vista(this.vistaActual, false);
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
      if (this.host.clientHeight < 400) mira = mira.clone().add(new Vector3(0, -0.035 * this.distancia(d), 0));
      hasta = mira.clone().addScaledVector(d, this.distancia(d));
    }
    this.controles.minDistance = 0.3;
    this.controles.maxDistance = this.distancia(this.direcciones.frente) * 1.7;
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

  /** Imagen de la vista actual, afinada y al tamaño pedido (para guardar el diseño y para la imagen de respaldo). */
  captura(ancho = 1600, alto = 1200, tomas = this.nivel === 'alta' ? 64 : 32): HTMLCanvasElement {
    const { clientWidth: w, clientHeight: h } = this.host;
    const razon = this.renderer.getPixelRatio();
    const refinado = new Refinado(this.renderer);
    const { aspect, position } = this.camara;
    const antes = position.clone();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(ancho, alto, false);
    this.camara.aspect = ancho / alto;
    this.camara.updateProjectionMatrix();
    if (this.vistaActual !== 'libre' && this.vistaActual !== 'manilla') {
      const d = this.camara.position.clone().sub(this.controles.target).normalize();
      this.camara.position.copy(this.controles.target).addScaledVector(d, this.distancia(d));
      this.camara.updateMatrixWorld();
    }
    refinado.tamano(ancho, alto);
    for (let i = 0; i < tomas; i++) {
      this.iluminar(i);
      refinado.agregar(this.escena, this.camara, i);
    }
    refinado.mostrar(1);
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    lienzo.getContext('2d')!.drawImage(this.renderer.domElement, 0, 0);
    refinado.liberar();
    this.renderer.setPixelRatio(razon);
    this.renderer.setSize(w, h, false);
    this.camara.aspect = aspect;
    this.camara.position.copy(antes);
    this.camara.updateProjectionMatrix();
    this.pedir();
    return lienzo;
  }

  destruir() {
    cancelAnimationFrame(this.agendado);
    this.observador.disconnect();
    this.controles.dispose();
    for (const g of [this.mueble, this.entorno, this.cotas]) liberar(g);
    this.refinado?.liberar();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ---------------------------------------------------------------------------

  private X = (x: number) => (x - this.centro.x) * S;
  private Y = (y: number) => y * S;
  private Z = (z: number) => (this.centro.z - z) * S;

  private get direcciones() {
    if (this.tipoActual.endsWith('closet')) return DIRECCIONES.closet;
    return DIRECCIONES[this.modelo?.muros === 'L' ? 'cocina-L' : 'cocina'];
  }

  private distancia(direccion: Vector3): number {
    const { ancho, alto, fondo } = this.medidas;
    const margen = this.cotas.visible ? MARGEN - 0.16 : MARGEN;
    return distanciaPara(new Vector3(ancho, alto, fondo).multiplyScalar(S), direccion, FOV, this.camara.aspect, margen);
  }

  /** Una perilla se mira de más cerca que una barra de 20 cm. */
  private distanciaManilla(): number {
    const g = manilla(this.modelo?.tirador?.modelo ?? '');
    if (!g) return 0.6;
    if (!g.boundingBox) g.computeBoundingBox();
    const largo = g.boundingBox!.max.x - g.boundingBox!.min.x;
    return 0.3 + largo * 1.7;
  }

  private pedirManilla(modelo: string | undefined) {
    if (!modelo || manilla(modelo)) return;
    void bajarManilla(modelo).then((lista) => {
      if (lista && this.modelo?.tirador?.modelo === modelo) this.mostrar(this.modelo);
    });
  }

  private materialDe(p: Pieza, m: Modelo): Material {
    if (p.tipo === 'cubierta') return materialCubierta(m.cubierta ?? CUBIERTA_POR_DEFECTO);
    if (p.tipo === 'barra') return materialMetal();
    if (p.id.endsWith('-fondo')) return materialFondo();
    const frentes = p.id.startsWith('aereo') ? (m.colorAereos ?? m.color) : m.color;
    // El zócalo va con las puertas; los cajones quedan adentro del clóset, así que van con el cuerpo.
    const esFrente = p.tipo === 'puerta' || p.tipo === 'zocalo';
    return materialMelamina(esFrente ? frentes : (m.colorCuerpo ?? frentes));
  }

  private armarMueble(m: Modelo) {
    const tirador = m.tirador ?? TIRADOR_POR_DEFECTO;
    // Lo que no se mueve se junta por material: son muchas piezas y así se dibujan de una vez.
    const fijas = new Map<Material, BufferGeometry[]>();
    const lugar = lugarLavaplatos(m.piezas);

    for (const p of m.piezas) {
      if (lugar && p.id === lugar.techo) continue; // la cubeta pasa por ahí
      const material = this.materialDe(p, m);
      const opciones = { veta: vetaDe(p), corrimiento: p.tipo === 'cubierta' ? ([p.x * S, 0] as [number, number]) : corrimientoDe(p.id) };
      if (!p.abre) {
        const g =
          lugar?.cubierta === p.id
            ? cubiertaCalada(p, lugar, { ...opciones, veta: opciones.veta === 'x' ? 'x' : 'y' })
            : placa(p.w, p.h, p.d, opciones);
        g.translate(this.X(p.x + p.w / 2), this.Y(p.y + p.h / 2), this.Z(p.z + p.d / 2));
        fijas.set(material, [...(fijas.get(material) ?? []), g]);
      } else this.agregarFrente(p, material, tirador, opciones.corrimiento);
    }
    for (const [material, partes] of fijas) {
      const malla = new Mesh(mergeGeometries(partes), material);
      malla.castShadow = malla.receiveShadow = true;
      this.mueble.add(malla);
      for (const g of partes) g.dispose();
    }
  }

  /** Puertas y cajones cuelgan de un pivote para poder abrirlos. */
  private agregarFrente(original: Pieza, material: Material, tirador: Tirador, corrimiento: [number, number]) {
    const deFrente = original.d <= original.w; // la cara grande mira al frente; si no, mira a la derecha (muro B)
    const p = frentePara(original, deFrente, tirador);
    const hueco = calado(original, deFrente, tirador);
    const geo = hueco
      ? placaConHueco(deFrente ? p.w : p.d, p.h, deFrente ? p.d : p.w, hueco, { corrimiento })
      : // Un milímetro menos por lado: la sombra entre puertas se nota también en las maderas oscuras.
        placa(p.w - (deFrente ? JUNTA : 0), p.h - JUNTA, p.d - (deFrente ? 0 : JUNTA), { corrimiento });
    if (hueco && !deFrente) geo.rotateY(Math.PI / 2);
    const malla = new Mesh(geo, material);
    malla.castShadow = malla.receiveShadow = true;
    const centro = new Vector3(this.X(p.x + p.w / 2), this.Y(p.y + p.h / 2), this.Z(p.z + p.d / 2));
    const normal = deFrente ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0);
    const pivote = new Group();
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
      // Escalonados, el de más abajo sale más: así se ven todos.
      const lugar = Number(p.id.match(/cajon-(\d+)$/)?.[1] ?? 1);
      movible.desplazamiento = normal.clone().multiplyScalar(Math.max(Math.min(p.d * 0.7, 40) - (lugar - 1) * 9, 0) * S);
    } else if (p.abre === 'corre' && p.z === 0) {
      movible.desplazamiento = new Vector3(-p.x * S, 0, 0);
    }

    movible.base = base;
    pivote.position.copy(base);
    malla.position.copy(centro).sub(base);
    pivote.add(malla);
    const armado = armarTirador(original, deFrente, tirador, manilla(tirador.modelo));
    const origen = new Vector3(this.X(deFrente ? original.x : original.x + original.w), 0, this.Z(original.z));
    if (armado) {
      armado.position.copy(origen).sub(base);
      pivote.add(armado);
    }
    this.anotarManilla(original, deFrente, origen, normal);
    this.mueble.add(pivote);
    if (movible.angulo !== undefined || movible.desplazamiento) this.movibles.push(movible);
  }

  /** La manilla para mirar de cerca: la más cercana al centro del mueble entre las que miran al frente. */
  private anotarManilla(p: Pieza, deFrente: boolean, origen: Vector3, normal: Vector3) {
    if (!deFrente || (p.abre === 'tira' && p.z < 2.5) || p.y >= 140) return;
    const { u, y } = lugarParaMirar(p, deFrente, this.modelo?.tirador ?? TIRADOR_POR_DEFECTO);
    const punto = new Vector3(origen.x + u * S, y * S, origen.z);
    if (!this.lugarManilla || Math.abs(punto.x) < Math.abs(this.lugarManilla.punto.x)) this.lugarManilla = { punto, normal };
  }

  private armarEquipos(m: Modelo) {
    const poner = (g: Group, x: number, z: number, deLado = false) => {
      g.position.set(this.X(x), 0, this.Z(z));
      if (deLado) g.rotation.y = Math.PI / 2;
      this.mueble.add(g);
    };
    const conAereos = m.piezas.some((p) => p.id.startsWith('aereo'));
    for (const h of m.huecos ?? []) {
      if (h.tipo === 'refrigerador') poner(refrigerador(h.w, h.h, h.d), h.x, h.z);
      else {
        poner(cocinaDePie(h.w, h.d), h.x, h.z);
        if (conAereos) poner(campana(h.w, h.d), h.x, h.z);
      }
    }
    const l = lugarLavaplatos(m.piezas);
    if (l) poner(lavaplatos(), l.x, l.z, l.deLado);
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
    const { ancho, alto, fondo } = this.medidas;
    const separacion = 12;
    const tic = 4;
    const altoTexto = Math.max(0.07, Math.hypot(ancho, alto, fondo) * S * 0.045);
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
    const { width, height } = this.renderer.domElement;
    this.refinado?.tamano(width, height);
    this.camara.aspect = w / h;
    this.camara.updateProjectionMatrix();
    if (this.modelo && this.vistaActual !== 'libre') this.vista(this.vistaActual, false);
    this.pedir();
  }

  // Luz ------------------------------------------------------------------------

  /** De cerca, toda la nitidez de la sombra se gasta alrededor de la manilla. */
  private enfocarSombras(centro: Vector3, alcance: number) {
    const c = this.luz.shadow.camera;
    c.left = c.bottom = -alcance;
    c.right = c.top = alcance;
    c.near = 0.1;
    c.far = this.radio * 8 + 6;
    c.updateProjectionMatrix();
    this.luz.target.position.copy(centro);
    this.luz.shadow.normalBias = alcance < 1 ? 0.002 : 0.012;
  }

  /** Pone la luz de la toma i: las pares salen de un punto del ventanal y las impares, de un punto del cielo de la pieza. */
  private iluminar(i: number | null) {
    const r = Math.max(1, this.radio);
    const lejos = r * 3.4;
    if (i === null) {
      this.luz.color.copy(VENTANA.color);
      this.luz.intensity = VENTANA.fuerza;
      this.luz.position.set(-1.5, 2.1, 2.5);
      this.relleno.intensity = RELLENO.moviendo;
    } else {
      const n = Math.floor(i / 2);
      const [a, b] = [halton(n, 2), halton(n, 3)];
      this.relleno.intensity = RELLENO.quieto;
      if (i % 2 === 0) {
        this.luz.color.copy(VENTANA.color);
        this.luz.intensity = VENTANA.fuerza * 2;
        this.luz.position.set(-1.5, 2.1 + (a - 0.5) * 1.5, 2.5 + (b - 0.5) * 1.7);
      } else {
        // Reparte las direcciones en la media esfera de arriba, siempre por delante de los muros.
        const y = Math.sqrt(1 - a * 0.98);
        const plano = Math.sqrt(1 - y * y);
        const giro = b * Math.PI * 2;
        const x = Math.cos(giro) * plano;
        this.luz.color.copy(CIELO.color);
        this.luz.intensity = CIELO.fuerza * 2;
        this.luz.position.set(this.modelo?.muros === 'L' ? Math.abs(x) : x, y * 0.92, Math.abs(Math.sin(giro)) * plano + 0.22);
      }
    }
    // En la cocina en L el ventanal queda a la derecha: a la izquierda está el muro.
    if (this.modelo?.muros === 'L') this.luz.position.x = Math.abs(this.luz.position.x);
    this.luz.position.normalize().multiplyScalar(lejos).add(this.luz.target.position);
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
    if (!this.agendado) this.agendado = requestAnimationFrame(this.cuadro);
  }

  private cuadro = (ahora: number) => {
    this.agendado = 0;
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
