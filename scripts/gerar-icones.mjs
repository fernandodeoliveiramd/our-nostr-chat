// Gera os ícones PWA da Identidade Flúor (fundo #FF4278 + bolha geométrica #121217).
// Uso: node scripts/gerar-icones.mjs  (os PNGs ficam em public/ e são versionados)
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const FUNDO = [0xff, 0x42, 0x78]; // #FF4278 (Flúor)
const GLIFO = [0x12, 0x12, 0x17]; // #121217 (Tinta)

const tabelaCrc = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = tabelaCrc[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function bloco(tipo, dados) {
  const t = Buffer.from(tipo, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(dados.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, dados])));
  return Buffer.concat([len, t, dados, crc]);
}

function produtoVetorial(ax, ay, bx, by, px, py) {
  return (bx - ax) * (py - ay) - (by - ay) * (px - ax);
}

function dentroDoTriangulo(px, py, ax, ay, bx, by, cx, cy) {
  const d1 = produtoVetorial(ax, ay, bx, by, px, py);
  const d2 = produtoVetorial(bx, by, cx, cy, px, py);
  const d3 = produtoVetorial(cx, cy, ax, ay, px, py);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}

/**
 * Coordenadas exatas do SVG (viewBox 0..108) de IDENTIDADE.md §4:
 * Retângulo arredondado [12..92] x [22..74] com raio 14 + cauda (52,74)-(36,94)-(40,74).
 */
function dentroDoGlifo(u, v) {
  const [x0, x1, y0, y1, r] = [12, 92, 22, 74, 14];
  if (u >= x0 && u <= x1 && v >= y0 && v <= y1) {
    const cx = Math.min(Math.max(u, x0 + r), x1 - r);
    const cy = Math.min(Math.max(v, y0 + r), y1 - r);
    if (Math.hypot(u - cx, v - cy) <= r) return true;
  }
  return dentroDoTriangulo(u, v, 52, 73, 36, 94, 40, 73);
}

function png(tamanho, escala) {
  const linhas = Buffer.alloc((tamanho * 3 + 1) * tamanho);
  const amostras = 4; // supersampling 4x4 para bordas suaves
  const totalAmostras = amostras * amostras;

  for (let y = 0; y < tamanho; y++) {
    const base = y * (tamanho * 3 + 1);
    for (let x = 0; x < tamanho; x++) {
      let acertos = 0;
      for (let sy = 0; sy < amostras; sy++) {
        for (let sx = 0; sx < amostras; sx++) {
          const nx = ((x + (sx + 0.5) / amostras) / tamanho) * 108;
          const ny = ((y + (sy + 0.5) / amostras) / tamanho) * 108;
          const u = (nx - 54) / escala + 54;
          const v = (ny - 54) / escala + 54;
          if (dentroDoGlifo(u, v)) acertos++;
        }
      }
      const t = acertos / totalAmostras;
      linhas[base + 1 + x * 3] = Math.round(FUNDO[0] * (1 - t) + GLIFO[0] * t);
      linhas[base + 2 + x * 3] = Math.round(FUNDO[1] * (1 - t) + GLIFO[1] * t);
      linhas[base + 3 + x * 3] = Math.round(FUNDO[2] * (1 - t) + GLIFO[2] * t);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(tamanho, 0);
  ihdr.writeUInt32BE(tamanho, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco("IHDR", ihdr),
    bloco("IDAT", deflateSync(linhas)),
    bloco("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync("public", { recursive: true });
writeFileSync("public/icon-192.png", png(192, 1));
writeFileSync("public/icon-512.png", png(512, 1));
writeFileSync("public/icon-maskable-512.png", png(512, 0.64));
console.log("Ícones Flúor gerados em public/.");
