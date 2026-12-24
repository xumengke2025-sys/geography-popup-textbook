import type { Figure } from './textbook-catalog';

/** Playback follows a visible task; structure choices have no fictitious history.
 * In 3D museum exhibit mode, soil-composition supports continuous infiltration playback. */
export function playbackPolicy(figure: Pick<Figure, 'effect' | 'playback'>, selection: number, museum = false) {
  const effect = figure.effect;
  if (museum && effect === 'soil-composition') {
    return { enabled: true, autoplay: false, once: true, label: '下渗进度' } as const;
  }
  if(effect==='wind-forces')return { enabled:selection>1,autoplay:selection>1,once:true,label:'近地面摩擦强度' } as const;
  const staticView = ['spheres', 'soil-composition', 'density', 'geo-time', 'air-composition', 'habitable', 'warehouse'].includes(effect)
    || effect === 'vegetation' && ![2, 4, 5].includes(selection)
    || effect === 'quake' && selection === 0
    || effect === 'pressure' && selection === 1
    || effect === 'solar-activity' && selection === 0
    || effect === 'mars-base' && selection === 0;
  const observation = ['strata', 'terrain-observation', 'river-valley'].includes(effect);
  return { enabled: !staticView, autoplay: !staticView && !observation,
    once: observation || figure.playback === 'once',
    label: observation ? (effect === 'strata' ? '地层展开程度' : '观察位置') : '演示进度' };
}

/** Near/far remains a comparison at one instant; entering the warning from the
 * structural view starts the process. */
export function restartForSelection(figure: Pick<Figure, 'effect' | 'restartOnSelection'>, previous: number, next: number) {
  return previous !== next && (figure.effect === 'quake' ? previous === 0 && next > 0 : !!figure.restartOnSelection);
}
