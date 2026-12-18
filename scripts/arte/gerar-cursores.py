"""Gera src/cursores.css: seta pixel art de Poke Bola (normal, clicavel, bloqueado).
Cada cursor e um PNG 32x32 desenhado pixel a pixel (sem ampliar), embutido como data URI.
Rodar: python scripts/arte/gerar-cursores.py"""
import base64, io, math, os
from PIL import Image, ImageDraw

N = 32
OFF = 2  # contorno escuro (1) + halo claro (1) antes da ponta
CONTORNO = (21, 24, 29, 255)
HALO = (255, 255, 255, 255)
VERM, VERM_LUZ, VERM_SOMBRA = (226, 62, 62, 255), (255, 134, 124, 255), (160, 34, 44, 255)
CREME, CREME_LUZ, CREME_SOMBRA = (245, 236, 213, 255), (255, 252, 240, 255), (196, 184, 156, 255)
CINZA, CINZA_LUZ, CINZA_SOMBRA = (150, 156, 166, 255), (196, 200, 208, 255), (100, 106, 116, 255)
# Seta classica com ponta fina: a ponta e (0,0); coordenadas em pixels de 1x.
SETA = [(0, 0), (0, 18), (4.2, 14.2), (7.2, 21), (10.2, 19.8), (7.4, 13), (12.6, 13)]
CINTURA = 11  # linha (relativa a ponta) onde acaba o vermelho
VIZ4 = ((-1, 0), (1, 0), (0, -1), (0, 1))

def mascara_seta():
    s = 8  # supersample so pra a borda diagonal sair limpa; depois corta em 1 bit
    big = Image.new('L', (N * s, N * s), 0)
    ImageDraw.Draw(big).polygon([((OFF + x) * s + s // 2, (OFF + y) * s + s // 2) for x, y in SETA], fill=255)
    small = big.resize((N, N), Image.BOX)
    return small.point(lambda v: 255 if v >= 128 else 0)

def ao_redor(img, cor):
    o = img.load(); novo = []
    for y in range(N):
        for x in range(N):
            if o[x, y][3]: continue
            for dx, dy in VIZ4:
                nx, ny = x + dx, y + dy
                if 0 <= nx < N and 0 <= ny < N and o[nx, ny][3]:
                    novo.append((x, y)); break
    for x, y in novo: o[x, y] = cor

def seta(paleta):
    verm, vluz, vsom, cre, cluz, csom = paleta
    m = mascara_seta().load()
    img = Image.new('RGBA', (N, N), (0, 0, 0, 0)); o = img.load()
    for y in range(N):
        xs = [x for x in range(N) if m[x, y]]
        if not xs: continue
        for x in xs:
            topo = y - OFF < CINTURA
            cor, luz, som = (verm, vluz, vsom) if topo else (cre, cluz, csom)
            largura = len(xs)
            if largura >= 4 and x == xs[0] + 1: cor = luz        # brilho na borda esquerda
            elif largura >= 4 and x == xs[-1]: cor = som         # sombra na borda direita
            o[x, y] = cor
        if y - OFF == CINTURA:                                   # cintura da Poke Bola
            for x in xs: o[x, y] = CONTORNO
    ao_redor(img, CONTORNO)
    return img

def bola(img, cx, cy, r=5.6):
    o = img.load()
    for y in range(N):
        for x in range(N):
            dx, dy = x + .5 - cx, y + .5 - cy
            d = math.hypot(dx, dy)
            if d > r: continue
            if d > r - 1.1: o[x, y] = CONTORNO; continue
            if abs(dy) <= 0.9: o[x, y] = CONTORNO; continue
            topo = dy < 0
            cor = VERM if topo else CREME
            if dx + dy < -4.2 and topo: cor = VERM_LUZ         # brilho no alto-esquerda
            elif dx + dy > 4.0: cor = VERM_SOMBRA if topo else CREME_SOMBRA
            o[x, y] = cor
    for y in range(N):                                           # botao central
        for x in range(N):
            d = math.hypot(x + .5 - cx, y + .5 - cy)
            if d <= 2.1: o[x, y] = CONTORNO
            if d <= 1.2: o[x, y] = CREME_LUZ

def uri(img):
    b = io.BytesIO(); img.save(b, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()

def com_halo(img):
    ao_redor(img, HALO); return img

normal = com_halo(seta((VERM, VERM_LUZ, VERM_SOMBRA, CREME, CREME_LUZ, CREME_SOMBRA)))
clic = seta((VERM, VERM_LUZ, VERM_SOMBRA, CREME, CREME_LUZ, CREME_SOMBRA))
bola(clic, 23, 23)
clicavel = com_halo(clic)
bloqueado = com_halo(seta((CINZA, CINZA_LUZ, CINZA_SOMBRA, CINZA, CINZA_LUZ, CINZA_SOMBRA)))
css = f"""/* GERADO por scripts/arte/gerar-cursores.py: nao editar a mao.
   Seta pixel art de Poke Bola, 32x32 desenhada pixel a pixel. Ponta no pixel 2,2 (hotspot 2 2).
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
tmp = os.environ.get('TEMP', '.')
for nome, im in (('normal', normal), ('clicavel', clicavel), ('bloqueado', bloqueado)):
    im.save(os.path.join(tmp, f'cursor-{nome}.png'))
print('ok', len(css), 'bytes')
