import { codigoConsulta, enlaceMiDiseno, mensajeWhatsApp, origenDesdeUrl, validarConsulta } from '../../lib/consulta';
import { waLink } from '../../lib/contacto';
import { evento } from '../../lib/eventos';
import { ACABADOS_TIRADOR, disenoValido, melamina, MODELOS_TIRADOR } from '../../lib/materiales';
import { type Arriba, ARRIBAS, arribasPara, type IdFila, type Materiales, MODULOS, mueble, type TipoModulo, type TipoMueble, type Ventana } from '../../lib/disenador/catalogo';
import {
  agregar, ajustarLargo, altoTapaVentana, arribaDe, cambiarAncho, cambiarArriba, cambiarCantidad, cambiarMedida, cambiarRepisas, cambiarTipo, defFila, type Diseno, filasDe, largoDe,
  limitesCantidad, limitesLargo, limitesRepisas, limitesVentana, mover, murosVentana, nombreMuro, nuevoDiseno, ponerOpcion, ponerVentana, quitar,
} from '../../lib/disenador/diseno';
import { codificar, decodificar, desdeParametros, PARAMETROS } from '../../lib/disenador/enlace';
import { coloresDe, extrasDe, medidasDe, modeloDe, modulosDe, type ParteColor, terminacionesDe, tieneManillas } from '../../lib/disenador/texto';
import { casilla, contador, type Control, h, medida, segmentos, tarjetas } from './dom';
import type { Escena, Lugar, Vista } from './escena';
import { guardarImagen } from './imagen';
import { imagenArriba, imagenModelo, imagenModulo } from './miniaturas';
import { leerEquipo, type Nivel, nivelInicial } from './visor/calidad';

type Seccion = 'modelo' | 'medidas' | 'ventanas' | 'modulos' | 'colores' | 'cubierta' | 'manillas';
const GUARDADO = 'mv-diseno';
const MAX_PASADO = 60;
/** Tamaño y cantidad de tomas del render final, según el equipo. */
const RENDER = { alta: { ancho: 1600, tomas: 192 }, liviana: { ancho: 1200, tomas: 96 } } satisfies Record<Nivel, unknown>;
const CAMPOS_VENTANA: [keyof Ventana, string][] = [
  ['ancho', 'Ancho de la ventana'],
  ['alto', 'Alto de la ventana'],
  ['desde', 'Distancia al borde izquierdo del muro'],
  ['piso', 'Altura desde el piso'],
];

function hayWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Origen de la visita: el utm_source guardado al llegar a la web, o el de esta URL. */
function origen(): string {
  try {
    const guardado = sessionStorage.getItem('mv-origen');
    if (guardado) return guardado;
  } catch {
    // sessionStorage bloqueado: se usa la URL.
  }
  return origenDesdeUrl(new URL(location.href));
}

