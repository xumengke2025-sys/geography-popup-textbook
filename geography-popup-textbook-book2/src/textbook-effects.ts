import type { Figure } from './textbook-catalog';
import { processTimeline } from './textbook-timeline';

export function evaluateFigure(figure: Figure, phase: number, selection: number): string {
  const info = processTimeline(figure, phase, selection);
  return info ? `${info.stage}：${info.title}` : figure.title;
}
