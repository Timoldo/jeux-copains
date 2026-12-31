// Lecture d'un échiquier sur des photos, dans le téléphone (rien n'est envoyé). Modèle et suivi : ChessCam, licence MIT.
import { loadModel } from '../node_modules/@chesscam/recorder/dist/vision/model.js';
import { AutoCrop } from '../node_modules/@chesscam/recorder/dist/vision/autoCrop.js';
import { goodFit } from '../node_modules/@chesscam/recorder/dist/vision/board.js';
import { stateToBoard } from '../node_modules/@chesscam/recorder/dist/vision/position.js';
import { emptySetup, makeFen } from '../node_modules/@chesscam/recorder/dist/rules/position.js';
const ICI = new URL('./', import.meta.url).href;
export const charger = () => loadModel({ modelUrl: ICI + 'chesscam-v6.tflite', wasmUrl: ICI });

// une photo (canvas) -> { etat: 64 cases x 13 probabilités (a1..h8), sur: échiquier bien repéré }
export async function lire(modele, canvas) {
  const w = canvas.width, h = canvas.height; canvas.videoWidth = w; canvas.videoHeight = h;
  const c = new AutoCrop(); let d = await modele.detect(canvas, null), roi = goodFit(d.board) ? null : c.propose(d.board, w, h);
  if (!roi) { c.update(d.board, w, h, 0); roi = c.roi; }
  if (!roi) return { etat: d.update, sur: false };
  // on relit de plus près, deux fois au plus : le cadre s'ajuste à l'échiquier
  for (let i = 0; i < 2; i++) { d = await modele.detect(canvas, roi); if (!goodFit(d.board)) return { etat: d.update, sur: false }; const x = new AutoCrop(); x.update(d.board, w, h, 0); if (!x.roi) break; roi = x.roi; }
  return { etat: d.update, sur: true };
}
const demi = e => e.map((_, i) => e[63 - i]); // échiquier vu de l'autre côté
const accord = (a, b) => { let s = 0; for (let i = 0; i < 64; i++) for (let j = 0; j < 13; j++) s += a[i][j] * b[i][j]; return s; };
// plusieurs lectures -> { fen: placement des pièces, doutes: cases à vérifier (a1..h8), n: photos utilisées }
export function fondre(lectures) {
  const l = lectures.filter(x => x.sur).map(x => x.etat); if (!l.length) return null;
  // le sens du plateau peut être mal deviné sur une photo : on prend celui où les photos s'accordent, et que la majorité a lu
  const vus = [l[0]]; let tournes = 0; for (const e of l.slice(1)) { const t = demi(e), non = vus.reduce((s, v) => s + accord(v, e), 0), oui = vus.reduce((s, v) => s + accord(v, t), 0); if (oui > non) tournes++; vus.push(oui > non ? t : e); }
  const somme = Array.from({ length: 64 }, (_, i) => Array.from({ length: 13 }, (_, j) => vus.reduce((s, v) => s + v[i][j], 0) / vus.length)), moy = tournes * 2 > l.length ? demi(somme) : somme;
  const s = emptySetup(); s.board = stateToBoard(moy);
  return { fen: makeFen(s).split(' ')[0], doutes: moy.flatMap((p, i) => Math.max(...p) < 0.75 ? [i] : []), n: l.length };
}
