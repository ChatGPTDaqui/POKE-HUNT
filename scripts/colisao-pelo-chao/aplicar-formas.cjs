// Colisao por FORMAS DECLARADAS (22/12/2026, pedido do dono: "refazer e melhorar
// todo o wall block dos mapas").
//
// Le as formas de ./formas/*.cjs e pinta a referencia de colisao
// (scripts/body-block-refs/<ref>.png), que build-sub-bioma-collision.js converte
// em grade. As ondas anteriores separavam chao por COR, e cor nao distingue nevoa
// de parede nem sombra de buraco: era assim que chao livre virava bloqueio e
// pedra virava chao.
//
// Cada mapa, em px de uma previa 1024 (ou `previa`):
//   limpar  apaga toda a tinta rosa antes; `chao` passa a ser a area inteira
//   chao    formas andaveis
//   tirar   obstaculos, sempre por cima do chao
//   spawn   [x,y] move (ou cria) o circulo amarelo
// Formas: [x0,y0,x1,y1] | {e:[cx,cy,rx,ry]} | {p:[x,y,...]} | {l:[x,y,...], w}
//
// Rodar de novo da o mesmo resultado, mas RETIRAR uma forma da lista exige voltar
// a referencia antes: git checkout -- scripts/body-block-refs/<ref>.png
//
//   node scripts/colisao-pelo-chao/aplicar-formas.cjs [ref,ref]
'use strict';
const fs = require('fs'), path = require('path');
const { PNG } = require('pngjs');

const REFS = path.join(__dirname, '..', 'body-block-refs');
const ROSA = [255, 80, 220], VAZIO = [70, 70, 70], AMARELO = [254, 242, 0];
// Mesma cor que build-sub-bioma-collision.js#isObstaculoDeclarado reconhece.
const OBSTACULO = [20, 0, 40];

const MAPAS = {};
for (const f of fs.readdirSync(path.join(__dirname, 'formas')).sort()) {
  for (const [k, v] of Object.entries(require('./formas/' + f))) {
    if (MAPAS[k]) throw new Error(`${k} declarado duas vezes (${f})`);
    MAPAS[k] = v;
  }
}

function normalizar(f) {
  if (Array.isArray(f)) {
    if (f.length !== 4 || f[0] >= f[2] || f[1] >= f[3]) throw new Error(`retangulo invalido: ${f}`);
    return { caixa: f, dentro: (x, y) => x >= f[0] && x <= f[2] && y >= f[1] && y <= f[3] };
  }
  if (f.e) {
    const [cx, cy, rx, ry] = f.e;
    return { caixa: [cx - rx, cy - ry, cx + rx, cy + ry], dentro: (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 };
  }
  const v = f.p || f.l, pts = [];
  if (!v || v.length % 2) throw new Error(`forma invalida: ${JSON.stringify(f)}`);
  for (let i = 0; i < v.length; i += 2) pts.push([v[i], v[i + 1]]);
  const m = f.l ? f.w / 2 : 0, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  if (f.l && !f.w) throw new Error(`linha sem espessura: ${JSON.stringify(f)}`);
  const caixa = [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m];
  if (f.l) {
    return { caixa, dentro: (x, y) => pts.some(([bx, by], i) => {
      if (!i) return false;
      const [ax, ay] = pts[i - 1], dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x - ax - t * dx, y - ay - t * dy) <= m;
    }) };
  }
  return { caixa, dentro: (x, y) => {
    let d = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
    }
    return d;
  } };
}

// Os mesmos testes de cor do gerador.
const ehRosa = (r, g, b) => r > 180 && b > 150 && g < r - 60 && g < b - 60;
const ehVerde = (r, g, b) => g >= 200 && r <= g - 120 && b <= g - 100 && b >= 40;
const ehAmarelo = (r, g, b) => r >= 235 && g >= 215 && b <= 45 && Math.abs(r - g) <= 45;

const so = process.argv[2] && process.argv[2].split(',');
for (const [ref, cfg] of Object.entries(MAPAS)) {
  if (so && !so.includes(ref)) continue;
  const arq = path.join(REFS, ref + '.png'), png = PNG.sync.read(fs.readFileSync(arq)), { width: W, height: H, data } = png;
  const k = W / (cfg.previa || 1024);
  const pintar = (i, c) => { data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255; };
  const marcador = (i) => ehAmarelo(data[i], data[i + 1], data[i + 2]) || ehVerde(data[i], data[i + 1], data[i + 2]);
  const forma = (f, cor) => {
    const { caixa: [x0, y0, x1, y1], dentro } = normalizar(f);
    for (let y = Math.max(0, Math.floor(y0 * k)); y < Math.min(H, y1 * k); y++) for (let x = Math.max(0, Math.floor(x0 * k)); x < Math.min(W, x1 * k); x++) {
      const i = (y * W + x) * 4;
      if (dentro((x + 0.5) / k, (y + 0.5) / k) && !marcador(i)) pintar(i, cor);
    }
  };
  if (cfg.limpar || cfg.spawn) {
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      if (cfg.limpar && ehRosa(r, g, b)) pintar(i, VAZIO);
      else if (cfg.spawn && ehAmarelo(r, g, b)) pintar(i, cfg.limpar ? VAZIO : ROSA);
    }
  }
  for (const f of cfg.chao || []) forma(f, ROSA);
  for (const f of cfg.tirar || []) forma(f, OBSTACULO);
  if (cfg.spawn) forma({ e: [cfg.spawn[0], cfg.spawn[1], 28 / k, 28 / k] }, AMARELO);
  fs.writeFileSync(arq, PNG.sync.write(png));
  console.log(ref.padEnd(20), (cfg.chao || []).length, 'chao', (cfg.tirar || []).length, 'obstaculos');
}
