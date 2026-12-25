import { piezasCloset } from '../../lib/configurador/closet';
import { huecosCocina, piezasCocina } from '../../lib/configurador/cocina';
import { codigoConsulta, mensajeWhatsApp, origenDesdeUrl, validarConsulta } from '../../lib/consulta';
import { waLink } from '../../lib/contacto';
import { evento } from '../../lib/eventos';
import { LIMITES } from '../../lib/precios';
import type { Escena, Modelo } from './escena';
import { datosConsulta, ESTADO_INICIAL, type Estado, type Mueble, rangoDe, textoRango, type Vista } from './estado';
import { leerEquipo, type Nivel, nivelInicial } from './visor/calidad';
import { enlazarCasilla, enlazarContador, enlazarMedida, enlazarOpcion, mostrarSi } from './panel';
import { guardarImagen } from './imagen';
import { precargar } from './precarga';
import { enlazarCubierta, enlazarMelamina, enlazarOtroColor, enlazarTirador } from './selectores';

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

export function iniciarConfigurador(raiz: HTMLElement) {
  // La dirección queda limpia: al volver con "Atrás" manda lo que la persona dejó elegido, no el enlace.
  const direccion = new URL(location.href);
  if (precargar(raiz, direccion)) history.replaceState(history.state, '', direccion);
  const estado: Estado = structuredClone(ESTADO_INICIAL);
  const visor = raiz.querySelector<HTMLElement>('[data-visor]')!;
  const respaldo = raiz.querySelector<HTMLImageElement>('[data-respaldo]')!;
  const cargando = raiz.querySelector<HTMLElement>('[data-cargando]')!;
  const barra = raiz.querySelector<HTMLElement>('[data-barra]')!;
  const vistas = raiz.querySelector<HTMLElement>('[data-vistas]')!;
  const rangos = raiz.querySelectorAll<HTMLElement>('[data-rango]');
  let escena: Escena | null = null;
  let pendiente = false;
  let usado = false;
  // Durante el arranque los controles se sincronizan solos (el contador de cajones avisa su valor):
  // eso no cuenta como uso.
  let iniciando = true;
  /** Vista que pide el último cambio, y si el visor está mirando la manilla de cerca. */
  let mirarDespues: Vista | null = null;
  let deCerca = false;

  const avisosEspacio = raiz.querySelectorAll<HTMLElement>('[data-aviso-espacio]');

  const modelo = (): Modelo =>
    estado.mueble === 'closet'
      ? {
          piezas: piezasCloset(estado.closet),
          color: estado.closet.color,
          colorCuerpo: estado.closet.colorCuerpo,
          tirador: estado.closet.tirador,
          muros: 'atras',
        }
      : {
          piezas: piezasCocina(estado.cocina, estado.espacios),
          color: estado.cocina.color,
          colorAereos: estado.cocina.colorAereos,
          colorCuerpo: estado.cocina.colorCuerpo,
          cubierta: estado.cocina.cubierta,
          tirador: estado.cocina.tirador,
          muros: estado.cocina.forma === 'L' ? 'L' : 'atras',
          huecos: huecosCocina(estado.cocina, estado.espacios),
        };

  /** Avisa cuando un espacio pedido no cabe en el muro: si no, la casilla queda marcada sin efecto. */
  const revisarEspacios = () => {
    const huecos = huecosCocina(estado.cocina, estado.espacios);
    for (const aviso of avisosEspacio) {
      const tipo = aviso.dataset.avisoEspacio as 'refrigerador' | 'cocina';
      aviso.hidden = !estado.espacios[tipo] || huecos.some((h) => h.tipo === tipo);
    }
  };

  /**
   * Junta los cambios de un mismo cuadro: el deslizador dispara muchos eventos.
   * El primer cambio hecho por la persona cuenta como "configurador_usado" (una vez por visita a la página).
   */
  const actualizar = (mirar?: Vista) => {
    if (!iniciando) mirarDespues = mirar ?? null;
    if (!iniciando && !usado) {
      usado = true;
      evento('configurador_usado', { mueble: estado.mueble });
    }
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => {
      pendiente = false;
      const texto = textoRango(rangoDe(estado));
      for (const r of rangos) r.textContent = texto;
      revisarEspacios();
      escena?.mostrar(modelo());
      // Cambiar la manilla acerca la vista; cambiar cualquier otra cosa vuelve a mostrar el mueble completo.
      if (mirarDespues) irA(mirarDespues);
      else if (deCerca && !iniciando) irA('inicial');
    });
  };

  const irA = (v: Vista | 'inicial') => {
    deCerca = v === 'manilla';
    escena?.vista(v);
  };

  // --- Panel -----------------------------------------------------------------
  enlazarOpcion(raiz, 'mueble', (v) => {
    estado.mueble = v as Mueble;
    mostrarSi(raiz, '[data-opciones="closet"]', estado.mueble === 'closet');
    mostrarSi(raiz, '[data-opciones="cocina"]', estado.mueble === 'cocina');
    actualizar();
  });

  const c = estado.closet;
  enlazarMedida(raiz, 'anchoCm', LIMITES.closet.ancho, (v) => ((c.anchoCm = v), actualizar()));
  enlazarMedida(raiz, 'altoCm', LIMITES.closet.alto, (v) => ((c.altoCm = v), actualizar()));
  enlazarMedida(raiz, 'fondoCm', LIMITES.closet.fondo, (v) => ((c.fondoCm = v), actualizar()));
  enlazarOpcion(raiz, 'puertas', (v) => ((c.puertas = v as typeof c.puertas), actualizar()));
  enlazarContador(raiz, 'cajones', LIMITES.closet.cajones, (v) => ((c.cajones = v), actualizar()));
  enlazarOpcion(raiz, 'espesor', (v) => ((c.espesor = Number(v) as typeof c.espesor), actualizar()));
  enlazarMelamina(raiz, 'colorCloset', (v) => ((c.color = v), actualizar()));
  enlazarOtroColor(raiz, 'colorClosetCuerpo', (v) => ((c.colorCuerpo = v), actualizar()));

  const k = estado.cocina;
  enlazarOpcion(raiz, 'forma', (v) => {
    k.forma = v as typeof k.forma;
    mostrarSi(raiz, '[data-solo-l]', k.forma === 'L');
    actualizar();
  });
  enlazarMedida(raiz, 'muroACm', LIMITES.cocina.muro, (v) => ((k.muroACm = v), actualizar()));
  enlazarMedida(raiz, 'muroBCm', LIMITES.cocina.muro, (v) => ((k.muroBCm = v), actualizar()));
  enlazarCasilla(raiz, 'aereos', (si) => {
    k.aereos = si;
    mostrarSi(raiz, '[data-solo-aereos]', si);
    actualizar();
  });
  enlazarCasilla(raiz, 'refrigerador', (si) => ((estado.espacios.refrigerador = si), actualizar()));
  enlazarCasilla(raiz, 'cocinaPie', (si) => ((estado.espacios.cocina = si), actualizar()));
  enlazarMelamina(raiz, 'colorCocina', (v) => ((k.color = v), actualizar()));
  enlazarOtroColor(raiz, 'colorCocinaAereos', (v) => ((k.colorAereos = v), actualizar()));
  enlazarOtroColor(raiz, 'colorCocinaCuerpo', (v) => ((k.colorCuerpo = v), actualizar()));
  enlazarCubierta(raiz, (v) => ((k.cubierta = v), actualizar()));
  // Las manillas son las mismas para el clóset y la cocina. Al elegir una, el visor se acerca a mostrarla.
  enlazarTirador(raiz, (v) => {
    c.tirador = { ...v };
    k.tirador = { ...v };
    actualizar(iniciando ? undefined : 'manilla');
  });

  // --- Visor 3D ----------------------------------------------------------------
  const sinVisor = () => {
    cargando.hidden = true;
    respaldo.hidden = false;
    barra.hidden = true;
    vistas.hidden = true;
  };

  const botonCalidad = barra.querySelector<HTMLButtonElement>('[data-accion="calidad"]')!;
  const marcarCalidad = (n: Nivel) => botonCalidad.setAttribute('aria-pressed', String(n === 'alta'));

  const cargarEscena = async () => {
    if (!hayWebGL()) return sinVisor();
    try {
      const { Escena } = await import('./escena');
      escena = new Escena(visor, { nivel: nivelInicial(leerEquipo()), alCambiarNivel: marcarCalidad });
      marcarCalidad(escena.calidad);
      escena.mostrar(modelo());
      cargando.hidden = true;
      barra.hidden = false;
      vistas.hidden = false;
    } catch (error) {
      console.error('[configurador] No se pudo cargar el visor 3D', error);
      escena = null;
      sinVisor();
    }
  };

  // Como client:visible: el visor 3D se carga cuando aparece en pantalla.
  const observador = new IntersectionObserver((entradas) => {
    if (entradas.some((e) => e.isIntersecting)) {
      observador.disconnect();
      void cargarEscena();
    }
  });
  observador.observe(visor);

  for (const b of barra.querySelectorAll<HTMLButtonElement>('[data-accion]')) {
    b.addEventListener('click', () => {
      if (b.dataset.accion === 'guardar') {
        if (escena) void guardarImagen(escena.captura(), estado, b);
        return;
      }
      const activo = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(activo));
      if (b.dataset.accion === 'abrir') escena?.abrir(activo);
      if (b.dataset.accion === 'cotas') escena?.verCotas(activo);
      if (b.dataset.accion === 'calidad') escena?.ponerNivel(activo ? 'alta' : 'liviana');
    });
  }
  for (const b of vistas.querySelectorAll<HTMLButtonElement>('[data-vista]')) {
    b.addEventListener('click', () => irA(b.dataset.vista as Vista));
  }

  // --- Formulario ----------------------------------------------------------------
  const formulario = raiz.querySelector<HTMLFormElement>('[data-formulario]')!;
  const error = formulario.querySelector<HTMLElement>('[data-error]')!;

  formulario.addEventListener('submit', (e) => {
    e.preventDefault();
    const campos = new FormData(formulario);
    const persona = {
      nombre: String(campos.get('nombre') ?? ''),
      comuna: String(campos.get('comuna') ?? ''),
      telefono: String(campos.get('telefono') ?? ''),
    };
    const ahora = new Date();
    const r = validarConsulta(
      datosConsulta(estado, persona, { codigo: codigoConsulta(ahora), fecha: ahora.toISOString(), origen: origen() }),
    );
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
      navigator.sendBeacon('/api/consulta', new Blob([JSON.stringify(r.consulta)], { type: 'application/json' }));
    } catch {
      // Si el registro falla, igual se abre WhatsApp: la consulta llega a Tania por ahí.
    }
    evento('consulta_enviada', { mueble: estado.mueble, origen: r.consulta.origen });
    location.href = waLink(mensajeWhatsApp(r.consulta));
  });

  // Al volver con "Atrás" (o al recargar en Firefox) el navegador repone lo que la persona había elegido
  // en el panel, pero este script parte de nuevo, y Chrome lo repone recién después de que el script
  // corre. Se lee lo que se ve al iniciar y otra vez al mostrarse la página, para que el precio y el
  // mensaje correspondan a lo que está marcado y no a los valores iniciales. Leer no cuenta como uso.
  const leerPanel = () => {
    const antes = iniciando;
    iniciando = true;
    const campos = raiz.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
      '[data-medida] input[type="number"], input[type="radio"]:checked, input[type="checkbox"], select',
    );
    for (const campo of campos) campo.dispatchEvent(new Event('change'));
    actualizar();
    iniciando = antes;
  };
  leerPanel();
  iniciando = false;
  addEventListener('pageshow', leerPanel);
}
