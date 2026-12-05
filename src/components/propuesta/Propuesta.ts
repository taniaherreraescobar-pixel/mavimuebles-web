import { waLink } from '../../lib/contacto';
import { eleccionInicial, type GrupoTerminacion, mensajePropuesta, type Propuesta } from '../../lib/propuesta/datos';
import type { ModoVisor, VisorPropuesta } from './VisorPropuesta';

function hayWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function iniciarPropuesta(raiz: HTMLElement) {
  const datos = document.querySelector<HTMLScriptElement>('[data-datos-propuesta]');
  if (!datos?.textContent) return;
  const p = JSON.parse(datos.textContent) as Propuesta;
  const carpeta = raiz.dataset.carpeta ?? '';
  const eleccion = eleccionInicial(p);
  let modo: ModoVisor = 'propuesta';
  let elegido: string | null = null;
  let visor: VisorPropuesta | null = null;

  // --- Galería -----------------------------------------------------------------
  const foto = raiz.querySelector<HTMLImageElement>('[data-foto]')!;
  const rotulo = raiz.querySelector<HTMLElement>('[data-rotulo]')!;
  const texto = raiz.querySelector<HTMLElement>('[data-texto]')!;
  const contador = raiz.querySelector<HTMLElement>('[data-contador]')!;
  const miniaturas = [...raiz.querySelectorAll<HTMLButtonElement>('[data-miniatura]')];
  for (const b of miniaturas) {
    b.addEventListener('click', () => {
      const i = Number(b.dataset.miniatura);
      const g = p.galeria[i];
      foto.src = `${carpeta}/${g.archivo}`;
      foto.alt = `${g.titulo}, ${g.etiqueta.toLowerCase()}`;
      rotulo.textContent = g.etiqueta;
      rotulo.classList.toggle('galeria__rotulo--ia', g.ia);
      texto.textContent = g.texto;
      contador.textContent = `${i + 1} de ${p.galeria.length}`;
      for (const x of miniaturas) x.setAttribute('aria-pressed', String(x === b));
    });
  }

  // --- Detalle del mueble y despiece ----------------------------------------------
  const detalle = raiz.querySelector<HTMLElement>('[data-detalle]')!;
  const vacioDetalle = detalle.innerHTML;
  const filas = [...raiz.querySelectorAll<HTMLTableRowElement>('tr[data-modulo]')];

  const mostrarDetalle = (k: string | null) => {
    const m = k ? p.modulos[k] : null;
    if (!k || !m) {
      detalle.innerHTML = vacioDetalle;
      return;
    }
    const el = <K extends keyof HTMLElementTagNameMap>(tag: K, clase?: string, t?: string) => {
      const n = document.createElement(tag);
      if (clase) n.className = clase;
      if (t !== undefined) n.textContent = t;
      return n;
    };
    const titulo = el('h3', undefined, 'Detalle del mueble');
    const nombre = el('p', 'detalle__nombre');
    nombre.append(el('span', 'detalle__codigo', m.codigo ?? k), document.createTextNode(m.nombre));
    const medidas = el('dl');
    (['Ancho', 'Fondo', 'Alto'] as const).forEach((dato, i) => {
      const d = el('div');
      d.append(el('dt', undefined, dato), el('dd', undefined, String(m.medidas[i])));
      medidas.append(d);
    });
    const quitar = el('button', 'alternar', 'Quitar selección');
    quitar.type = 'button';
    quitar.addEventListener('click', () => elegir(null));
    detalle.replaceChildren(titulo, nombre, medidas, el('p', undefined, m.notas), el('p', 'taller__nota', `Muro ${m.muro}. Medidas en cm.`), quitar);
  };

  const elegir = (k: string | null, volar = false) => {
    elegido = k;
    mostrarDetalle(k);
    for (const f of filas) {
      if (f.dataset.modulo === k) f.setAttribute('aria-current', 'true');
      else f.removeAttribute('aria-current');
    }
    if (k && modo === 'vacio' && k !== 'REF') cambiarModo('propuesta');
    visor?.seleccionar(k, volar);
  };

  for (const f of filas) {
    f.addEventListener('click', () => {
      elegir(f.dataset.modulo ?? null, true);
      raiz.querySelector('.taller')?.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'start' });
    });
  }

  // --- Modo, puertas, cotas y cámaras ---------------------------------------------
  const estadoModelo = raiz.querySelector<HTMLElement>('[data-estado-modelo]')!;
  const botonesModo = [...raiz.querySelectorAll<HTMLButtonElement>('[data-modo]')];
  const planos = [...raiz.querySelectorAll<HTMLElement>('[data-planos-modo]')];
  const botonesCamara = [...raiz.querySelectorAll<HTMLButtonElement>('[data-camara]')];

  function cambiarModo(m: ModoVisor) {
    modo = m;
    for (const b of botonesModo) b.setAttribute('aria-pressed', String(b.dataset.modo === m));
    for (const d of planos) d.hidden = d.dataset.planosModo !== m;
    estadoModelo.textContent = m === 'propuesta' ? 'Con los muebles propuestos' : 'Recinto vacío y refrigerador';
    visor?.cambiarModo(m);
    if (m === 'vacio' && elegido && elegido !== 'REF') elegir(null);
  }
  for (const b of botonesModo) b.addEventListener('click', () => cambiarModo(b.dataset.modo as ModoVisor));

  for (const b of raiz.querySelectorAll<HTMLButtonElement>('[data-accion]')) {
    b.addEventListener('click', () => {
      const activo = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(activo));
      if (b.dataset.accion === 'abrir') {
        b.textContent = activo ? 'Cerrar puertas y cajones' : 'Abrir puertas y cajones';
        visor?.abrir(activo);
      }
      if (b.dataset.accion === 'cotas') visor?.verCotas(activo);
    });
  }

  for (const b of botonesCamara) {
    b.addEventListener('click', () => {
      for (const x of botonesCamara) x.setAttribute('aria-pressed', String(x === b));
      visor?.camaraA(b.dataset.camara!);
    });
  }

  // --- Terminaciones y mensaje de WhatsApp ------------------------------------------
  const confirmar = raiz.querySelector<HTMLAnchorElement>('[data-confirmar]')!;
  const muestras = [...raiz.querySelectorAll<HTMLButtonElement>('[data-grupo]')];
  for (const b of muestras) {
    b.addEventListener('click', () => {
      const g = b.dataset.grupo as GrupoTerminacion;
      eleccion[g] = b.dataset.opcion!;
      for (const x of muestras) if (x.dataset.grupo === g) x.setAttribute('aria-pressed', String(x === b));
      visor?.terminacion(g, eleccion[g]);
      confirmar.href = waLink(mensajePropuesta(p, eleccion));
    });
  }

  // --- Visor 3D: se carga cuando aparece en pantalla ---------------------------------
  const host = raiz.querySelector<HTMLElement>('[data-visor-propuesta]')!;
  const aviso = raiz.querySelector<HTMLElement>('[data-aviso-visor]')!;
  const sinVisor = () => {
    aviso.hidden = false;
    aviso.textContent = 'No se pudo cargar el modelo 3D en este equipo. Las imágenes y los planos tienen todas las medidas.';
  };

  const cargar = async () => {
    if (!hayWebGL()) return sinVisor();
    try {
      const { VisorPropuesta } = await import('./VisorPropuesta');
      visor = new VisorPropuesta(host, p, (k) => elegir(k));
      visor.verCotas(raiz.querySelector('[data-accion="cotas"]')?.getAttribute('aria-pressed') === 'true');
      visor.cambiarModo(modo);
      await visor.cargar(`${carpeta}/${p.modelo}`, eleccion);
      visor.seleccionar(elegido);
      aviso.hidden = true;
    } catch (error) {
      console.error('[propuesta] No se pudo cargar el modelo 3D', error);
      sinVisor();
    }
  };

  const observador = new IntersectionObserver(
    (entradas) => {
      if (entradas.some((e) => e.isIntersecting)) {
        observador.disconnect();
        void cargar();
      }
    },
    { rootMargin: '200px' },
  );
  observador.observe(host);
}
