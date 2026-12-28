// Parches globales de los ShaderChunk de three: sombras en cascada, perspectiva aerea, oclusion en el tunel,
// cobertura de recortes (alphaTest) y translucidez de hojas. Al ir en los chunks valen para CUALQUIER material de
// three, instanciado, con huesos o con onBeforeCompile propio, sin tocar material por material.
//
// Canal alfa de los opacos: guarda que fraccion de la luz del pixel es AMBIENTE. El postproceso la usa para que
// la oclusion solo quite luz ambiente y las sombras de contacto solo quiten sol.
import * as THREE from 'three';
import { shadowGLSL } from './shadows.js';
import { CAPA, NEU, neuGLSL } from './neu.js';

const C = THREE.ShaderChunk;
const original = {};
const sub = (chunk, from, to) => {
  original[chunk] ??= C[chunk];
  if (!C[chunk].includes(from)) { console.warn(`[render] el chunk ${chunk} ha cambiado; parche omitido`); return; }
  C[chunk] = C[chunk].replace(from, () => to);
};

export function patchChunks({ fog, local, lamps, sunDir }) {
  for (const k in original) C[k] = original[k];
  // ---- sombras
  sub('shadowmap_pars_fragment', '#define SUN_LIGHT_CASCADES 2', '#define SUN_LIGHT_CASCADES 4');
  const src = C.shadowmap_pars_fragment, at = src.indexOf('float getSunShadow('), open = src.lastIndexOf('#if NUM_SUN_LIGHT_SHADOWS > 0', at);
  const end = src.indexOf('#if NUM_POINT_LIGHT_SHADOWS > 0', at);
  original.shadowmap_pars_fragment ??= src;
  C.shadowmap_pars_fragment = src.slice(0, open) + /* glsl */`
	#if NUM_SUN_LIGHT_SHADOWS > 0
	${shadowGLSL({ map: 'sunShadowMap[0]', mats: 'sunShadowMatrix', casc: 'sunShadowCascade', taps: 'int( sunLightShadows[ 0 ].shadowBias )', pcss: 'sunLightShadows[ 0 ].shadowIntensity > 0.5', ...(NEU && { lluny: 'nvLluny', ample: 'nvAmple' }) })}
	#endif
	` + src.slice(end);
  sub('lights_fragment_begin',
    'directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;',
    /* glsl */`
		if ( receiveShadow ) {
			// shadowRadius trae el desfase de ruido del fotograma (TAA)
			float mrNoise = fract( mrSunShadow_ign( gl_FragCoord.xy ) + sunLightShadow.shadowRadius );
			vec3 mrN = normalize( vSunShadowWorldNormal );
			mrN *= dot( mrN, transformNormalByInverseViewMatrix( directLight.direction, viewMatrix ) ) < 0.0 ? -1.0 : 1.0;
${NEU ? /* glsl */`\t\t\tfloat nvS = min( mrSunShadow( vSunShadowWorldPosition.xyz + nvOff, mrN, mrNoise ), nvProp );
			#ifdef STANDARD
				if ( nvT > 0.01 ) reflectedLight.directDiffuse += nvT * nvDins( directLight.color, material.diffuseContribution, dot( geometryNormal, directLight.direction ), dot( geometryViewDir, directLight.direction ), nvS );
			#endif
			directLight.color *= nvS;` : '\t\t\tdirectLight.color *= mrSunShadow( vSunShadowWorldPosition.xyz, mrN, mrNoise );'}
		}
		#if defined( TRANSLUCENCY ) && defined( STANDARD )
			// luz que atraviesa hojas y telas finas a contraluz
			float mrBack = saturate( - dot( geometryNormal, directLight.direction ) );
			float mrThru = pow( saturate( - dot( geometryViewDir, directLight.direction ) ), 4.0 );
			reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * diffuseColor.rgb * vec3( 1.05, 1.1, 0.55 ) * float( TRANSLUCENCY ) * ( mrBack + mrThru * 1.4 );
		#endif`);
  // ---- cielo visible (tunel) sobre la luz de entorno, rebote en el pueblo y lamparas del tunel.
  // Los materiales del terreno (define LAMPS) ya calculan sus lamparas.
  sub('lights_pars_begin', 'uniform bool receiveShadow;', `uniform bool receiveShadow;\n#ifdef USE_FOG\n${local}\n#endif\n${NEU ? neuGLSL(sunDir) : ''}`);
  sub('lights_fragment_maps', '#if defined( RE_IndirectDiffuse )', /* glsl */`
	#ifdef USE_FOG
		vec3 mrWN = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		#ifdef USE_ENVMAP
			float mrSky = mrSkyVis( vAtmosPos );
		#else
			float mrSky = 1.0;
		#endif
		${lamps ? /* glsl */`
		#if defined( USE_ENVMAP ) && defined( RE_IndirectDiffuse ) && ! defined( LAMPS )
			if ( mrSky < 0.98 ) {
				vec3 mrE, mrS, mrSc; float mrRough = 1.0, mrCoat = 1.0;
				#ifdef STANDARD
					mrRough = material.roughness;
				#endif
				#ifdef USE_CLEARCOAT
					mrCoat = material.clearcoatRoughness;
				#endif
				mrLamps( vAtmosPos, mrWN, normalize( cameraPosition - vAtmosPos ), 1.0 - mrSky, mrRough, mrCoat, mrE, mrS, mrSc );
				irradiance += mrE;
				#ifdef RE_IndirectSpecular
					radiance += mrS;
					#ifdef USE_CLEARCOAT
						clearcoatRadiance += mrSc;
					#endif
				#endif
			}
		#endif` : ''}
	#else
		float mrSky = 1.0;
	#endif
	#if defined( RE_IndirectDiffuse )`);
  sub('lights_fragment_maps', 'irradiance += getIBLIrradiance( geometryNormal );', /* glsl */`
	#ifdef USE_FOG
		irradiance += mrAmbient( getIBLIrradiance( geometryNormal ), vAtmosPos, mrWN ) * mrSky;
	#else
		irradiance += getIBLIrradiance( geometryNormal );
	#endif`);
  sub('lights_fragment_maps', 'radiance += iblRadiance;', 'radiance += iblRadiance * mrSky;');
  sub('lights_fragment_maps', 'clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );',
    'clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness ) * mrSky;');
  // ---- neu damunt dels objectes
  if (NEU) {
    sub('lights_physical_fragment', 'PhysicalMaterial material;', CAPA + 'PhysicalMaterial material;');
    original.lights_fragment_end ??= C.lights_fragment_end; C.lights_fragment_end += '\n#if defined( NEU_CAPA ) && defined( USE_FOG )\n\treflectedLight.indirectDiffuse *= mix( vec3( 1.0 ), NV_OMBRA, nvT );\n#endif\n';
  }
  // ---- fraccion de luz ambiente en alfa
  original.opaque_fragment ??= C.opaque_fragment;
  C.opaque_fragment += /* glsl */`
	#ifdef OPAQUE
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			vec3 mrAmb = reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular * 0.6;
			gl_FragColor.a = clamp( dot( mrAmb, vec3( 0.3, 0.5, 0.2 ) ) / max( 1e-4, dot( outgoingLight, vec3( 0.3, 0.5, 0.2 ) ) ), 0.0, 1.0 );
		#else
			gl_FragColor.a = 0.0;
		#endif
	#endif
	`;
  // ---- niebla
  original.fog_pars_vertex ??= C.fog_pars_vertex; original.fog_vertex ??= C.fog_vertex;
  original.fog_pars_fragment ??= C.fog_pars_fragment; original.fog_fragment ??= C.fog_fragment;
  C.fog_pars_vertex = '#ifdef USE_FOG\n\tvarying vec3 vAtmosPos;\n#endif\n';
  C.fog_vertex = '#ifdef USE_FOG\n\tvAtmosPos = ( mvPosition.xyz - viewMatrix[ 3 ].xyz ) * mat3( viewMatrix );\n#endif\n';
  C.fog_pars_fragment = `#ifdef USE_FOG\n\tvarying vec3 vAtmosPos;\n${fog}\n#endif\n`;
  C.fog_fragment = /* glsl */`
	#ifdef USE_FOG
	{
		vec3 mrT; vec3 mrS = mrInscatter( vAtmosPos, mrT ) * mrSkyVis( vAtmosPos );
		vec3 mrC = gl_FragColor.rgb * mrT;
		#ifdef OPAQUE
			gl_FragColor.a *= dot( mrC, vec3( 0.33 ) ) / max( 1e-4, dot( mrC + mrS, vec3( 0.33 ) ) );
		#endif
		gl_FragColor.rgb = mrC + mrS;
	}
	#endif
	`;
  // ---- los recortes no adelgazan con la distancia (los mips promedian el alfa)
  sub('alphatest_fragment', 'if ( diffuseColor.a < alphaTest ) discard;', /* glsl */`
	#ifdef USE_MAP
		vec2 mrTx = vMapUv * vec2( textureSize( map, 0 ) );
		float mrLod = max( 0.0, 0.5 * log2( max( dot( dFdx( mrTx ), dFdx( mrTx ) ), dot( dFdy( mrTx ), dFdy( mrTx ) ) ) ) );
		diffuseColor.a *= 1.0 + mrLod * 0.22;
	#endif
	if ( diffuseColor.a < alphaTest ) discard;`);
}
