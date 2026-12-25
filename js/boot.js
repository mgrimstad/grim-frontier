// Which star system is open decides which game loads: Sol (js/main.js) or Vesper (js/vesper/vmain.js).
import { openSystem } from './keys.js';
if (openSystem() === 'vesper') import('./vesper/vmain.js'); else import('./main.js');
