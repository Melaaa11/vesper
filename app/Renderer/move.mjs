import {bestMove} from './match.mjs';
self.onmessage=e=>self.postMessage(bestMove(e.data.fen,e.data.depth));
