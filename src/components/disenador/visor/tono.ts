import { ShaderChunk } from 'three';

/**
 * Curva de tono del visor: bajo el 80 % de brillo no toca el color, así una melamina bien iluminada se ve
 * con el mismo tono de la carta; sobre eso comprime los brillos sin cambiarles el matiz. Es la curva "Neutral" de
 * Khronos sin su resta inicial, que oscurecía y saturaba las maderas.
 */
const CURVA = /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure;
  float pico = max( color.r, max( color.g, color.b ) );
  if ( pico < 0.8 ) return color;
  float nuevo = 1.0 - 0.04 / ( pico - 0.6 );
  color *= nuevo / pico;
  float g = 1.0 - 1.0 / ( 0.15 * ( pico - nuevo ) + 1.0 );
  return mix( color, vec3( nuevo ), g );
}`;

/** Se llama antes de crear el visor; el visor usa CustomToneMapping. */
export function instalarTono() {
  ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
    /vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/,
    CURVA,
  );
}
