import { type Cubierta, disenoValido, MODELOS_TIRADOR, type Tirador } from '../../lib/materiales';
import { enlazarCasilla, enlazarLista, enlazarOpcion } from './panel';

/**
 * Lo que hacen los tres selectores de materiales (SelectorMelamina, SelectorCubierta y SelectorTirador).
 * Cada uno avisa el valor elegido con alCambiar; lo que solo cambia la vista (la familia de colores,
 * la línea a la vista, la nota de forma referencial) se resuelve acá.
 */

function caja(raiz: HTMLElement, selector: string): HTMLElement {
  const c = raiz.querySelector<HTMLElement>(selector);
  if (!c) throw new Error(`Falta el selector ${selector}`);
  return c;
}

const marcada = (c: HTMLElement, nombre: string) =>
  c.querySelector<HTMLInputElement>(`input[name="${nombre}"]:checked`)?.value ?? '';

/** Muestra solo el grupo de muestras cuyo atributo coincide con el valor. */
function mostrarGrupo(c: HTMLElement, atributo: string, valor: string) {
  for (const g of c.querySelectorAll<HTMLElement>(`[${atributo}]`)) g.hidden = g.getAttribute(atributo) !== valor;
}

/** Familia (Unicolores, Maderas, Diseños) y muestras de melamina. */
export function enlazarMelamina(raiz: HTMLElement, nombre: string, alCambiar: (clave: string) => void) {
  const c = caja(raiz, `[data-selector-melamina="${nombre}"]`);
  const elegido = c.querySelector<HTMLElement>('[data-elegido]')!;
  enlazarOpcion(c, `${nombre}Familia`, (familia) => mostrarGrupo(c, 'data-familia', familia));
  enlazarOpcion(c, nombre, (clave) => {
    elegido.textContent = c.querySelector<HTMLInputElement>(`input[name="${nombre}"]:checked`)?.dataset.nombre ?? '';
    alCambiar(clave);
  });
}

/** Línea de cubierta (lista) y diseño (muestras de esa línea). */
export function enlazarCubierta(raiz: HTMLElement, alCambiar: (c: Cubierta) => void) {
  const c = caja(raiz, '[data-selector-cubierta]');
  const lista = c.querySelector<HTMLSelectElement>('select[name="lineaCubierta"]')!;
  enlazarLista(c, 'lineaCubierta', (linea) => {
    mostrarGrupo(c, 'data-linea', linea);
    // El diseño elegido sigue si está en la nueva línea; si no, se marca el primero de esa línea.
    const diseno = disenoValido(linea, marcada(c, 'disenoCubierta'));
    const r = c.querySelector<HTMLInputElement>(`[data-linea="${linea}"] input[value="${diseno}"]`);
    if (r) r.checked = true;
    alCambiar({ linea, diseno });
  });
  enlazarOpcion(c, 'disenoCubierta', (diseno) => alCambiar({ linea: lista.value, diseno }));
}

/** Un segundo color que se activa con su casilla: avisa la clave elegida, o undefined si sigue al color principal. */
export function enlazarOtroColor(raiz: HTMLElement, nombre: string, alCambiar: (clave: string | undefined) => void) {
  const casilla = raiz.querySelector<HTMLInputElement>(`input[type="checkbox"][name="${nombre}Otro"]`)!;
  const c = caja(raiz, `[data-otro-color="${nombre}"]`);
  const avisar = () => alCambiar(casilla.checked ? marcada(c, nombre) : undefined);
  enlazarCasilla(raiz, `${nombre}Otro`, (si) => {
    c.hidden = !si;
    avisar();
  });
  enlazarMelamina(raiz, nombre, avisar);
}

/** Modelo de manilla (tarjetas con su dibujo) y terminación (muestras). */
export function enlazarTirador(raiz: HTMLElement, alCambiar: (t: Tirador) => void) {
  const c = caja(raiz, '[data-selector-tirador]');
  const referencial = c.querySelector<HTMLElement>('[data-referencial]')!;
  const acabados = c.querySelector<HTMLElement>('[data-acabados]')!;
  const nombrar = (donde: string, grupo: string) => {
    c.querySelector<HTMLElement>(donde)!.textContent =
      c.querySelector<HTMLInputElement>(`input[name="${grupo}"]:checked`)?.dataset.nombre ?? '';
  };
  enlazarOpcion(c, 'modeloTirador', (modelo) => {
    const m = MODELOS_TIRADOR.find((x) => x.clave === modelo);
    referencial.hidden = !m?.referencial;
    acabados.hidden = m?.forma === 'oculto';
    nombrar('[data-modelo-elegido]', 'modeloTirador');
    alCambiar({ modelo, acabado: marcada(c, 'acabadoTirador') });
  });
  enlazarOpcion(c, 'acabadoTirador', (acabado) => {
    nombrar('[data-acabado-elegido]', 'acabadoTirador');
    alCambiar({ modelo: marcada(c, 'modeloTirador'), acabado });
  });
}
