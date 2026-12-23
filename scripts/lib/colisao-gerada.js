// Le `COLISAO_POR_ARTE` do .ts gerado sem compilar TypeScript.
//
// O arquivo tem DUAS exportacoes (a segunda e `COLISAO_DE_DUELO_POR_ARTE`), e
// por isso o corte para no `}` que fecha a primeira, na coluna zero. Cada
// script tinha a sua copia deste parser e todas quebraram quando a segunda
// exportacao entrou.
const fs = require('fs');

function lerColisaoPorArte(arquivo) {
  const fonte = fs.readFileSync(arquivo, 'utf8').replace(/\r\n/g, '\n');
  const inicio = fonte.indexOf('= {', fonte.indexOf('COLISAO_POR_ARTE'));
  const fim = fonte.indexOf('\n}', inicio);
  if (inicio < 0 || fim < 0) throw new Error(`COLISAO_POR_ARTE nao encontrado em ${arquivo}`);
  return JSON.parse(fonte.slice(inicio + 2, fim + 2));
}

module.exports = { lerColisaoPorArte };
