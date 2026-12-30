/** Un mueble del diseñador, pieza por pieza, para poder armarlo, abrirlo y cambiarlo de color en cámara. */
import { type BufferGeometry, Euler, Group, type Material, Mesh, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  materialCubierta,
  materialFondo,
  materialMelamina,
  materialMetal,
} from '../../src/components/disenador/materiales';
import { armarTirador, calado, frentePara } from './antes/tiradores3d';
import { campana, cocinaDePie, cubiertaCalada, lavaplatos, lugarLavaplatos, refrigerador } from './antes/equipos';
import { corrimientoDe, placa, placaConHueco, S } from '../../src/components/disenador/visor/geometrias';
import { manilla } from '../../src/components/disenador/visor/manillas';
import type { Hueco } from './antes/cocina';
import type { Pieza } from './antes/pieza';
import { type Cubierta, CUBIERTA_POR_DEFECTO, type Tirador } from '../../src/lib/materiales';

const JUNTA = 0.2;

export type Colores = { color: string; cuerpo?: string; aereos?: string; cubierta?: Cubierta; tirador: Tirador };

export type Parte = {
  id: string;
  tipo: Pieza['tipo'] | 'equipo';
  nodo: Group;
  base: Vector3;
  /** Centro de la pieza ya puesta en su lugar. */
  centro: Vector3;
  angulo?: number;
  sale?: Vector3;
  materiales: Material[];
};

function veta(p: Pieza): 'x' | 'y' | 'z' {
  const acostada = p.tipo === 'cubierta' || p.tipo === 'zocalo' || (p.tipo === 'repisa' || p.tipo === 'casco' ? p.h < Math.min(p.w, p.d) : false);
  if (!acostada) return 'y';
  return p.w >= p.d ? 'x' : 'z';
}

/** El visor dibuja el cajón como un bloque; de cerca se tiene que ver hueco. Centrado en su pieza, con el frente en z positivo. */
function cajonHueco(p: Pieza): { frente: BufferGeometry; caja: BufferGeometry } {
  const e = 1.5;
  const h = p.h - 0.5;
  const lados = h * 0.78;
  const tabla = (w: number, a: number, d: number, x: number, y: number, z: number) => placa(w, a, d).translate(x * S, y * S, z * S);
  const abajo = -h / 2;
  return {
    frente: tabla(p.w - 0.4, h, e, 0, 0, p.d / 2 - e / 2),
    caja: mergeGeometries([
    tabla(e, lados, p.d - e, -p.w / 2 + 1.6, abajo + lados / 2, -e / 2),
    tabla(e, lados, p.d - e, p.w / 2 - 1.6, abajo + lados / 2, -e / 2),
    tabla(p.w - 4, lados, e, 0, abajo + lados / 2, -p.d / 2 + e / 2),
    tabla(p.w - 4, 0.6, p.d - 2 * e, 0, abajo + 1.2, 0),
    ]),
  };
}

/** De dónde viene volando una pieza y cuánto gira en el camino. */
export type Vuelo = { desde: Vector3; giro: Euler };

export class Mueble {
  readonly grupo = new Group();
  readonly partes: Parte[] = [];
  readonly ancho: number;
  readonly alto: number;
  readonly fondo: number;

  constructor(piezas: Pieza[], c: Colores, huecos: Hueco[] = []) {
    const cajas = [...piezas, ...huecos];
    this.ancho = Math.max(...cajas.map((p) => p.x + p.w));
    this.alto = Math.max(...cajas.map((p) => p.y + p.h));
    this.fondo = Math.max(...cajas.map((p) => p.z + p.d));
    const lugar = lugarLavaplatos(piezas);

    for (const p of piezas) {
      if (lugar && p.id === lugar.techo) continue;
      const material = this.material(p, c);
      const corrimiento = p.tipo === 'cubierta' ? ([p.x * S, 0] as [number, number]) : corrimientoDe(p.id);
      const centro = new Vector3(this.X(p.x + p.w / 2), p.y * S + (p.h * S) / 2, this.Z(p.z + p.d / 2));
      if (!p.abre) {
        const v = veta(p);
        const geo = lugar?.cubierta === p.id ? cubiertaCalada(p, lugar, { veta: v === 'x' ? 'x' : 'y', corrimiento }) : placa(p.w, p.h, p.d, { veta: v, corrimiento });
        const nodo = new Group();
        nodo.add(this.malla(geo, material));
        this.sumar({ id: p.id, tipo: p.tipo, nodo, base: centro, centro, materiales: [material] });
      } else this.frente(p, material, c, corrimiento, centro);
    }

    const equipo = (id: string, g: Group, x: number, z: number, deLado = false) => {
      const nodo = new Group();
      g.rotation.y = deLado ? Math.PI / 2 : 0;
      nodo.add(g);
      const base = new Vector3(this.X(x), 0, this.Z(z));
      this.sumar({ id, tipo: 'equipo', nodo, base, centro: base.clone().add(new Vector3(0.3, 0.9, -0.3)), materiales: [] });
    };
    const conAereos = piezas.some((p) => p.id.startsWith('aereo'));
    for (const h of huecos) {
      if (h.tipo === 'refrigerador') equipo('refrigerador', refrigerador(h.w, h.h, h.d), h.x, h.z);
      else {
        equipo('cocina', cocinaDePie(h.w, h.d), h.x, h.z);
        if (conAereos) equipo('campana', campana(h.w, h.d), h.x, h.z);
      }
    }
    if (lugar) equipo('lavaplatos', lavaplatos(), lugar.x, lugar.z, lugar.deLado);
    this.posar({});
  }

