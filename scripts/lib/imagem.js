// Le PNG ou WebP como { width, height, rgba }. WebP passa pelo ffmpeg, porque o
// decodificador daqui (png.js) so conhece PNG.
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { decodePng } = require('./png.js');

function lerImagem(caminho) {
  if (!/\.webp$/i.test(caminho)) return decodePng(readFileSync(caminho));
  return decodePng(execFileSync('ffmpeg',
    ['-v', 'error', '-i', caminho, '-pix_fmt', 'rgba', '-c:v', 'png', '-f', 'image2pipe', '-'],
    { maxBuffer: 256 * 1024 * 1024 }));
}

module.exports = { lerImagem };
