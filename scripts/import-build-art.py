"""
Gera as imagens de gemas e itens usadas na aba Builds ("Minha build") e o índice public/data/build-art.json.

Fonte: RePoE (PoE2), https://github.com/repoe-fork/poe2 — dados e arte extraídos do cliente do jogo (a arte é da Grinding
Gear Games; o uso de imagens da GGG no app foi decidido pelo autor em 29/11/2026). Este script não baixa nada: recebe uma cópia
local desse repositório (com data/base_items.json, data/uniques.json e as imagens .webp em data/Art/2DItems).

As imagens são reduzidas (gemas 64x64; itens a 50%) e regravadas em WebP para o app continuar leve.

Uso (precisa do Pillow: pip install pillow):
    python scripts/import-build-art.py <pasta do repoe-fork/poe2>
"""
import json
import os
import sys

from PIL import Image

if len(sys.argv) < 2 or not os.path.isfile(os.path.join(sys.argv[1], 'data', 'base_items.json')):
    sys.exit('Uso: python scripts/import-build-art.py <pasta do repoe-fork/poe2>')

SRC = sys.argv[1]
OUT_DIR = os.path.join('public', 'art', 'items')
INDEX = os.path.join('public', 'data', 'build-art.json')

# Classes de item que aparecem numa build (equipamento, frascos, amuletos, joias).
EQUIP = {
    'Body Armour', 'Helmet', 'Gloves', 'Boots', 'Shield', 'Buckler', 'Focus', 'One Hand Mace', 'Two Hand Mace', 'Warstaff',
    'Spear', 'Bow', 'Crossbow', 'Talisman', 'Ring', 'Amulet', 'One Hand Sword', 'Two Hand Sword', 'Dagger', 'One Hand Axe',
    'Two Hand Axe', 'Flail', 'Belt', 'Staff', 'Wand', 'Sceptre', 'Claw', 'Quiver', 'Jewel', 'UtilityFlask', 'Trap', 'TrapTool',
}
GEMS = {'Active Skill Gem', 'Support Skill Gem'}

with open(os.path.join(SRC, 'data', 'base_items.json'), encoding='utf-8') as f:
    bases = json.load(f)
with open(os.path.join(SRC, 'data', 'uniques.json'), encoding='utf-8') as f:
    uniques = json.load(f)

done = {}
total = 0


def convert(dds, gem):
    """Converte uma imagem (caminho .dds do jogo) e devolve o caminho relativo dentro de public/art/items, ou None."""
    global total
    if not dds:
        return None
    if dds in done:
        return done[dds]
    src = os.path.join(SRC, 'data', dds[:-4] + '.webp')
    if not os.path.isfile(src) or os.path.getsize(src) == 0:
        done[dds] = None
        return None
    rel = dds[len('Art/2DItems/'):-4] + '.webp' if dds.startswith('Art/2DItems/') else os.path.basename(dds)[:-4] + '.webp'
    dst = os.path.join(OUT_DIR, rel)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    im = Image.open(src).convert('RGBA')
    if gem:
        im = im.resize((64, 64), Image.LANCZOS)
    else:
        im = im.resize((max(1, round(im.width * 0.5)), max(1, round(im.height * 0.5))), Image.LANCZOS)
    im.save(dst, 'WEBP', quality=82, method=6)
    total += os.path.getsize(dst)
    done[dds] = rel.replace(os.sep, '/')
    return done[dds]


index = {'_source': 'RePoE (PoE2) https://github.com/repoe-fork/poe2 — arte da Grinding Gear Games', 'gems': {}, 'bases': {}, 'uniques': {}}
for gid, b in bases.items():
    if b.get('release_state') == 'unreleased':
        continue
    dds = (b.get('visual_identity') or {}).get('dds_file')
    cls = b.get('item_class', '')
    if cls in GEMS:
        p = convert(dds, True)
        if p:
            index['gems'][gid] = p
    elif cls in EQUIP or 'Flask' in cls or 'Charm' in cls:
        p = convert(dds, False)
        if p and b.get('name'):
            # [imagem, largura e altura no inventário (células)]
            index['bases'][b['name']] = [p, b.get('inventory_width', 1), b.get('inventory_height', 1)]
for u in uniques.values():
    p = convert((u.get('visual_identity') or {}).get('dds_file'), False)
    if p:
        index['uniques'][u['name']] = [p, u.get('inventory_width', 1), u.get('inventory_height', 1)]

with open(INDEX, 'w', encoding='utf-8') as f:
    json.dump(index, f, ensure_ascii=False, separators=(',', ':'))
print(f"build-art.json: {len(index['gems'])} gemas, {len(index['bases'])} bases, {len(index['uniques'])} únicos; "
      f"{len([v for v in done.values() if v])} imagens, {total / 1e6:.1f} MB")
