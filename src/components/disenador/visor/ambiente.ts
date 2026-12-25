import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, type Texture, type WebGLRenderer } from 'three';

/**
 * El reflejo de la pieza: una sala clara con un ventanal a la izquierda, una lámpara larga en el cielo
 * y un muro claro a la derecha. Es lo que se ve reflejado en las manillas, el cuarzo y el acero.
 */
export function crearAmbiente(renderer: WebGLRenderer): Texture {
  const sala = new Scene();
  const panel = (color: string, fuerza: number, w: number, h: number, d: number, x: number, y: number, z: number, adentro = false) => {
    const m = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(fuerza), side: adentro ? BackSide : undefined });
    const malla = new Mesh(new BoxGeometry(w, h, d), m);
    malla.position.set(x, y, z);
    sala.add(malla);
  };
  panel('#b9b4ac', 0.75, 10, 5, 10, 0, 1.5, 0, true); // muros
  panel('#8d8172', 0.5, 9.8, 0.1, 9.8, 0, -0.9, 0); // piso
  panel('#ffffff', 1.1, 9.8, 0.1, 9.8, 0, 3.9, 0); // cielo
  for (const z of [-0.6, 1.1, 2.8]) panel('#f3f7ff', 9, 0.1, 2.4, 1.4, -4.8, 1.3, z); // ventanal
  panel('#fff4e4', 6, 0.5, 0.05, 4.5, 1.4, 3.7, 1.2); // lámpara
  panel('#fffaf2', 2.2, 0.1, 2.6, 3.4, 4.8, 1.2, 1.4); // muro que rebota la luz
  panel('#2b2a28', 0.6, 2.2, 2.4, 0.1, 2.6, 0.4, 4.8); // vano oscuro: le da contraste a los metales

  const pmrem = new PMREMGenerator(renderer);
  const textura = pmrem.fromScene(sala, 0.02, 0.1, 30, { size: 256 }).texture;
  pmrem.dispose();
  sala.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  return textura;
}
