"""Gera a fonte "Poke Digitos" (src/fonts): so os digitos 0-9, desenhados em grade 5x7.

Por que existe: na Pixelify Sans, 2/3/5/8/9 ficam parecidos em tamanho pequeno.
Estes digitos tem silhuetas distintas e largura unica (numeros nao "dançam").
A fonte entra ANTES da Pixelify nas pilhas (so ela tem 0-9; o resto cai na Pixelify).
Uso: python scripts/fonte/gerar-digitos.py  (precisa de fonttools e brotli)
Os digitos sao obra nova, sob a SIL OFL 1.1 como a Pixelify Sans.
"""
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

DIGITOS = {
    '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    '1': ['..#..', '.##..', '#.#..', '..#..', '..#..', '..#..', '#####'],
    '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
    '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    '6': ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
    '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
    '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    '9': ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
}
NOMES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
# (largura da celula, altura da celula, avanço) — espelham as medidas da Pixelify 400/700.
PESOS = {400: (93, 92, 586), 700: (96, 93, 603)}
X0, Y0 = 60, -12


def contornos(linhas, cw, ch):
    """Une os pixels em contornos: arestas internas se anulam, o resto encadeia."""
    arestas = {}
    h = len(linhas)
    for r, linha in enumerate(linhas):
        y = h - 1 - r
        for c, v in enumerate(linha):
            if v != '#':
                continue
            p = [(c, y), (c, y + 1), (c + 1, y + 1), (c + 1, y)]  # horario
            for i in range(4):
                a, b = p[i], p[(i + 1) % 4]
                if (b, a) in arestas:
                    del arestas[(b, a)]
                else:
                    arestas[(a, b)] = True
    saida = {}
    for a, b in arestas:
        saida.setdefault(a, []).append(b)
    contornos = []
    while saida:
        ini = next(iter(saida))
        cur, pts = ini, []
        while True:
            pts.append(cur)
            prox = saida[cur].pop()
            if not saida[cur]:
                del saida[cur]
            cur = prox
            if cur == ini:
                break
        # remove vertices colineares
        n = len(pts)
        lim = [pts[i] for i in range(n)
               if (pts[i][0] - pts[i-1][0]) * (pts[(i+1) % n][1] - pts[i][1])
               != (pts[i][1] - pts[i-1][1]) * (pts[(i+1) % n][0] - pts[i][0])]
        contornos.append([(X0 + x * cw, Y0 + y * ch) for x, y in lim])
    return contornos


def gerar(peso):
    cw, ch, avanco = PESOS[peso]
    nome = 'Poke Digitos'
    glifos, metricas = {'.notdef': TTGlyphPen(None).glyph()}, {'.notdef': (avanco, 0)}
    for d, n in zip('0123456789', NOMES):
        pen = TTGlyphPen(None)
        for ct in contornos(DIGITOS[d], cw, ch):
            # TrueType: contorno externo anti-horario; os encadeados saem horarios
            pen.moveTo(ct[0])
            for p in reversed(ct[1:]):
                pen.lineTo(p)
            pen.closePath()
        glifos[n] = pen.glyph()
        metricas[n] = (avanco, X0)
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(list(glifos))
    fb.setupCharacterMap({ord(d): n for d, n in zip('0123456789', NOMES)})
    fb.setupGlyf(glifos)
    fb.setupHorizontalMetrics(metricas)
    fb.setupHorizontalHeader(ascent=900, descent=-200)
    estilo = 'Bold' if peso == 700 else 'Regular'
    fb.setupNameTable({'familyName': nome, 'styleName': estilo,
                       'licenseDescription': 'SIL Open Font License 1.1'})
    fb.setupOS2(usWeightClass=peso, sTypoAscender=900, sTypoDescender=-200, usWinAscent=900, usWinDescent=200)
    fb.setupPost()
    fb.font.flavor = 'woff2'
    saida = Path(__file__).resolve().parents[2] / 'src' / 'fonts' / f'poke-digitos-{peso}.woff2'
    fb.save(saida)
    print(saida)


for p in PESOS:
    gerar(p)
