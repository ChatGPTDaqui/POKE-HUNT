"""Gera src/cursores.css: seta pixel art de Poke Bola (normal, clicavel, bloqueado).
Cada cursor e um PNG 32x32 (grade 16x16 ampliada 2x) embutido como data URI.
Rodar: python scripts/arte/gerar-cursores.py"""
import base64, io, os
from PIL import Image, ImageDraw

G = 16
CONTORNO = (21, 24, 29, 255)
VERMELHO = (226, 62, 62, 255)
BRANCO = (245, 236, 213, 255)
FAIXA = CONTORNO
CINZA_A = (120, 126, 136, 255)
CINZA_B = (190, 190, 190, 255)
POLIGONO = [(1, 1), (1, 13), (4, 10), (7, 15), (9, 14), (6, 9), (11, 9)]

def mascara():
    m = Image.new('L', (G, G), 0)
    ImageDraw.Draw(m).polygon(POLIGONO, fill=255)
    return m.point(lambda v: 255 if v > 127 else 0)

def seta(topo, base):
    m = mascara()
    px = m.load()
    img = Image.new('RGBA', (G, G), (0, 0, 0, 0))
    out = img.load()
    for y in range(G):
        for x in range(G):
            for dx, dy in ((-1,0),(1,0),(0,-1),(0,1),(-1,-1),(1,1),(-1,1),(1,-1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < G and 0 <= ny < G and px[nx, ny] and not px[x, y]:
                    out[x, y] = CONTORNO
    for y in range(G):
        for x in range(G):
            if px[x, y]:
                out[x, y] = FAIXA if y == 7 else (topo if y < 7 else base)
    return img

def bola(img, ox, oy):
    # Poke Bola 5x5: topo vermelho, faixa, base branca, botao central
    o = img.load()
    forma = ["01110", "11111", "11111", "11111", "01110"]
    for j, linha in enumerate(forma):
        for i, c in enumerate(linha):
            if c == '1':
                o[ox+i, oy+j] = VERMELHO if j < 2 else BRANCO
    for i in range(5):
        o[ox+i, oy+2] = CONTORNO
    for j, linha in enumerate(forma):
        for i, c in enumerate(linha):
            if c == '0': continue
    # contorno da bola
    cont = [(1,-1),(2,-1),(3,-1),(0,0),(4,0),(-1,1),(5,1),(-1,2),(5,2),(-1,3),(5,3),(0,4),(4,4),(1,5),(2,5),(3,5)]
    for dx, dy in cont:
        x, y = ox+dx, oy+dy
        if 0 <= x < G and 0 <= y < G: o[x, y] = CONTORNO
    return img

def uri(img):
    big = img.resize((G*2, G*2), Image.NEAREST)
    b = io.BytesIO(); big.save(b, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()

normal = seta(VERMELHO, BRANCO)
clicavel = bola(seta(VERMELHO, BRANCO), 10, 10)
bloqueado = seta(CINZA_A, CINZA_B)
css = f"""/* GERADO por scripts/arte/gerar-cursores.py: nao editar a mao.
   Seta pixel art de Poke Bola. Ponta no pixel 1,1 da grade 16 (hotspot 2 2 em 32px).
   `cursor` aceita so 1 imagem por estado; o fallback cobre navegador sem suporte. */
:root {{
  --cursor-normal: url("{uri(normal)}") 2 2, default;
  --cursor-clicavel: url("{uri(clicavel)}") 2 2, pointer;
  --cursor-bloqueado: url("{uri(bloqueado)}") 2 2, not-allowed;
}}
html, body {{ cursor: var(--cursor-normal); }}
button, a, summary, select, label, [role='button'], [role='tab'], [role='menuitem'], .cursor-pointer {{ cursor: var(--cursor-clicavel); }}
button:disabled, [aria-disabled='true'], .cursor-not-allowed {{ cursor: var(--cursor-bloqueado); }}
.cursor-default {{ cursor: var(--cursor-normal); }}
"""
saida = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'cursores.css')
open(saida, 'w', newline='\n').write(css)
for nome, im in (('normal', normal), ('clicavel', clicavel), ('bloqueado', bloqueado)):
    im.resize((G*8, G*8), Image.NEAREST).save(os.path.join(os.environ.get('TEMP', '.'), f'cursor-{nome}.png'))
print('ok', len(css), 'bytes')
