import { THREE as T } from './reference/engine.js';
import { scanUniform } from './textbook-earth-scan';

// The observation camera must collect this light layer. Layer membership is
// evaluated per camera by Three.js, not per receiving object.
export const INSTRUMENT_LIGHT_LAYER = 7;

/** A material role describes a substance, never a lesson or a selection. */
export type SolidMaterialRole = 'brass' | 'wood' | 'steel' | 'enamel' | 'ivory' | 'rock' | 'land' | 'water' | 'plant' | 'air' | 'paper';
export const SOLID_FINISHES: Record<Exclude<SolidMaterialRole, 'paper'>, { roughness: number; metalness: number; envMapIntensity: number }> = {
  brass: { roughness: .30, metalness: .89, envMapIntensity: 1.16 },
  wood: { roughness: .44, metalness: .02, envMapIntensity: .46 },
  steel: { roughness: .25, metalness: .92, envMapIntensity: 1.08 },
  // Painted iron has a dielectric surface. Treating the dark green coating as
  // bare steel made the chassis absorb its colour and read as flat dark metal.
  enamel: { roughness: .28, metalness: .08, envMapIntensity: .62 },
  ivory: { roughness: .43, metalness: .015, envMapIntensity: .4 },
  rock: { roughness: .87, metalness: 0, envMapIntensity: .28 },
  land: { roughness: .81, metalness: 0, envMapIntensity: .3 },
  water: { roughness: .18, metalness: .04, envMapIntensity: .76 },
  plant: { roughness: .73, metalness: 0, envMapIntensity: .33 },
  air: { roughness: .66, metalness: 0, envMapIntensity: .35 },
};

/** Semantic palette first; a hue fallback only handles older local palettes. */
export function inferSolidMaterialRole(color: string): SolidMaterialRole {
  const lower = color.toLowerCase();
  if (['#b3925a', '#a88b50', '#a57b35'].includes(lower)) return 'brass';
  if (['#544534', '#5a4938', '#69533c'].includes(lower)) return 'wood';
  if (['#424b4b', '#475457'].includes(lower)) return 'steel';
  if (['#f4f0e5', '#fbf7ee', '#faf7ee', '#ffffff', '#fff', '#e3ddc9'].includes(lower)) return 'ivory';
  const hsl = new T.Color(color).getHSL({ h: 0, s: 0, l: 0 });
  if (hsl.s < .1) return hsl.l > .77 ? 'ivory' : 'rock';
  if (hsl.h >= .43 && hsl.h <= .64) return 'water';
  if (hsl.h > .17 && hsl.h < .43) return 'plant';
  return hsl.l > .59 ? 'land' : 'rock';
}

/** Keep the original Popout's alpha object, material registry and cast-shadow
 * lifecycle. Only its hand-painted lighting is replaced by physical lighting.
 * Page text and specially authored vellum still use Popout.paper unchanged. */
