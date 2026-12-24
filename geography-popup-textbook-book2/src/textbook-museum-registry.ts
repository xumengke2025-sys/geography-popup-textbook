import {studies} from './book2-studies';
export const MUSEUM_EXHIBIT_IDS = new Set([
  ...studies.map(s=>s.id),
  'urban-rate','rain-calendar','service-hexagon','land-feedback',
  'migration-balance',
  'land-rent-dial',
  'industrial-locater',
  'transport-hub',
  'sustainability-gears',
]);
