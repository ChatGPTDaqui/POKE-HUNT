"""Gera src/cursores.css: seta pixel art de Poke Bola (normal, clicavel, bloqueado).
Cada cursor e um PNG 32x32 (grade 16x16 ampliada 2x) embutido como data URI.
Rodar: python scripts/arte/gerar-cursores.py"""
import base64, io, os
from PIL import Image, ImageDraw

G = 16
OFF = 2  # contorno escuro (1) + halo claro (1) antes do corpo
CONTORNO = (21, 24, 29, 255)
HALO = (255, 255, 255, 255)
VERMELHO = (226, 62, 62, 255)
BRANCO = (245, 236, 213, 255)
CINZA_A = (120, 126, 136, 255)
CINZA_B = (190, 190, 190, 255)
# Corpo da seta 5x11, ponta fina (1 pixel de largura nas 2 primeiras linhas) (X = preenchido). Linhas 0-5 vermelho, 6-10 creme; sem faixa: o contorno ja separa.
CORPO = ["X....", "X....", "XX...", "XX...", "XXX..", "XXX..", "XXXX.", "XXXXX", "XXX..", "X.XX.", "..XX."]
# Poke Bola 7x7 ja com contorno: '.' vazio, 'o' contorno, 'r' vermelho, 'w' creme
BOLA = ["..ooo..", ".orrro.", "orrrrro", "ooowooo", "owwwwwo", ".owwwo.", "..ooo.."]
VIZ8 = ((-1,0),(1,0),(0,-1),(0,1),(-1,-1),(1,1),(-1,1),(1,-1))
VIZ4 = VIZ8[:4]

def ao_redor(img, viz, cor):
    """Pinta `cor` em todo pixel vazio encostado num pixel opaco."""
    o = img.load(); novo = []
    for y in range(G):
        for x in range(G):
            if o[x, y][3]: continue
            for dx, dy in viz:
                nx, ny = x + dx, y + dy
                if 0 <= nx < G and 0 <= ny < G and o[nx, ny][3]:
                    novo.append((x, y)); break
    for x, y in novo: o[x, y] = cor

def seta(topo, base, com_bola=False):
    img = Image.new('RGBA', (G, G), (0, 0, 0, 0)); o = img.load()
    for j, linha in enumerate(CORPO):
        for i, c in enumerate(linha):
            if c == 'X':
                o[OFF+i, OFF+j] = topo if j < 6 else base
    ao_redor(img, VIZ4, CONTORNO)  # 4 vizinhos: nao quadra a ponta
    if com_bola:
        bx, by = OFF + 6, OFF + 6
        for j, linha in enumerate(BOLA):
            for i, c in enumerate(linha):
                cor = {'o': CONTORNO, 'r': VERMELHO, 'w': BRANCO}.get(c)
                if cor: o[bx+i, by+j] = cor
    ao_redor(img, VIZ4, HALO)
    return img

def uri(img):
    big = img.resize((G*2, G*2), Image.NEAREST)
    b = io.BytesIO(); big.save(b, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()

normal = seta(VERMELHO, BRANCO)
clicavel = seta(VERMELHO, BRANCO, True)
bloqueado = seta(CINZA_A, CINZA_B)
css = f"""/* GERADO por scripts/arte/gerar-cursores.py: nao editar a mao.
   Seta pixel art de Poke Bola. Ponta no pixel 2,2 da grade 16 (hotspot 4 4 em 32px).
   `cursor` aceita so 1 imagem por estado; o fallback cobre navegador sem suporte. */
:root {{
  --cursor-normal: url("{uri(normal)}") 4 4, default;
  --cursor-clicavel: url("{uri(clicavel)}") 4 4, pointer;
  --cursor-bloqueado: url("{uri(bloqueado)}") 4 4, not-allowed;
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