export function createSolidMaterial(pop: any, role: Exclude<SolidMaterialRole, 'paper'>, color: string) {
  const material = new T.MeshStandardMaterial({ color, ...SOLID_FINISHES[role], side: T.DoubleSide, transparent: true });
  // The reveal is the only reason most solids are transparent. Avoid two
  // complete back/front draws for every opaque object after it has seated.
  material.forceSinglePass = true;
  // Closed two-sided specimen surfaces need the same back-face shadow
  // convention as the reference's front-sided solids. Double-sided shadow
  // depth caused visible self-shadow stripes on curved and shallow surfaces.
  material.shadowSide = T.BackSide;
  material.userData.materialRole = role;
  material.userData.visualTheme = 'physical-field-instruments-v2';
  if (pop.instrumentEnvironment && ['brass', 'steel', 'enamel', 'wood', 'water'].includes(role)) {
    material.envMap = pop.instrumentEnvironment;
    material.envMapIntensity =
      role === 'enamel' ? .56 :
      role === 'wood' ? .46 :
      role === 'water' ? .76 :
      1.12;
  }
  const surfaceAlpha=pop.u?.uSurfAlpha??{value:1};
  material.userData.uniforms = { uSurfAlpha: surfaceAlpha };
  material.onBeforeCompile = (shader: any) => {
    shader.uniforms.uSurfAlpha = surfaceAlpha;
    // Like the reference's brushed metal and restrained timber grain, finish
    // belongs to the substance. Object-space coordinates also work on custom
    // section meshes without UVs, and stay still while the instrument moves.
    const finished = role === 'brass' || role === 'steel' || role === 'wood';
    if (finished) {
      const wood = role === 'wood';
      if (wood) shader.uniforms.walnutScan = scanUniform('walnut');
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vInstrumentFinish;' + (wood ? 'varying vec3 vStockNormal;' : ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInstrumentFinish = position;' + (wood ? 'vStockNormal = normal;' : ''));
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vInstrumentFinish;' + (wood ? 'varying vec3 vStockNormal; uniform sampler2D walnutScan;' : ''))
        .replace('#include <color_fragment>', `#include <color_fragment>
          float finishCloud = (sin(vInstrumentFinish.x * 0.21 + sin(vInstrumentFinish.z * 0.13))
            + sin(vInstrumentFinish.z * 0.31 + vInstrumentFinish.y * 0.07)) * 0.5;
          ${role === 'wood' ? `
          // The grain runs along the stock. A wavering ring cut opens into
          // broad curls on the face and short ray flecks along its edges.
          vec3 p = vInstrumentFinish;
          float lengthwise = p.x * .080;
          float rings = 1.65 * length(vec2(p.z*.72 + 2.9*sin(lengthwise*.73), p.y*.78 + 3.6*cos(lengthwise*.54)));
          rings += .47*sin(p.z*.69 + lengthwise) + .34*sin(lengthwise*2.1);
          float filterRing = 1.0 - smoothstep(.65, 2.9, fwidth(rings));
          float latewood = pow(.5 + .5*cos(rings), 5.5) * filterRing;
          vec3 grainWeights = pow(abs(vStockNormal), vec3(6.));
          grainWeights /= max(.00001,dot(grainWeights,vec3(1.)));
          vec3 board = p / 57.;
          vec3 walnut = texture2D(walnutScan,board.zy).rgb*grainWeights.x
            + texture2D(walnutScan,board.xz).rgb*grainWeights.y
            + texture2D(walnutScan,board.xy).rgb*grainWeights.z;
          diffuseColor.rgb *= mix(vec3(1.18,1.09,.97),vec3(.69,.60,.54),latewood);
          diffuseColor.rgb *= vec3(.84,.77,.70)*(.48 + 1.04*walnut.r);` : `
          diffuseColor.rgb *= ${role === 'brass' ? 'vec3(1.0, 0.95, 0.86)' : 'vec3(1.0)'} * (0.98 + 0.022 * finishCloud);`}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          float toolMark = sin(vInstrumentFinish.y * 32.0 + vInstrumentFinish.z * 0.3);
          // Filter the fine tool marks rather than letting subpixel machining
          // lines crawl on columns when the book camera moves.
          float toolFilter = 1.0 - smoothstep(0.6, 2.8, fwidth(vInstrumentFinish.y * 32.0));
          ${wood ? 'roughnessFactor += .14*(walnut.b-.5)+.055*(.5-walnut.g);' : ''}
          roughnessFactor = clamp(roughnessFactor + 0.018 * toolMark * toolFilter, 0.12, 1.0);`);
    }
    if (role === 'brass') {
      // Oxidised patches scatter a broader highlight. The cleaner parts
      // retain the narrow reflection of the studio strip as the object turns.
      shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float oxidation = smoothstep(-.52,.60,finishCloud + .13*sin(dot(vInstrumentFinish,vec3(.83,.19,.65))));
        diffuseColor.rgb *= mix(vec3(1.12,1.04,.90),vec3(.66,.59,.48),oxidation);
        roughnessFactor += mix(-.11,.14,oxidation);`);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSurfAlpha;')
      .replace('#include <opaque_fragment>', 'diffuseColor.a *= uSurfAlpha;\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => `field-solid-popout-v9:${role}`;
  pop.paperMats?.push(material);
  return material;
}

/** Migration point for older scene-local paper factories. Each call retains
 * independent colour/opacity animation and the original Popout reveal alpha,
 * but its solid is lit like the other specimens. Actual labels and translucent
 * tracing sheets keep the paper factory and their special shader contracts. */
export function createSpecimenMaterial(pop:any, options:{color?:string;role?:Exclude<SolidMaterialRole,'paper'>;[key:string]:unknown}={}){
  const color=options.color??'#f4f0e5';
  const inferred=inferSolidMaterialRole(color);
  return createSolidMaterial(pop,options.role??(inferred==='paper'?'ivory':inferred),color);
}