  /** De centímetros del diseño a metros de la escena: el muro del fondo queda en z = 0. */
  X = (x: number) => (x - this.ancho / 2) * S;
  Z = (z: number) => (this.fondo - z) * S;

  private sumar(p: Parte) {
    p.nodo.position.copy(p.base);
    this.partes.push(p);
    this.grupo.add(p.nodo);
  }

  private malla(g: BufferGeometry, m: Material) {
    const malla = new Mesh(g, m);
    malla.castShadow = malla.receiveShadow = true;
    return malla;
  }

  private material(p: Pieza, c: Colores): Material {
    if (p.tipo === 'cubierta') return materialCubierta(c.cubierta ?? CUBIERTA_POR_DEFECTO);
    if (p.tipo === 'barra') return materialMetal();
    if (p.id.endsWith('-fondo')) return materialFondo();
    const frentes = p.id.startsWith('aereo') ? (c.aereos ?? c.color) : c.color;
    const esFrente = p.tipo === 'puerta' || p.tipo === 'zocalo';
    return materialMelamina(esFrente ? frentes : (c.cuerpo ?? frentes));
  }

  /** Puertas y cajones cuelgan de un pivote; es la misma cuenta que hace el visor de la web. */
  private frente(original: Pieza, material: Material, c: Colores, corrimiento: [number, number], centroPieza: Vector3) {
    const { tirador } = c;
    // Un cajón angosto y hondo igual mira al frente.
    const deFrente = original.d <= original.w || original.abre === 'tira';
    const p = frentePara(original, deFrente, tirador);
    const hueco = calado(original, deFrente, tirador);
    const geo = hueco
      ? placaConHueco(deFrente ? p.w : p.d, p.h, deFrente ? p.d : p.w, hueco, { corrimiento })
      : placa(p.w - (deFrente ? JUNTA : 0), p.h - JUNTA, p.d - (deFrente ? 0 : JUNTA), { corrimiento });
    if (hueco && !deFrente) geo.rotateY(Math.PI / 2);
    let malla: Mesh;
    if (p.tipo === 'cajon') {
      const cajon = cajonHueco(p);
      // En los muebles bajos de cocina el cajón está a la vista: su frente es del color de las puertas.
      malla = this.malla(cajon.frente, p.id.startsWith('bajo') ? materialMelamina(c.color) : material);
      malla.add(this.malla(cajon.caja, material));
    } else malla = this.malla(geo, material);
    const centro = new Vector3(this.X(p.x + p.w / 2), (p.y + p.h / 2) * S, this.Z(p.z + p.d / 2));
    const normal = deFrente ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0);
    let base = centro.clone();
    let angulo: number | undefined;
    let sale: Vector3 | undefined;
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
      angulo = (tangente.z * normal.x - tangente.x * normal.z > 0 ? 1 : -1) * ((104 * Math.PI) / 180);
    } else if (p.abre === 'tira') sale = normal.clone().multiplyScalar(Math.min(p.d * 0.7, 36) * S);

    const nodo = new Group();
    malla.position.copy(centro).sub(base);
    nodo.add(malla);
    const armado = armarTirador(original, deFrente, tirador, manilla(tirador.modelo));
    if (armado) {
      armado.position.set(this.X(deFrente ? original.x : original.x + original.w), 0, this.Z(original.z)).sub(base);
      nodo.add(armado);
    }
    this.sumar({ id: p.id, tipo: p.tipo, nodo, base, centro: centroPieza, angulo, sale, materiales: [material] });
  }

  parte(id: string) {
    return this.partes.find((p) => p.id === id);
  }

  /**
   * Deja el mueble en una pose. `armado(parte, i)` va de 0 (lejos) a 1 (en su lugar), y puede pasarse un poco;
   * `abierto(id)` abre puertas y cajones; `vuelo` dice de dónde llega cada pieza.
   */
  posar({ armado, abierto, vuelo }: { armado?: (p: Parte, i: number) => number; abierto?: (id: string) => number; vuelo?: (p: Parte, i: number) => Vuelo }) {
    const q = new Quaternion();
    this.partes.forEach((p, i) => {
      const k = armado ? armado(p, i) : 1;
      p.nodo.visible = k > 0.0001;
      p.nodo.position.copy(p.base);
      p.nodo.quaternion.identity();
      const a = abierto ? abierto(p.id) : 0;
      if (p.angulo !== undefined) p.nodo.rotation.y = p.angulo * a;
      if (p.sale) p.nodo.position.addScaledVector(p.sale, a);
      if (k !== 1 && vuelo) {
        const v = vuelo(p, i);
        const f = 1 - k;
        // Gira en torno al centro de la pieza y no a la bisagra.
        const brazo = p.base.clone().sub(p.centro);
        q.setFromEuler(new Euler(v.giro.x * f, v.giro.y * f, v.giro.z * f));
        p.nodo.position.copy(p.centro).add(brazo.applyQuaternion(q)).addScaledVector(v.desde, f);
        p.nodo.quaternion.premultiply(q);
      }
    });
  }

  liberar() {
    this.grupo.traverse((o) => {
      if (o instanceof Mesh && !o.userData.compartida) o.geometry.dispose();
    });
    this.grupo.removeFromParent();
  }
}
