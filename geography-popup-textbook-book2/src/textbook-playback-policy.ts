import type { Figure } from './textbook-catalog';

export interface PlaybackPolicy {
  enabled: boolean;
  autoplay: boolean;
  once: boolean;
  label: string;
  mode: 'cycle' | 'once';
  duration: number;
}

export function playbackPolicy(figure: Figure, _selection = 0, _museum = false): PlaybackPolicy {
  if (figure.playback === 'once') {
    return { enabled: true, autoplay: true, once: true, label: '演示进度', mode: 'once', duration: 14 };
  }
  return { enabled: true, autoplay: true, once: false, label: '演示进度', mode: 'cycle', duration: 16 };
}

export function restartForSelection(figure: Figure, _previous?: number, _next?: number): boolean {
  return Boolean(figure.restartOnSelection);
}
