// Os sigilos da orbita, em pixel art de 9x9. Bitmap e nao vetor: nesse tamanho
// uma curva suavizada vira borrao, e o desenho tem que se ler em 9 pixels.
//   # contorno   a base   b meio   c nucleo   . vazio
export const SIGILOS: Record<string, readonly string[]> = {
  coracao: ['.##...##.', '#bb#.#bb#', '#bcb#bab#', '#bbbbbaa#', '#bbbbbaa#', '.#bbbaa#.', '..#baa#..', '...#a#...', '....#....'],
  broto: ['.......##', '.##...#c#', '#bb#.#cb#', '#bcb##b#.', '.#bb#b#..', '..#####..', '...#a#...', '..#aaa#..', '..#####..'],
  prego: ['..#####..', '.#ccbba#.', '..##b##..', '...#b#...', '...#b#...', '...#b#...', '...#a#...', '...#a#...', '....#....'],
  lua: ['...####..', '..#ccb#..', '.#cb##...', '#cb#.....', '#cb#..#..', '#cb#.#c#.', '#bbb##b#.', '.#abbba#.', '..#####..'],
  raiva: ['.##...##.', '#cb#.#bc#', '.#bb#bb#.', '..##.##..', '...#.#...', '..##.##..', '.#bb#bb#.', '#ba#.#ab#', '.##...##.'],
  repetir: ['...####.#', '..#cbb##b', '.#c###bb#', '#b#..#bb#', '#b#...##.', '#b#....#.', '#bb#..#a#', '.#bbbba#.', '..#####..'],
  cadeado: ['..#####..', '.#cb#cb#.', '.#b#.#b#.', '.#b#.#b#.', '#########', '#cbbbbba#', '#bb###ba#', '#bbb#baa#', '#########'],
  corrente: ['.####....', '#cbbb#...', '#b##b##..', '#b#cbbb#.', '#bb#bb#b#', '.##b##.b#', '..#b##bb#', '...#bbba#', '....####.'],
  mira: ['...###...', '.##cbc##.', '.#.#b#.#.', '#c#...#c#', '#bb.c.bb#', '#c#...#c#', '.#.#b#.#.', '.##cbc##.', '...###...'],
  estrela: ['....#....', '...#c#...', '...#c#...', '####cb###', '#cccccba#', '.##cbb##.', '.#cb#ba#.', '#cb#.#ba#', '###...###'],
  olho: ['..#####..', '.#ccccc#.', '#cc###cc#', '#c##b##c#', '#c#bcb#c#', '#c##b##c#', '#cc###cc#', '.#ccccc#.', '..#####..'],
  cruz_partida: ['...###...', '...#c##..', '.###c#b##', '#cccb##b#', '#bb##bba#', '#b##bbba#', '##.#ba###', '...#ba#..', '...####..'],
  nota: ['...######', '...#cbbb#', '...#c##b#', '...#b#.b#', '...#b#.b#', '.###b###b', '#bbb#bbb#', '#bba#bba#', '.###.###.'],
  sonolento: ['..#####..', '.#ccccb#.', '#cc##ccb#', '#cccc#cb#', '#ccc#ccb#', '#cc##cba#', '.#bbbba#.', '..####a#.', '......##.'],
  troca: ['..#......', '.#c#.....', '#cccccc#.', '.#c#####.', '..#...#..', '.#####b#.', '.#bbbbbb#', '.....#b#.', '......#..'],
  mao: ['..#.#.#..', '.#c#c#c#.', '.#c#c#c##', '.#c#c#c#b', '##ccccccb', '#c#ccccb#', '#cccccbb#', '.#ccbbb#.', '..#####..'],
  mascara: ['.#######.', '#ccccbbb#', '#c##c##b#', '#c##c##b#', '#ccccbbb#', '#c#ccb#b#', '.#c###b#.', '..#cbb#..', '...###...'],
  caveira: ['..#####..', '.#ccccb#.', '#cccccbb#', '#c##c##b#', '#c##c##b#', '#ccc#cbb#', '.#ccccb#.', '.#c#c#b#.', '..#####..'],
  orbe: ['..#####..', '.#cbbba#.', '#ccbbbba#', '#cbbbbaa#', '#bbbbbaa#', '#bbbbbaa#', '#bbbaaaa#', '.#aaaaa#.', '..#####..'],
  proibido: ['..#####..', '.#bbbbb#.', '#bb###bb#', '#b##.#bb#', '#b#.#b#b#', '#bb#.##b#', '#bb###aa#', '.#baaaa#.', '..#####..'],
  boneco: ['.##...##.', '#cb###cb#', '#cccccbb#', '.#c#c#b#.', '.#cccbb#.', '#ccbbbba#', '#b#bbb#a#', '.#bb#aa#.', '..##.##..'],
  sol: ['....#....', '.#.#c#.#.', '..#ccc#..', '.#cccbb#.', '#cccbbbb#', '.#cbbba#.', '..#bba#..', '.#.#a#.#.', '....#....'],
  fruta: ['.....##..', '...##b#..', '..#c##...', '.#ccbb##.', '#ccbbbba#', '#cbbbbaa#', '#bbbbaaa#', '.#baaaa#.', '..#####..'],
  nuvem: ['...###...', '..#ccc##.', '.#ccccbb#', '#ccccccb#', '#cccccbb#', '#bbbbbba#', '.#######.', '..#..#...', '.#..#....'],
  mais: ['...###...', '...#c#...', '...#c#...', '####c####', '#ccccbbb#', '####b####', '...#b#...', '...#a#...', '...###...'],
  menos: ['.........', '.........', '.........', '#########', '#ccccbba#', '#########', '.........', '.........', '.........'],
  chama: ['....#....', '...#b#...', '..#bb#...', '..#bcb##.', '.#bccb#b#', '#bbcccbb#', '#bccccba#', '.#bccba#.', '..#####..'],
  espada: ['.......##', '......#c#', '.....#cb#', '....#cb#.', '.#.#cb#..', '#a#cb#...', '.#ab#....', '#a##a#...', '###..#...'],
  escudo: ['#########', '#cccbbbb#', '#cccbbbb#', '#cccbbba#', '#ccbbbba#', '.#cbbba#.', '.#cbbba#.', '..#bba#..', '...###...'],
  cristal: ['....#....', '...#c#...', '..#ccb#..', '.#cccbb#.', '#ccccbba#', '.#bbbaa#.', '..#bba#..', '...#a#...', '....#....'],
  bota: ['..####...', '..#cb#...', '..#cb#...', '..#cb#...', '..#cbb##.', '..#cbbbb#', '..#bbbba#', '..#aaaaa#', '..#######'],
  vulto: ['..#####..', '.#ccccb#.', '#ccccccb#', '#c#cc#cb#', '#cccccbb#', '#cccccbb#', '#ccbccbb#', '#b#bb#ba#', '.#.##.##.'],
  vento: ['....##...', '...#cc#..', '..#..#c#.', '######c#.', '#cccccb#.', '########.', '#bbbbbbb#', '#####.#b#', '.....###.'],
  gota: ['....#....', '...#c#...', '...#cb#..', '..#ccb#..', '.#ccbbb#.', '.#cbbbb#.', '.#bbbba#.', '..#baa#..', '...###...'],
  grade: ['#########', '#cbbbbba#', '##b#b#b##', '.#b#b#b#.', '.#b#b#b#.', '.#b#b#b#.', '##b#b#b##', '#bbbbbaa#', '#########'],
  asa: ['.....####', '...##ccb#', '..#cccb#.', '.#cccbb#.', '#cccb##..', '#ccbbb#..', '#cbb##...', '.#bba#...', '..###....'],
  raio: ['....####.', '...#cc#..', '..#cc#...', '.#ccb###.', '#ccbbba#.', '.##bba#..', '..#ba#...', '.#a#.....', '.##......'],
}

const usados: Record<string, (0 | 1 | 2 | 3)> = { '#': 0, a: 1, b: 2, c: 3 }

/** Carimba o sigilo centrado em (x, y), um retangulo por pixel. */
export function carimbarSigilo(ctx: CanvasRenderingContext2D, nome: string, x: number, y: number, cores: readonly [string, string, string, string]): void {
  const linhas = SIGILOS[nome]
  if (!linhas) return
  const x0 = Math.round(x) - 4, y0 = Math.round(y) - 4
  for (let cor = 0; cor < 4; cor++) {
    ctx.fillStyle = cores[cor]
    for (let j = 0; j < linhas.length; j++) {
      for (let i = 0; i < linhas[j].length; i++) if (usados[linhas[j][i]] === cor) ctx.fillRect(x0 + i, y0 + j, 1, 1)
    }
  }
}
