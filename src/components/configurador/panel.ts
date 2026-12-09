import { ajustarMedida } from './estado';

/**
 * Une el deslizador y el campo numérico de una medida. Mientras se escribe solo se acepta lo que
 * está dentro del rango; al salir del campo, el valor se lleva al rango y se explica el ajuste.
 */
export function enlazarMedida(
  raiz: HTMLElement,
  clave: string,
  limites: readonly [number, number],
  alCambiar: (valor: number) => void,
) {
  const caja = raiz.querySelector<HTMLElement>(`[data-medida="${clave}"]`);
  if (!caja) throw new Error(`Falta la medida ${clave}`);
  const deslizador = caja.querySelector<HTMLInputElement>('input[type="range"]')!;
  const campo = caja.querySelector<HTMLInputElement>('input[type="number"]')!;
  const aviso = caja.querySelector<HTMLElement>('[data-aviso]')!;
  const nombre = caja.dataset.nombre ?? clave;

  const mostrarAviso = (texto: string | null) => {
    aviso.textContent = texto ?? '';
    aviso.hidden = !texto;
  };

  deslizador.addEventListener('input', () => {
    campo.value = deslizador.value;
    mostrarAviso(null);
    alCambiar(Number(deslizador.value));
  });

  campo.addEventListener('input', () => {
    const v = campo.valueAsNumber;
    if (Number.isFinite(v) && v >= limites[0] && v <= limites[1]) {
      deslizador.value = String(v);
      mostrarAviso(null);
      alCambiar(v);
    }
  });

  campo.addEventListener('change', () => {
    const { valor, aviso: texto } = ajustarMedida(nombre, campo.valueAsNumber, limites);
    campo.value = String(valor);
    deslizador.value = String(valor);
    mostrarAviso(texto);
    alCambiar(valor);
  });

  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      campo.dispatchEvent(new Event('change'));
    }
  });
}

/** Grupo de radios (botones segmentados o muestras de color). */
export function enlazarOpcion(raiz: HTMLElement, nombre: string, alCambiar: (valor: string) => void) {
  for (const r of raiz.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${nombre}"]`)) {
    r.addEventListener('change', () => {
      if (r.checked) alCambiar(r.value);
    });
  }
}

/** Lista desplegable (<select name=…>). */
export function enlazarLista(raiz: HTMLElement, nombre: string, alCambiar: (valor: string) => void) {
  const lista = raiz.querySelector<HTMLSelectElement>(`select[name="${nombre}"]`);
  if (!lista) throw new Error(`Falta la lista ${nombre}`);
  lista.addEventListener('change', () => alCambiar(lista.value));
}

export function enlazarCasilla(raiz: HTMLElement, nombre: string, alCambiar: (si: boolean) => void) {
  const c = raiz.querySelector<HTMLInputElement>(`input[type="checkbox"][name="${nombre}"]`);
  c?.addEventListener('change', () => alCambiar(c.checked));
}

/** Contador con botones − y +, por ejemplo los cajones. */
export function enlazarContador(
  raiz: HTMLElement,
  nombre: string,
  [min, max]: readonly [number, number],
  alCambiar: (valor: number) => void,
) {
  const caja = raiz.querySelector<HTMLElement>(`[data-contador="${nombre}"]`);
  if (!caja) throw new Error(`Falta el contador ${nombre}`);
  const campo = caja.querySelector<HTMLInputElement>('input')!;
  const menos = caja.querySelector<HTMLButtonElement>('[data-paso="-1"]')!;
  const mas = caja.querySelector<HTMLButtonElement>('[data-paso="1"]')!;

  const poner = (v: number) => {
    const valor = Math.min(max, Math.max(min, Math.round(Number.isFinite(v) ? v : min)));
    campo.value = String(valor);
    menos.disabled = valor <= min;
    mas.disabled = valor >= max;
    alCambiar(valor);
  };

  menos.addEventListener('click', () => poner(campo.valueAsNumber - 1));
  mas.addEventListener('click', () => poner(campo.valueAsNumber + 1));
  campo.addEventListener('change', () => poner(campo.valueAsNumber));
  poner(campo.valueAsNumber);
}

/** Muestra u oculta los elementos marcados con un atributo según una condición. */
export function mostrarSi(raiz: HTMLElement, selector: string, si: boolean) {
  for (const el of raiz.querySelectorAll<HTMLElement>(selector)) el.hidden = !si;
}
