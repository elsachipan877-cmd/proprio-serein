// Charge le moteur du site (même code que les outils gratuits) côté serveur.
// Source unique : index.html + irl.js, inclus dans la fonction via netlify.toml (included_files).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

let cache = null;
function findRoot() {
  const tries = [process.env.ABO_ROOT, process.cwd(), path.resolve(process.cwd(), '..'), path.resolve(new URL('.', import.meta.url).pathname, '../../..')].filter(Boolean);
  for (const t of tries) if (fs.existsSync(path.join(t, 'index.html')) && fs.existsSync(path.join(t, 'irl.js'))) return t;
  throw new Error('index.html / irl.js introuvables');
}
export function core() {
  if (cache) return cache;
  const root = findRoot();
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const irl = fs.readFileSync(path.join(root, 'irl.js'), 'utf8');
  const src = html.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
  const ctx = { window: {}, console, Date, Math, Intl, String, Number, Array, Object, JSON, parseFloat, parseInt, isNaN };
  vm.createContext(ctx);
  vm.runInContext(irl, ctx);
  vm.runInContext(src.replace('var Q =', 'this.Q =').replace('var Q=', 'this.Q='), ctx);
  const { jsPDF } = require('jspdf');
  cache = { Q: ctx.Q, jsPDF, IRL: ctx.window.IRL_DATA };
  return cache;
}
export function pdfBuffer(doc) { return Buffer.from(doc.output('arraybuffer')); }
