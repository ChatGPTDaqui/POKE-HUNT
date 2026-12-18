"""Icones das pedras de evolucao (assets/item-icons/tipo/stone_<tipo>.png).

Baixa da PokeAPI o item da franquia de cada tipo (nomes em src/data/stones.ts) e
encaixa num quadro de 160 px. Arte de 30 px amplia sem suavizar.
Rode: python scripts/arte/buscar-icones-das-pedras.py
"""
import io, os, urllib.request
from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FONTE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/%s.png'
ITENS = {
    'fire': 'fire-stone',
    'water': 'water-stone',
    'electric': 'thunder-stone',
    'grass': 'leaf-stone',
    'ice': 'ice-stone',
    'fairy': 'moon-stone',
    'psychic': 'sun-stone',
    'dark': 'dusk-stone',
    'flying': 'shiny-stone',
    'fighting': 'dawn-stone',
    'normal': 'oval-stone',
    'ghost': 'reaper-cloth',
    'rock': 'protector',
    'dragon': 'dragon-scale',
    'steel': 'metal-alloy',
    'bug': 'black-augurite',
    'ground': 'peat-block',
    'poison': 'galarica-cuff',
}
LADO, MIOLO = 160, 150

for tipo, item in ITENS.items():
    im = Image.open(io.BytesIO(urllib.request.urlopen(FONTE % item).read())).convert('RGBA')
    im = im.crop(im.getbbox())
    maior = max(im.size)
    fator = MIOLO // maior if maior <= 32 else MIOLO / maior
    im = im.resize((round(im.width * fator), round(im.height * fator)), Image.NEAREST if maior <= 32 else Image.LANCZOS)
    quadro = Image.new('RGBA', (LADO, LADO))
    quadro.paste(im, ((LADO - im.width) // 2, (LADO - im.height) // 2))
    quadro.save(os.path.join(RAIZ, 'assets/item-icons/tipo/stone_%s.png' % tipo), optimize=True)
print(len(ITENS), 'pedras')
