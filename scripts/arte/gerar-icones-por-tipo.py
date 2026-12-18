"""Icones de TM por tipo (assets/item-icons/tipo/).

TM: o mesmo disco de tm.svg, pintado na cor do tipo (data/typeColors.ts).
As pedras (stone_*.png) sao os itens de evolucao da franquia e vem de
buscar-icones-das-pedras.py.
Rode: python scripts/arte/gerar-icones-por-tipo.py
"""
import os, re

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
cores = dict(re.findall(r"(\w+): '(#[0-9a-f]{6})'", open(os.path.join(RAIZ, 'src/data/typeColors.ts'), encoding='utf-8').read()))
saida = os.path.join(RAIZ, 'assets/item-icons/tipo')
os.makedirs(saida, exist_ok=True)

def rgb(h): return tuple(int(h[i:i+2], 16) for i in (1, 3, 5))
def hexa(c): return '#%02x%02x%02x' % tuple(max(0, min(255, round(v))) for v in c)
def mistura(c, alvo, t): return tuple(a + (b - a) * t for a, b in zip(c, alvo))

for tipo, cor in cores.items():
    c = rgb(cor)
    claro, escuro = hexa(mistura(c, (255, 255, 255), .6)), hexa(mistura(c, (0, 0, 0), .65))
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="{cor}" stroke="{claro}" stroke-width="3"/>'
           f'<path d="M10 10L38 38M38 10L10 38" stroke="{claro}" stroke-width="5" opacity=".5"/>'
           f'<circle cx="24" cy="24" r="7" fill="{escuro}" stroke="#ffffff" stroke-width="3"/></svg>')
    open(os.path.join(saida, f'tm_{tipo.lower()}.svg'), 'w', encoding='utf-8').write(svg)
print(len(cores), 'tipos')
