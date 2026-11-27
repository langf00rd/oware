// Typed doorway to the shared list of Ghana's regions and towns (also used by the server to validate).
import { REGIONS as ALL } from '../../shared/places.js';

export const REGIONS = ALL as Record<string, string[]>;
export const REGION_NAMES = Object.keys(REGIONS).sort();
