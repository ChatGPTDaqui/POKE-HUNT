"""Gera src/cursores.css: seta pixel art de Poke Bola (normal, clicavel, bloqueado).
Cada cursor e um PNG 32x32 desenhado pixel a pixel (sem ampliar), embutido como data URI.
Rodar: python scripts/arte/gerar-cursores.py"""
import base64, io, math, os
from PIL import Image, ImageDraw

N = 32
OFF = 5  # folga pro bico do contorno (1px) e do halo (2px) na ponta
CONTORNO = (21, 24, 29, 255)
HALO = (255, 255, 255, 255)
VERM, VERM_LUZ, VERM_SOMBRA = (226, 62, 62, 255), (255, 134, 124, 255), (160, 34, 44, 255)
CREME, CREME_LUZ, CREME_SOMBRA = (245, 236, 213, 255), (255, 252, 240, 255), (196, 184, 156, 255)
CINZA, CINZA_LUZ, CINZA_SOMBRA = (150, 156, 166, 255), (196, 200, 208, 255), (100, 106, 116, 255)
# Seta classica com ponta fina: a ponta e (0,0); coordenadas em pixels de 1x.
SETA = [(0, 0), (0, 18), (4.2, 14.2), (7.2, 21), (10.2, 19.8), (7.4, 13), (12.6, 13)]
CINTURA = 11  # linha (relativa a ponta) onde acaba o vermelho
VIZ4 = ((-1, 0), (1, 0), (0, -1), (0, 1))

def deslocar(poli, d, limite=4.0):
    """Afasta o poligono d pixels pra fora com quina em bico (miter); passando do
    limite corta em chanfro. Assim a ponta continua fina em vez de arredondar."""
    area = sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(poli, poli[1:] + poli[:1]))
    sinal = 1 if area > 0 else -1
    n = len(poli); saida = []
    def normal(p, q):
        dx, dy = q[0] - p[0], q[1] - p[1]; l = math.hypot(dx, dy)
        return (sinal * dy / l, -sinal * dx / l)
    for i in range(n):
        n1 = normal(poli[i - 1], poli[i]); n2 = normal(poli[i], poli[(i + 1) % n])
        k = 1 + n1[0] * n2[0] + n1[1] * n2[1]
        mx, my = (n1[0] + n2[0]) / k, (n1[1] + n2[1]) / k
        if math.hypot(mx, my) > limite:
            saida += [(poli[i][0] + d * n1[0], poli[i][1] + d * n1[1]), (poli[i][0] + d * n2[0], poli[i][1] + d * n2[1])]
        else:
            saida.append((poli[i][0] + d * mx, poli[i][1] + d * my))
    return saida

def mascara(poli):
    s = 8  # supersample so pra a borda diagonal sair limpa; depois corta em 1 bit
    big = Image.new('L', (N * s, N * s), 0)
    ImageDraw.Draw(big).polygon([((OFF + x) * s + s // 2, (OFF + y) * s + s // 2) for x, y in poli], fill=255)
    return big.resize((N, N), Image.BOX).point(lambda v: 255 if v >= 128 else 0).load()

def seta(paleta):
    verm, vluz, vsom, cre, cluz, csom = paleta
    m, mc, mh = mascara(SETA), mascara(deslocar(SETA, 1.5, 3.0)), mascara(deslocar(SETA, 2.4, 3.0))
    img = Image.new('RGBA', (N, N), (0, 0, 0, 0)); o = img.load()
    for y in range(N):
        for x in range(N):
            if mh[x, y]: o[x, y] = HALO
            if mc[x, y]: o[x, y] = CONTORNO
    for y in range(N):
        xs = [x for x in range(N) if m[x, y]]
        for x in xs:
            topo = y - OFF < CINTURA
            cor, luz, som = (verm, vluz, vsom) if topo else (cre, cluz, csom)
            if len(xs) >= 4 and x == xs[0] + 1: cor = luz        # brilho na borda esquerda
            elif len(xs) >= 4 and x == xs[-1]: cor = som         # sombra na borda direita
            o[x, y] = cor
        if xs and y - OFF == CINTURA:                            # cintura da Poke Bola
            for x in xs: o[x, y] = CONTORNO
    return img

def uri(img):
    b = io.BytesIO(); img.save(b, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()

def com_halo(img):
    ao_redor(img, HALO); return img

normal = (seta((VERM, VERM_LUZ, VERM_SOMBRA, CREME, CREME_LUZ, CREME_SOMBRA)))
clicavel = normal  # sem bolinha ao lado: o estado clicavel usa a mesma seta
bloqueado = (seta((CINZA, CINZA_LUZ, CINZA_SOMBRA, CINZA, CINZA_LUZ, CINZA_SOMBRA)))
css = f"""/* GERADO por scripts/arte/gerar-cursores.py: nao editar a mao.
   Seta pixel art de Poke Bola, 32x32 desenhada pixel a pixel. Ponta no pixel 5,5 (hotspot 5 5).
   `cursor` aceita so 1 imagem por estado; o fallback cobre navegador sem suporte. */
:root {{
  --cursor-normal: url("{uri(normal)}") 5 5, default;
  --cursor-clicavel: url("{uri(clicavel)}") 5 5, pointer;
  --cursor-bloqueado: url("{uri(bloqueado)}") 5 5, not-allowed;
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
