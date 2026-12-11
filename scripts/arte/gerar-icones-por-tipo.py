"""Icones de TM e de pedra elemental por tipo (assets/item-icons/tipo/).

TM: o mesmo disco de tm.svg, pintado na cor do tipo (data/typeColors.ts).
Pedra: type_stone.png recolorida pela cor do tipo, preservando o brilho.
Rode: python scripts/arte/gerar-icones-por-tipo.py
"""
import colorsys, os, re
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
cores = dict(re.findall(r"(\w+): '(#[0-9a-f]{6})'", open(os.path.join(RAIZ, 'src/data/typeColors.ts'), encoding='utf-8').read()))
saida = os.path.join(RAIZ, 'assets/item-icons/tipo')
os.makedirs(saida, exist_ok=True)

def rgb(h): return tuple(int(h[i:i+2], 16) for i in (1, 3, 5))
def hexa(c): return '#%02x%02x%02x' % tuple(max(0, min(255, round(v))) for v in c)
def mistura(c, alvo, t): return tuple(a + (b - a) * t for a, b in zip(c, alvo))

pedra = Image.open(os.path.join(RAIZ, 'assets/item-icons/type_stone.png')).convert('RGBA')
for tipo, cor in cores.items():
    c = rgb(cor)
    claro, escuro = hexa(mistura(c, (255, 255, 255), .6)), hexa(mistura(c, (0, 0, 0), .65))
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="{cor}" stroke="{claro}" stroke-width="3"/>'
           f'<path d="M10 10L38 38M38 10L10 38" stroke="{claro}" stroke-width="5" opacity=".5"/>'
           f'<circle cx="24" cy="24" r="7" fill="{escuro}" stroke="#ffffff" stroke-width="3"/></svg>')
    open(os.path.join(saida, f'tm_{tipo.lower()}.svg'), 'w', encoding='utf-8').write(svg)

    h, l0, s = colorsys.rgb_to_hls(*(v / 255 for v in c))
    px = pedra.load(); out = Image.new('RGBA', pedra.size); po = out.load()
    for y in range(pedra.size[1]):
        for x in range(pedra.size[0]):
            r, g, b, a = px[x, y]
            if a == 0: continue
            lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255
            rr, gg, bb = colorsys.hls_to_rgb(h, min(1, lum * (0.55 + l0)), max(s, .35))
            po[x, y] = (round(rr * 255), round(gg * 255), round(bb * 255), a)
    out.save(os.path.join(saida, f'stone_{tipo.lower()}.png'))
print(len(cores), 'tipos')
