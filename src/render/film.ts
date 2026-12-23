import { ShaderChunk } from 'three';

/**
 * The film the valley is shot on: how light in the scene becomes colour on the screen, for every
 * material at once (three.js's CustomToneMapping slot, so it costs no render pass on a phone).
 *
 * Snow is most of every frame, and the stock ACES curve held it at a flat concrete grey. This one
 * gives sunlit snow the top of the range with a long, soft shoulder (it glows without burning out),
 * keeps a firm toe under timber and rock, and splits the tones the way high-altitude light does:
 * shadows a little toward cobalt, highlights a little toward cream.
 */
const FILM = /* glsl */ `
vec3 filmCurve( vec3 x ) {
  return clamp( ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ), 0.0, 1.0 );
}
vec3 CustomToneMapping( vec3 color ) {
  color = max( color * toneMappingExposure, vec3( 0.0 ) );
  // most of the curve on each channel (contrast, richer darks), some on brightness alone, so a red
  // jacket or a lit window stays its own colour as it gets bright instead of bleaching
  float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
  vec3 perChannel = filmCurve( color );
  vec3 byLuma = color * ( filmCurve( vec3( l ) ).x / max( l, 1e-4 ) );
  vec3 c = mix( perChannel, min( byLuma, vec3( 1.0 ) ), 0.25 );
  // split tone
  float v = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c *= mix( vec3( 0.955, 0.99, 1.075 ), vec3( 1.006, 1.002, 0.982 ), smoothstep( 0.04, 0.62, v ) );
  return clamp( c, 0.0, 1.0 );
}`;

let installed = false;

/** Put the film in three's custom tone-mapping slot. Call before anything compiles. */
export function installFilm() {
  if (installed) return;
  installed = true;
  ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', FILM);
}