export function iniciarDisenador(raiz: HTMLElement) {
  const q = <T extends HTMLElement>(selector: string) => raiz.querySelector<T>(selector)!;
  const [elegir, editor, visor, panel] = [q('[data-elegir]'), q('[data-editor]'), q('[data-visor]'), q('[data-panel]')];
  const accion = (nombre: string) => q<HTMLButtonElement>(`[data-accion="${nombre}"]`);
  const cuerpo = (s: Seccion) => q(`[data-seccion="${s}"] [data-cuerpo]`);
  const resumen = q<HTMLDialogElement>('[data-resumen]');
  const ventanaRender = q<HTMLDialogElement>('[data-render]');

  let d: Diseno = nuevoDiseno('closet');
  let editando = false;
  let escena: Escena | null = null;
  let cargando = false;
  let usado = false;
  let pendiente = false;

  /** Diseños anteriores, para deshacer. Los pasos de un mismo deslizador cuentan como uno. */
  let pasado: string[] = [];
  let ultimoCambio = '';
  let reloj = 0;

  let seccion: Seccion = 'modelo';
  let elegido: Lugar | null = null;
  let fila: IdFila = 'a';
  let agregando = false;
  let parte: ParteColor = 'frentes';
  let deCerca = false;

  // Cambios --------------------------------------------------------------------------

  /** Aplica un diseño nuevo. `clave` junta en un solo "deshacer" los pasos seguidos del mismo control. */
  function cambiar(nuevo: Diseno, clave = '') {
    if (nuevo === d) return;
    if (!clave || clave !== ultimoCambio) pasado = [...pasado, codificar(d)].slice(-MAX_PASADO);
    ultimoCambio = clave;
    d = nuevo;
    contarUso();
    pintar();
    guardar();
  }

  function deshacer() {
    const anterior = decodificar(pasado.pop() ?? '');
    if (!anterior) return;
    ultimoCambio = '';
    d = anterior;
    elegido = null;
    pintar();
    guardar();
  }

  /** El primer cambio hecho por la persona cuenta como "configurador_usado", una vez por visita a la página. */
  function contarUso() {
    if (usado) return;
    usado = true;
    evento('configurador_usado', { mueble: d.tipo });
  }

  /** El diseño queda en la dirección (para volver, recargar o compartir) y en este navegador (para seguir otro día). */
  function guardar() {
    clearTimeout(reloj);
    reloj = window.setTimeout(() => {
      ultimoCambio = '';
      guardarYa();
    }, 500);
  }
  function guardarYa() {
    if (!editando) return;
    clearTimeout(reloj);
    const texto = codificar(d);
    try {
      history.replaceState(history.state, '', `#d=${texto}`);
      localStorage.setItem(GUARDADO, texto);
    } catch {
      // Almacenamiento bloqueado o demasiados cambios seguidos: el diseño sigue en pantalla.
    }
  }

  const materiales = (cambio: Partial<Materiales>, clave?: string) => cambiar({ ...d, materiales: { ...d.materiales, ...cambio } }, clave);

  let avisoReloj = 0;
  function avisar(texto: string) {
    const a = q('[data-aviso]');
    a.textContent = texto;
    a.hidden = false;
    clearTimeout(avisoReloj);
    avisoReloj = window.setTimeout(() => (a.hidden = true), 4000);
  }

  // Pintar -----------------------------------------------------------------------------

  /** Pone el panel y el 3D al día. El 3D junta los cambios de un mismo cuadro. */
  function pintar() {
    if (elegido && !d.filas[elegido.fila]?.[elegido.i]) elegido = null;
    if (!filasDe(d).includes(fila)) fila = filasDe(d)[0];
    q('[data-nombre-mueble]').textContent = mueble(d.tipo).nombre;
    accion('deshacer').disabled = pasado.length === 0;
    const visibles: Record<Seccion, boolean> = {
      modelo: true, medidas: true, modulos: true, colores: true,
      ventanas: murosVentana(d).length > 0,
      cubierta: mueble(d.tipo).cubierta,
      manillas: tieneManillas(d),
    };
    if (!visibles[seccion]) seccion = 'modulos';
    for (const t of raiz.querySelectorAll<HTMLButtonElement>('[data-tab]')) {
      const s = t.dataset.tab as Seccion;
      t.hidden = !visibles[s];
      t.setAttribute('aria-selected', String(s === seccion));
      t.tabIndex = s === seccion ? 0 : -1;
      q(`[data-seccion="${s}"]`).hidden = s !== seccion;
    }
    SECCION[seccion]();
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => {
      pendiente = false;
      if (!editando) return;
      escena?.elegir(seccion === 'modulos' ? elegido : null);
      escena?.mostrar(d);
    });
  }

  function abrirSeccion(s: Seccion) {
    if (s === seccion) return pintar();
    seccion = s;
    panel.scrollTop = 0;
    if (deCerca) irA('inicial');
    pintar();
  }

  const hecho = new Map<Seccion, string>();
  /**
   * Arma de nuevo una sección solo si cambió su forma: así un deslizador no se corta mientras se mueve.
   * El foco y el desplazamiento quedan donde estaban.
   */
  function rearmar(s: Seccion, forma: unknown[], hijos: () => (Node | null)[]) {
    const clave = JSON.stringify(forma);
    if (hecho.get(s) === clave) return;
    hecho.set(s, clave);
    const c = cuerpo(s);
    const foco = c.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.clave : undefined;
    const tiras = [...c.querySelectorAll('.tarjetas')].map((t) => t.scrollLeft);
    const alto = panel.scrollTop;
    c.replaceChildren(...hijos().filter((x): x is Node => x !== null));
    c.querySelectorAll('.tarjetas').forEach((t, i) => (t.scrollLeft = tiras[i] ?? 0));
    panel.scrollTop = alto;
    if (foco) c.querySelector<HTMLElement>(`[data-clave="${foco}"]`)?.focus({ preventScroll: true });
  }

  let controles: Record<string, Control> = {};

  const SECCION: Record<Seccion, () => void> = {
    modelo() {
      const intacto = !modeloDe(d).startsWith('a partir');
      rearmar('modelo', [d.tipo, d.modelo, intacto], () => [
        h('p', { class: 'opcion__nota' }, 'Elige el que más se parece a lo que quieres. Después cambias medidas, módulos y colores.'),
        tarjetas(
          mueble(d.tipo).modelos.map((m) => ({ clave: m.clave, nombre: m.nombre, imagen: imagenModelo(m.clave), elegida: intacto && m.clave === d.modelo })),
          (clave) => {
            elegido = null;
            cambiar(nuevoDiseno(d.tipo, clave, d.materiales));
          },
        ),
      ]);
    },

    medidas() {
      const def = mueble(d.tipo);
      const filas = filasDe(d);
      const o = d.opciones;
      rearmar('medidas', [d.tipo, filas, Object.entries(o)], () => {
        controles = { ...controles };
        const nodos: (Node | null)[] = [];
        if (o.enL !== undefined) {
          nodos.push(segmentos('Forma', [{ clave: 'recto', nombre: 'Un muro' }, { clave: 'L', nombre: 'En L' }], o.enL ? 'L' : 'recto', (v) => cambiar(ponerOpcion(d, { enL: v === 'L' }))));
        }
        const isla = d.tipo === 'cocina-peninsula' ? 'Península' : 'Isla';
        if (o.lado) {
          nodos.push(
            segmentos(d.tipo === 'cocina-peninsula' ? 'Península' : 'Esquina', [{ clave: 'izq', nombre: 'A la izquierda' }, { clave: 'der', nombre: 'A la derecha' }], o.lado, (lado) => {
              elegido = null;
              cambiar(ponerOpcion(d, { lado }));
            }),
          );
        }
        for (const f of filas) {
          const nombre = defFila(d.tipo, f).nombre;
          const titulo = filas.length > 1 ? `Largo de ${nombre === isla ? `la ${isla.toLowerCase()}` : `el ${nombre.toLowerCase()}`}`.replace('de el ', 'del ') : def.cubierta ? 'Largo del muro' : 'Ancho';
          controles[`largo-${f}`] = medida(titulo, (v) => cambiar(ajustarLargo(d, f, v), `largo-${f}`), `largo-${f}`);
          nodos.push(controles[`largo-${f}`].el);
        }
        for (const m of ['alto', 'fondo'] as const) {
          if (def[m].limites[0] === def[m].limites[1]) continue;
          controles[m] = medida(def[m].nombre, (v) => cambiar(cambiarMedida(d, m, v), m), m);
          nodos.push(controles[m].el);
        }
        if (o.puertas) {
          nodos.push(segmentos('Puertas', [{ clave: 'batientes', nombre: 'Batientes' }, { clave: 'correderas', nombre: 'Correderas' }], o.puertas, (puertas) => cambiar(ponerOpcion(d, { puertas }))));
        }
        if (o.espesor) {
          nodos.push(segmentos('Espesor de la melamina', [{ clave: '15', nombre: '15 mm' }, { clave: '18', nombre: '18 mm' }], String(o.espesor), (v) => cambiar(ponerOpcion(d, { espesor: Number(v) as 15 | 18 }))));
        }
        if (o.panel !== undefined) nodos.push(casilla('Con panel de muro detrás', o.panel, (panel) => cambiar(ponerOpcion(d, { panel }))));
        if (o.barra !== undefined) nodos.push(casilla(`${isla} con barra para sentarse`, o.barra, (barra) => cambiar(ponerOpcion(d, { barra }))));
        nodos.push(h('p', { class: 'opcion__nota' }, 'Pon las medidas que tengas. Las exactas las tomamos en tu casa.'));
        return nodos;
      });
      for (const f of filas) controles[`largo-${f}`].poner(largoDe(d, f), limitesLargo(d, f));
      for (const m of ['alto', 'fondo'] as const) controles[m]?.poner(d.medidas[m], def[m].limites);
    },

    ventanas() {
      const muros = murosVentana(d);
      const con = muros.filter((m) => d.ventanas?.[m]);
      const tapada = con.filter((m) => d.filas[m]?.some((_, i) => altoTapaVentana(d, m, i)));
      rearmar('ventanas', [d.tipo, muros, con, tapada], () => {
        controles = { ...controles };
        return [
          h('p', { class: 'opcion__nota' }, 'Marca los muros que tienen ventana y pon sus medidas. Delante de una ventana no se cuelgan muebles.'),
          ...muros.flatMap((muro) => {
            const nombre = `Ventana en ${nombreMuro(d, muro)}`;
            const marca = casilla(nombre, con.includes(muro), (si) => cambiar(ponerVentana(d, muro, si ? {} : null)));
            if (!con.includes(muro)) return [marca];
            const campos = CAMPOS_VENTANA.map(([campo, titulo]) => {
              const clave = `ventana-${muro}-${campo}`;
              controles[clave] = medida(titulo, (v) => cambiar(ponerVentana(d, muro, { [campo]: v }), clave), clave);
              return controles[clave].el;
            });
            const aviso = tapada.includes(muro) ? h('p', { class: 'opcion__aviso' }, 'Un mueble alto o el refrigerador queda delante de esta ventana. Mueve la ventana o cambia el orden de los módulos.') : null;
            return [marca, h('div', { class: 'ventana', role: 'group', 'aria-label': nombre }, aviso, ...campos)];
          }),
        ];
      });
      for (const muro of con) {
        const v = d.ventanas![muro]!;
        const limites = limitesVentana(d, muro, v);
        for (const [campo] of CAMPOS_VENTANA) controles[`ventana-${muro}-${campo}`].poner(v[campo], limites[campo]);
      }
    },

    modulos() {
      if (elegido) fila = elegido.fila;
      const def = defFila(d.tipo, fila);
      const lista = d.filas[fila]!;
      const i = elegido?.i ?? -1;
      const m = lista[i];
      const modo = agregando || !m ? 'agregar' : 'editar';
      const filas = filasDe(d);
      // Una ventana detrás: arriba no se cuelga nada, y un mueble alto la tapa.
      const ventana = !m ? '' : altoTapaVentana(d, fila, i) ? 'alto' : m.arriba && !arribaDe(d, fila, i) ? 'arriba' : '';
      const elegirModulo = (n: number | null) => {
        elegido = n === null ? null : { fila, i: n };
        agregando = false;
        pintar();
      };
      const ponerNuevo = (tipo: string) => {
        const despues = agregar(d, fila, tipo as TipoModulo, i < 0 ? lista.length - 1 : i);
        if (despues === d) return avisar(`No cabe otro: ya mide el máximo, ${limitesLargo(d, fila)[1]} cm. Quita o angosta un módulo.`);
        elegido = { fila, i: i < 0 ? lista.length : i + 1 };
        agregando = false;
        cambiar(despues);
      };
      const cards = (elegida?: string) =>
        def.modulos.map((t) => ({
          clave: t, nombre: MODULOS[t].nombre, detalle: MODULOS[t].detalle, imagen: imagenModulo(d.tipo, t), ...(elegida ? { elegida: t === elegida } : {}),
        }));

      rearmar('modulos', [d.tipo, fila, i, modo, m?.arriba, ventana, d.opciones.puertas, filas, lista.map((x) => x.tipo)], () => {
        const nodos: (Node | null)[] = [
          filas.length > 1
            ? segmentos('Parte', filas.map((f) => ({ clave: f, nombre: defFila(d.tipo, f).nombre })), fila, (f) => {
                fila = f;
                elegirModulo(null);
              }, false)
            : null,
          h(
            'div',
            { class: 'plano', role: 'group', 'aria-label': 'Módulos, de izquierda a derecha' },
            ...lista.map((x, n) =>
              h('button', { type: 'button', class: 'plano__modulo', 'data-clave': `m${n}`, 'aria-pressed': String(n === i), 'aria-label': `Módulo ${n + 1}: ${MODULOS[x.tipo].nombre}`, onclick: () => elegirModulo(n === i ? null : n) }, h('b', {}), h('small', {}, 'cm')),
            ),
            h('button', { type: 'button', class: 'plano__mas', 'data-clave': 'mas', 'aria-pressed': String(modo === 'agregar'), 'aria-label': 'Agregar un módulo', onclick: () => ((agregando = !agregando), pintar()) }, '+'),
          ),
        ];
        if (modo === 'agregar') {
          nodos.push(
            h('p', { class: 'opcion__nota' }, m ? `Se agrega a la derecha del módulo ${i + 1}.` : 'Toca un módulo en el dibujo para cambiarlo, o elige uno para agregarlo.'),
            h('h3', { class: 'opcion__titulo' }, 'Agregar un módulo'),
            tarjetas(cards(), ponerNuevo),
          );
          return nodos;
        }
        const mueve = (paso: 1 | -1) => () => {
          const despues = mover(d, fila, i, paso);
          if (despues === d) return;
          elegido = { fila, i: i + paso };
          cambiar(despues);
        };
        nodos.push(
          h(
            'div',
            { class: 'ficha' },
            h('h3', { class: 'opcion__titulo' }, `${i + 1}. ${MODULOS[m.tipo].nombre}`),
            h(
              'div',
              { class: 'ficha__acciones' },
              h('button', { type: 'button', class: 'accion', 'data-clave': 'izq', 'aria-label': 'Mover a la izquierda', disabled: i === 0, onclick: mueve(-1) }, '←'),
              h('button', { type: 'button', class: 'accion', 'data-clave': 'der', 'aria-label': 'Mover a la derecha', disabled: i === lista.length - 1, onclick: mueve(1) }, '→'),
              h('button', { type: 'button', class: 'accion', 'data-clave': 'quitar', disabled: lista.length === 1, onclick: () => ((elegido = null), cambiar(quitar(d, fila, i))) }, 'Quitar'),
            ),
          ),
        );
        // Los controles leen el módulo elegido en el momento, no el que había al armarlos.
        controles.ancho = medida('Ancho del módulo', (v) => cambiar(cambiarAncho(d, fila, i, v), `ancho-${fila}${i}`), 'ancho');
        nodos.push(controles.ancho.el);
        delete controles.cantidad;
        if (MODULOS[m.tipo].cantidad) {
          controles.cantidad = contador(MODULOS[m.tipo].cantidad!.nombre, (n) => cambiar(cambiarCantidad(d, fila, i, n)), 'cantidad');
          nodos.push(controles.cantidad.el);
        }
        delete controles.repisas;
        if (MODULOS[m.tipo].repisas) {
          controles.repisas = contador(MODULOS[m.tipo].repisas!.nombre, (n) => cambiar(cambiarRepisas(d, fila, i, n)), 'repisas');
          nodos.push(controles.repisas.el);
        }
        if (m.tipo === 'tv') {
          nodos.push(h('p', { class: 'opcion__nota' }, d.opciones.puertas === 'correderas' ? 'Con puertas correderas la TV queda detrás de las hojas. Para dejarla a la vista, elige puertas batientes.' : 'La TV se dibuja para que veas el espacio: no va incluida.'));
        }
        if (ventana) {
          nodos.push(h('p', { class: 'opcion__aviso' }, ventana === 'alto' ? 'Este módulo queda delante de la ventana y la tapa.' : 'Aquí hay una ventana: el mueble de arriba no se pone.'));
        }
        const arribas = arribasPara(def, m.tipo);
        if (arribas.length) {
          nodos.push(
            h('h3', { class: 'opcion__titulo' }, 'Arriba'),
            tarjetas(
              [{ clave: 'nada', nombre: 'Nada', imagen: null, elegida: !m.arriba }, ...arribas.map((a) => ({ clave: a, nombre: ARRIBAS[a].nombre, imagen: imagenArriba(d.tipo, a), elegida: m.arriba === a }))],
              (a) => cambiar(cambiarArriba(d, fila, i, a === 'nada' ? undefined : (a as Arriba))),
            ),
          );
        }
        nodos.push(
          h('h3', { class: 'opcion__titulo' }, 'Cambiar por'),
          tarjetas(cards(m.tipo), (t) => {
            const despues = cambiarTipo(d, fila, i, t as TipoModulo);
            if (despues === d && t !== m.tipo) avisar('Ese módulo no cabe en este espacio.');
            cambiar(despues);
          }),
        );
        return nodos;
      });

      cuerpo('modulos').querySelectorAll<HTMLElement>('.plano__modulo').forEach((b, n) => {
        b.style.flexGrow = String(lista[n].ancho);
        b.firstElementChild!.textContent = String(lista[n].ancho);
      });
      if (modo === 'editar') {
        const resto = largoDe(d, fila) - m.ancho;
        const [min, max] = limitesLargo(d, fila);
        const [amin, amax] = MODULOS[m.tipo].ancho;
        controles.ancho.poner(m.ancho, [Math.max(amin, min - resto), Math.min(amax, max - resto)]);
        controles.cantidad?.poner(m.cantidad!, limitesCantidad(d, m)!);
        controles.repisas?.poner(m.repisas!, limitesRepisas(d, m)!);
      }
    },

    colores() {
      const partes = coloresDe(d);
      if (!partes.some((p) => p.parte === parte)) parte = partes[0]?.parte ?? 'frentes';
      const { frentes } = d.materiales;
      const propio = parte === 'frentes' ? frentes : d.materiales[parte];
      const sigue = parte !== 'frentes' && partes.some((p) => p.parte === 'frentes');
      q('[data-partes]').replaceChildren(
        ...([
          partes.length > 1 &&
            segmentos('Parte', partes.map((p) => ({ clave: p.parte, nombre: p.nombre })), parte, (p) => {
              parte = p;
              // El interior se ve con las puertas abiertas.
              if (p === 'cuerpo') ponerBoton('abrir', true);
              pintar();
              q<HTMLInputElement>('[data-partes] input:checked').focus({ preventScroll: true });
            }, false),
          sigue && casilla('Igual que las puertas', !propio, (si) => materiales({ [parte]: si ? undefined : frentes === 'blanco' ? 'roble-santana' : 'blanco' })),
        ].filter(Boolean) as HTMLElement[]),
      );
      const c = q('[data-selector-melamina="color"]');
      const clave = propio ?? frentes;
      marcar(c, 'color', clave);
      q('[data-selector-melamina] [data-elegido]').textContent = melamina(clave)?.nombre ?? '';
      if (familiaVista.de !== `${parte}-${clave}`) {
        familiaVista = { de: `${parte}-${clave}`, clave: melamina(clave)?.familia ?? 'unicolor' };
      }
      marcar(c, 'colorFamilia', familiaVista.clave);
      mostrarGrupo(c, 'familia', familiaVista.clave);
    },

    cubierta() {
      const { linea, diseno } = d.materiales.cubierta!;
      const c = q('[data-selector-cubierta]');
      c.querySelector('select')!.value = linea;
      mostrarGrupo(c, 'linea', linea);
      for (const r of c.querySelectorAll<HTMLInputElement>('input[name="disenoCubierta"]')) {
        r.checked = r.value === diseno && r.closest<HTMLElement>('[data-linea]')!.dataset.linea === linea;
      }
    },

    manillas() {
      const c = q('[data-selector-tirador]');
      const { modelo, acabado } = d.materiales.tirador;
      const m = MODELOS_TIRADOR.find((x) => x.clave === modelo);
      marcar(c, 'modeloTirador', modelo);
      marcar(c, 'acabadoTirador', acabado);
      q('[data-modelo-elegido]').textContent = m?.nombre ?? '';
      q('[data-acabado-elegido]').textContent = ACABADOS_TIRADOR.find((a) => a.clave === acabado)?.nombre ?? '';
      q('[data-referencial]').hidden = !m?.referencial;
      q('[data-acabados]').hidden = m?.forma === 'oculto';
    },
  };

  // Materiales: los selectores vienen armados en la página -----------------------------------

  /** La familia de colores que se está mirando: cambia sola cuando el color elegido es de otra. */
  let familiaVista = { de: '', clave: 'unicolor' };

  function marcar(c: HTMLElement, nombre: string, valor: string) {
    for (const r of c.querySelectorAll<HTMLInputElement>(`input[name="${nombre}"]`)) r.checked = r.value === valor;
  }
  function mostrarGrupo(c: HTMLElement, dato: string, valor: string) {
    for (const g of c.querySelectorAll<HTMLElement>(`[data-${dato}]`)) g.hidden = g.dataset[dato] !== valor;
  }

  panel.addEventListener('change', (e) => {
    const { name, value } = e.target as HTMLInputElement;
    const { cubierta, tirador } = d.materiales;
    if (name === 'color') {
      familiaVista = { ...familiaVista, de: `${parte}-${value}` };
      materiales({ [parte]: value });
    } else if (name === 'colorFamilia') {
      familiaVista = { ...familiaVista, clave: value };
      SECCION.colores();
    } else if (name === 'lineaCubierta') materiales({ cubierta: { linea: value, diseno: disenoValido(value, cubierta!.diseno) } });
    else if (name === 'disenoCubierta') materiales({ cubierta: { ...cubierta!, diseno: value } });
    else if (name === 'modeloTirador' || name === 'acabadoTirador') {
      materiales({ tirador: { ...tirador, [name === 'modeloTirador' ? 'modelo' : 'acabado']: value } });
      // La vista se acerca a mostrar la manilla; al salir de esta parte vuelve al mueble completo.
      requestAnimationFrame(() => irA('manilla'));
    }
  });

  // Visor 3D ---------------------------------------------------------------------------------

  const irA = (v: Vista) => {
    deCerca = v === 'manilla';
    escena?.vista(v);
  };
  const marcarCalidad = (n: Nivel) => accion('calidad').setAttribute('aria-pressed', String(n === 'alta'));

  function sinVisor() {
    q('[data-cargando]').hidden = true;
    const respaldo = q<HTMLImageElement>('[data-respaldo]');
    respaldo.src = imagenModelo(d.modelo);
    respaldo.hidden = false;
    for (const x of raiz.querySelectorAll<HTMLElement>('[data-solo-3d]')) x.hidden = true;
  }

  async function cargarEscena() {
    if (escena || cargando) return;
    cargando = true;
    if (!hayWebGL()) return sinVisor();
    try {
      const { Escena } = await import('./escena');
      escena = new Escena(visor, {
        nivel: nivelInicial(leerEquipo()),
        alCambiarNivel: marcarCalidad,
        alElegir: (l) => {
          elegido = l;
          agregando = false;
          if (l) {
            fila = l.fila;
            deCerca = false;
            if (seccion !== 'modulos') panel.scrollTop = 0;
            seccion = 'modulos';
          }
          pintar();
        },
      });
      marcarCalidad(escena.calidad);
      escena.mostrar(d);
      q('[data-cargando]').hidden = true;
    } catch (error) {
      console.error('[disenador] No se pudo cargar el visor 3D', error);
      escena = null;
      sinVisor();
    }
  }

  function ponerBoton(nombre: 'abrir' | 'cotas' | 'calidad', si: boolean) {
    accion(nombre).setAttribute('aria-pressed', String(si));
    if (nombre === 'abrir') escena?.abrir(si);
    if (nombre === 'cotas') {
      escena?.verCotas(si);
      if (!deCerca) escena?.mostrar(d); // se aleja un poco para que quepan los números
    }
    if (nombre === 'calidad') escena?.ponerNivel(si ? 'alta' : 'liviana');
  }

  for (const n of ['abrir', 'cotas', 'calidad'] as const) {
    accion(n).addEventListener('click', () => ponerBoton(n, accion(n).getAttribute('aria-pressed') !== 'true'));
  }
  for (const b of raiz.querySelectorAll<HTMLButtonElement>('[data-vista]')) b.addEventListener('click', () => irA(b.dataset.vista as Vista));

  // Botones de arriba y partes ------------------------------------------------------------------

  accion('deshacer').addEventListener('click', deshacer);

  // Render final: la vista actual, ambientada. Se ve cómo se va aclarando y después se guarda o se cotiza.
  let render: { lienzo: HTMLCanvasElement | null; cancelar: AbortController } | null = null;
  accion('render').addEventListener('click', async () => {
    if (!escena || render) return;
    const { ancho, tomas } = RENDER[escena.calidad];
    const [estado, avance, botones] = [q('[data-render-estado]'), q<HTMLProgressElement>('[data-render-avance]'), q('[data-render-botones]')];
    const este = { lienzo: null as HTMLCanvasElement | null, cancelar: new AbortController() };
    render = este;
    botones.hidden = true;
    avance.hidden = false;
    avance.value = 0;
    estado.textContent = 'Preparando tu render…';
    q('[data-render-marco]').replaceChildren();
    ventanaRender.showModal();
    evento('render_visto', { mueble: d.tipo });
    try {
      este.lienzo = await escena.render(ancho, (ancho * 3) / 4, tomas, (lienzo, parte) => {
        if (!lienzo.isConnected) {
          lienzo.setAttribute('role', 'img');
          lienzo.setAttribute('aria-label', `Render de tu diseño: ${mueble(d.tipo).nombre}. Imagen referencial.`);
          q('[data-render-marco]').replaceChildren(lienzo);
        }
        avance.value = parte;
      }, este.cancelar.signal);
      if (!este.lienzo) return;
      estado.textContent = 'Listo';
      botones.hidden = false;
      if (document.activeElement === document.body || document.activeElement === accion('cerrar-render')) accion('guardar').focus({ preventScroll: true });
    } catch (error) {
      console.error('[disenador] No se pudo hacer el render', error);
      estado.textContent = 'No se pudo hacer el render en este equipo. Cierra otras aplicaciones y prueba de nuevo.';
    } finally {
      avance.hidden = true;
      if (este.cancelar.signal.aborted) render = null;
    }
  });
  ventanaRender.addEventListener('close', () => {
    // Si todavía se estaba haciendo, se cancela y el botón se libera cuando el visor vuelve a su sitio.
    if (!render) return;
    const terminado = render.lienzo !== null || q<HTMLProgressElement>('[data-render-avance]').hidden;
    render.cancelar.abort();
    if (terminado) render = null;
  });
  accion('cerrar-render').addEventListener('click', () => ventanaRender.close());
  ventanaRender.addEventListener('click', (e) => e.target === ventanaRender && ventanaRender.close());
  accion('guardar').addEventListener('click', () => {
    if (render?.lienzo) void guardarImagen(render.lienzo, d, accion('guardar'));
  });
  accion('cotizar').addEventListener('click', () => {
    ventanaRender.close();
    accion('resumen').click();
  });
  accion('compartir').addEventListener('click', async () => {
    const url = enlaceMiDiseno(d, location.origin);
    if (matchMedia('(pointer: coarse)').matches && navigator.share) {
      try {
        await navigator.share({ url, title: `${mueble(d.tipo).nombre}, mi diseño en MaviMuebles` });
        return;
      } catch (error) {
        if ((error as DOMException).name === 'AbortError') return; // la persona cerró el menú
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      avisar('Enlace copiado: ábrelo donde quieras y sigues con este diseño.');
    } catch {
      guardarYa();
      avisar('Copia la dirección de esta página: lleva tu diseño.');
    }
  });

  const tabs = [...raiz.querySelectorAll<HTMLButtonElement>('[data-tab]')];
  for (const t of tabs) {
    t.addEventListener('click', () => abrirSeccion(t.dataset.tab as Seccion));
    t.addEventListener('keydown', (e) => {
      const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!paso) return;
      e.preventDefault();
      const visibles = tabs.filter((x) => !x.hidden);
      const otro = visibles[(visibles.indexOf(t) + paso + visibles.length) % visibles.length];
      abrirSeccion(otro.dataset.tab as Seccion);
      otro.focus();
    });
  }

  // Resumen y consulta ----------------------------------------------------------------------------

  accion('resumen').addEventListener('click', () => {
    guardarYa();
    const dato = (parte: string, nombre: string) => [h('dt', {}, parte), h('dd', {}, nombre)];
    q('[data-incluye]').replaceChildren(
      h('h3', {}, mueble(d.tipo).nombre),
      h('dl', {}, ...dato('Medidas', medidasDe(d).replace(/^./, (x) => x.toUpperCase())), ...terminacionesDe(d).flatMap((t) => dato(t.parte, t.nombre)), ...(extrasDe(d).length ? dato('Además', extrasDe(d).join(', ')) : [])),
      ...modulosDe(d).flatMap((g) => [h('h4', {}, g.titulo), h('ol', {}, ...g.lineas.map((l) => h('li', {}, l)))]),
    );
    resumen.showModal();
    resumen.querySelector('.resumen__cuerpo')!.scrollTop = 0;
  });
  accion('cerrar').addEventListener('click', () => resumen.close());
  resumen.addEventListener('click', (e) => e.target === resumen && resumen.close());

  const formulario = q<HTMLFormElement>('[data-formulario]');
  const error = q('[data-error]');
  formulario.addEventListener('submit', (e) => {
    e.preventDefault();
    const campos = new FormData(formulario);
    const ahora = new Date();
    const enviada = {
      codigo: codigoConsulta(ahora),
      fecha: ahora.toISOString(),
      origen: origen(),
      nombre: String(campos.get('nombre') ?? ''),
      comuna: String(campos.get('comuna') ?? ''),
      telefono: String(campos.get('telefono') ?? ''),
      diseno: codificar(d),
    };
    const r = validarConsulta(enviada);
    if (!r.ok) {
      error.textContent = r.error;
      error.hidden = false;
      const campo = r.error.includes('nombre') ? 'nombre' : r.error.includes('comuna') ? 'comuna' : 'telefono';
      formulario.querySelector<HTMLInputElement>(`[name="${campo}"]`)?.focus();
      return;
    }
    error.hidden = true;
    // En el mismo gesto: se registra la consulta y se abre WhatsApp con el mensaje armado.
    try {
      navigator.sendBeacon('/api/consulta', new Blob([JSON.stringify(enviada)], { type: 'application/json' }));
    } catch {
      // Si el registro falla, igual se abre WhatsApp: la consulta llega a Tania por ahí.
    }
    evento('consulta_enviada', { mueble: d.tipo, origen: r.consulta.origen });
    location.href = waLink(mensajeWhatsApp(r.consulta, location.origin));
  });

  // Entrar y salir del editor -----------------------------------------------------------------------

  function abrir(nuevo: Diseno) {
    d = nuevo;
    pasado = [];
    ultimoCambio = '';
    elegido = null;
    fila = filasDe(d)[0];
    agregando = false;
    seccion = 'modelo';
    editando = true;
    document.documentElement.classList.add('editando');
    elegir.hidden = true;
    editor.hidden = false;
    ponerBoton('abrir', false);
    pintar();
    void cargarEscena();
  }

  function mostrarElegir() {
    guardarYa();
    editando = false;
    if (resumen.open) resumen.close();
    if (ventanaRender.open) ventanaRender.close();
    document.documentElement.classList.remove('editando');
    editor.hidden = true;
    elegir.hidden = false;
    const seguir = q<HTMLAnchorElement>('[data-seguir]');
    let guardado: Diseno | null = null;
    try {
      guardado = decodificar(localStorage.getItem(GUARDADO) ?? '');
    } catch {
      // Almacenamiento bloqueado: no se ofrece seguir.
    }
    seguir.hidden = !guardado;
    if (guardado) {
      seguir.href = `#d=${codificar(guardado)}`;
      seguir.querySelector('img')!.src = imagenModelo(guardado.modelo);
      q('[data-seguir-nombre]').textContent = `${mueble(guardado.tipo).nombre}, ${medidasDe(guardado).split(',')[0].replace(' (ancho × alto × fondo)', '')}`;
    }
  }

  /** Lo que dice la dirección: un diseño (#d=…), un material o una combinación de la web (?mueble=…), o nada. */
  function leerDireccion() {
    const direccion = new URL(location.href);
    const texto = direccion.hash.startsWith('#d=') ? direccion.hash.slice(3) : '';
    if (texto && editando && texto === codificar(d)) return;
    const pedido = texto ? decodificar(texto) : desdeParametros(direccion.searchParams);
    for (const p of PARAMETROS) direccion.searchParams.delete(p);
    if (!pedido) {
      editando = false;
      if (texto) direccion.hash = '';
      history.replaceState(history.state, '', direccion);
      mostrarElegir();
      return;
    }
    direccion.hash = `d=${codificar(pedido)}`;
    history.replaceState(history.state, '', direccion);
    abrir(pedido);
  }

  for (const b of raiz.querySelectorAll<HTMLButtonElement>('[data-mueble]')) {
    b.addEventListener('click', () => {
      const nuevo = nuevoDiseno(b.dataset.mueble as TipoMueble);
      // Una entrada en el historial: "Atrás" vuelve a la lista de muebles.
      history.pushState({ desdeLista: true }, '', `#d=${codificar(nuevo)}`);
      scrollTo(0, 0);
      abrir(nuevo);
      contarUso();
      tabs[0].focus({ preventScroll: true });
    });
  }
  accion('volver').addEventListener('click', () => {
    guardarYa();
    if ((history.state as { desdeLista?: boolean } | null)?.desdeLista) return history.back();
    history.pushState(null, '', location.pathname + location.search);
    mostrarElegir();
  });
  addEventListener('popstate', leerDireccion);
  addEventListener('pagehide', guardarYa);
  leerDireccion();
}
