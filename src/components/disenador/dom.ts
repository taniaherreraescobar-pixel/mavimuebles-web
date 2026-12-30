/** Ayudas para armar los controles del panel que dependen del mueble (modelos, medidas y módulos). */

type Hijo = Node | string | null | undefined | false;
type Atributos = Record<string, string | number | boolean | undefined | ((e: Event) => void)>;

/** Crea un elemento. Los atributos que empiezan con "on" son escuchas; true y false ponen o sacan el atributo. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, atributos: Atributos = {}, ...hijos: Hijo[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos)) {
    if (typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== false) el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...hijos.filter((x): x is Node | string => Boolean(x)));
  return el;
}

let n = 0;
const idNuevo = () => `c${++n}`;

export type Control = { el: HTMLElement; poner: (valor: number, limites: readonly [number, number]) => void };

/** Deslizador con su número: el deslizador avisa mientras se mueve, y el número al terminar de escribir. */
export function medida(nombre: string, alCambiar: (cm: number) => void, clave = ''): Control {
  const id = idNuevo();
  const numero = h('input', { id, type: 'number', inputmode: 'numeric', step: 1 });
  const rango = h('input', { type: 'range', step: 1, 'aria-label': nombre });
  const [min, max] = [h('span'), h('span')];
  let actual = 0;
  const escribir = () => {
    const v = Math.round(Number(numero.value));
    if (numero.value !== '' && Number.isFinite(v)) alCambiar(v);
    numero.value = String(actual); // lo que quedó, ya dentro de los límites
  };
  numero.addEventListener('change', escribir);
  rango.addEventListener('input', () => alCambiar(Number(rango.value)));
  return {
    el: h(
      'div',
      { class: 'medida', 'data-medida': clave },
      h('div', { class: 'medida__fila' }, h('label', { for: id }, nombre), h('span', { class: 'medida__campo' }, numero, 'cm')),
      rango,
      h('div', { class: 'medida__limites', 'aria-hidden': 'true' }, min, max),
    ),
    poner(valor, limites) {
      actual = valor;
      for (const c of [numero, rango]) [c.min, c.max] = limites.map(String);
      rango.value = String(valor);
      if (document.activeElement !== numero || Number(numero.value) > limites[1]) numero.value = String(valor);
      [min.textContent, max.textContent] = limites.map((x) => `${x} cm`);
    },
  };
}

/** Botones − y + con el número al medio. */
export function contador(nombre: string, alCambiar: (n: number) => void, clave = ''): Control {
  const valor = h('output', {});
  let actual = 0;
  const boton = (signo: string, paso: number, voz: string) => h('button', { type: 'button', 'aria-label': `${voz}: ${nombre}`, onclick: () => alCambiar(actual + paso) }, signo);
  const [menos, mas] = [boton('−', -1, 'Menos'), boton('+', 1, 'Más')];
  return {
    el: h('div', { class: 'fila', 'data-contador': clave }, h('span', { class: 'opcion__titulo' }, nombre), h('div', { class: 'contador' }, menos, valor, mas)),
    poner(v, [min, max]) {
      actual = v;
      valor.textContent = String(v);
      menos.disabled = v <= min;
      mas.disabled = v >= max;
    },
  };
}

/** Botones segmentados (radios). */
export function segmentos<T extends string>(nombre: string, opciones: { clave: T; nombre: string }[], elegida: T, alCambiar: (v: T) => void, visible = true): HTMLFieldSetElement {
  const grupo = idNuevo();
  return h(
    'fieldset',
    { class: 'opcion', 'data-grupo': nombre },
    h('legend', { class: visible ? '' : 'visualmente-oculto' }, nombre),
    h(
      'div',
      { class: 'segmentos' },
      ...opciones.map((o) =>
        h('label', { class: 'segmento' }, h('input', { type: 'radio', name: grupo, value: o.clave, checked: o.clave === elegida, onchange: () => alCambiar(o.clave) }), h('span', {}, o.nombre)),
      ),
    ),
  );
}

export function casilla(nombre: string, marcada: boolean, alCambiar: (si: boolean) => void): HTMLLabelElement {
  return h('label', { class: 'casilla' }, h('input', { type: 'checkbox', 'data-clave': nombre, checked: marcada, onchange: (e) => alCambiar((e.target as HTMLInputElement).checked) }), h('span', {}, nombre));
}

export type Tarjeta = { clave: string; nombre: string; detalle?: string; imagen: string | null; elegida?: boolean };

/** Tarjetas con dibujo: dos por fila en el computador y una tira que se desliza en el celular. */
export function tarjetas(lista: Tarjeta[], alElegir: (clave: string) => void): HTMLDivElement {
  return h(
    'div',
    { class: 'tarjetas' },
    ...lista.map((t) =>
      h(
        'button',
        { type: 'button', class: 'tarjeta', 'data-clave': t.clave, 'aria-pressed': t.elegida === undefined ? undefined : String(t.elegida), onclick: () => alElegir(t.clave) },
        t.imagen ? h('img', { src: t.imagen, alt: '', width: 400, height: 300, loading: 'lazy', decoding: 'async' }) : h('span', { class: 'tarjeta__hueco', 'aria-hidden': 'true' }),
        h('span', { class: 'tarjeta__nombre' }, t.nombre),
        t.detalle ? h('span', { class: 'tarjeta__detalle' }, t.detalle) : null,
      ),
    ),
  );
}
