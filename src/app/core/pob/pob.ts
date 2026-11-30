/**
 * Leitura de códigos do Path of Building (PoE2): sem rede, sem dependências.
 *
 * O código de exportação é o XML da build compactado com zlib e em base64 "de URL" (- e _ no lugar de + e /), o mesmo formato que o
 * PoB usa em Import/Export (PathOfBuilding-PoE2, MIT: src/Classes/ImportTab.lua, src/Modules/Build.lua, src/Classes/Item.lua).
 * Aqui só lemos o que interessa para mostrar a build: classe, nível, habilidades e gemas, itens por slot e os talentos da árvore.
 */

export interface PobGem {
  /** Id do jogo (BaseItemTypes), ex.: Metadata/Items/Gems/SkillGemFireball; vazio em códigos antigos. */
  id: string;
  name: string;
  level: number;
  quality: number;
  enabled: boolean;
  support: boolean;
}

export interface PobSkill {
  label: string;
  slot: string;
  enabled: boolean;
  /** É o grupo da habilidade principal da build (atributo mainSocketGroup). */
  main: boolean;
  gems: PobGem[];
}

export type PobModKind = 'rune' | 'enchant' | 'implicit' | 'explicit' | 'crafted' | 'fractured' | 'desecrated';

export interface PobMod {
  text: string;
  kind: PobModKind;
}

export interface PobItem {
  slot: string;
  rarity: string;
  /** Nome do item (raros e únicos); vazio nos normais e mágicos. */
  name: string;
  base: string;
  itemLevel: number;
  quality: number;
  levelReq: number;
  mods: PobMod[];
  corrupted: boolean;
  /** Texto original do PoB (para futuras comparações). */
  raw: string;
}

export interface PobBuild {
  className: string;
  ascendancy: string;
  level: number;
  /** Ids dos talentos alocados na árvore ativa (inclui os da ascendência). */
  treeNodes: number[];
  treeVersion: string;
  skills: PobSkill[];
  items: PobItem[];
  notes: string;
}

/** Tamanho máximo aceito para o código colado e para o XML aberto (evita travar com texto gigante). */
const MAX_CODE = 2_000_000;
const MAX_XML = 20_000_000;

/** Extrai o código do texto colado (tolerante a espaços, quebras de linha e aspas). Links ainda não são aceitos. */
export function cleanPobCode(text: string): { code: string; error?: 'empty' | 'link' | 'invalid' | 'too-big' } {
  const t = (text ?? '').trim().replace(/^["'`]+|["'`]+$/g, '');
  if (!t) return { code: '', error: 'empty' };
  if (/^https?:\/\//i.test(t)) return { code: '', error: 'link' };
  const code = t.replace(/\s+/g, '');
  if (code.length > MAX_CODE) return { code: '', error: 'too-big' };
  if (!/^[A-Za-z0-9+/_=-]+$/.test(code) || code.length < 20) return { code: '', error: 'invalid' };
  return { code };
}

/** Base64 (de URL ou comum) → bytes. */
function base64ToBytes(code: string): Uint8Array {
  let b = code.replace(/-/g, '+').replace(/_/g, '/');
  b += '='.repeat((4 - (b.length % 4)) % 4);
  const bin = atob(b);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Abre o código (base64 + zlib) e devolve o XML. Usa o DecompressionStream do próprio navegador. */
export async function decodePobCode(code: string): Promise<string> {
  const bytes = base64ToBytes(code);
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_XML) {
      await reader.cancel();
      throw new Error('too-big');
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    all.set(c, pos);
    pos += c.length;
  }
  return new TextDecoder('utf-8').decode(all);
}

const num = (v: string | null | undefined, def = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};

/** Primeiro filho direto com a tag pedida. */
const child = (el: Element | null, tag: string): Element | null => (el ? (Array.from(el.children).find((c) => c.tagName === tag) ?? null) : null);
const children = (el: Element | null, tag: string): Element[] => (el ? Array.from(el.children).filter((c) => c.tagName === tag) : []);

/** Lê o XML do PoB. `parser` é injetável para testes fora do navegador. */
export function parsePobXml(xml: string, parser: { parseFromString(s: string, type: 'application/xml'): Document } = new DOMParser()): PobBuild {
  const doc = parser.parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('xml');
  const root = doc.documentElement;
  if (!root || !/^PathOfBuilding/.test(root.tagName)) throw new Error('not-pob');

  const build = child(root, 'Build');
  const mainGroup = num(build?.getAttribute('mainSocketGroup'), 1);

  // Habilidades: o conjunto ativo (Skills activeSkillSet) ou, em códigos antigos, os <Skill> direto em <Skills>.
  const skillsEl = child(root, 'Skills');
  const sets = children(skillsEl, 'SkillSet');
  const activeSet = sets.find((s) => s.getAttribute('id') === skillsEl?.getAttribute('activeSkillSet')) ?? sets[0] ?? skillsEl;
  const skills: PobSkill[] = children(activeSet, 'Skill')
    .filter((s) => s.getAttribute('removed') !== 'true')
    .map((s, i) => ({
      label: s.getAttribute('label') ?? '',
      slot: s.getAttribute('slot') ?? '',
      enabled: s.getAttribute('enabled') !== 'false',
      main: i + 1 === mainGroup,
      gems: children(s, 'Gem').map((g) => {
        const gemId = g.getAttribute('gemId') ?? '';
        const skillId = g.getAttribute('skillId') ?? '';
        return {
          id: gemId,
          name: g.getAttribute('nameSpec') || skillId,
          level: num(g.getAttribute('level'), 1),
          quality: num(g.getAttribute('quality')),
          enabled: g.getAttribute('enabled') !== 'false',
          support: /support/i.test(gemId) || /^Support/.test(skillId),
        };
      }),
    }))
    .filter((s) => s.gems.length > 0);

  // Itens: texto de cada <Item id> e o conjunto ativo diz em qual slot cada um está.
  const itemsEl = child(root, 'Items');
  const rawById = new Map<string, string>();
  for (const it of children(itemsEl, 'Item')) rawById.set(it.getAttribute('id') ?? '', it.textContent ?? '');
  const itemSets = children(itemsEl, 'ItemSet');
  const activeItems = itemSets.find((s) => s.getAttribute('id') === itemsEl?.getAttribute('activeItemSet')) ?? itemSets[0] ?? itemsEl;
  const items: PobItem[] = [];
  for (const slot of children(activeItems, 'Slot')) {
    const id = slot.getAttribute('itemId') ?? '0';
    const raw = rawById.get(id);
    if (!raw || id === '0') continue;
    const item = parsePobItem(raw, slot.getAttribute('name') ?? '');
    if (item) items.push(item);
  }
  items.sort((a, b) => slotOrder(a.slot) - slotOrder(b.slot));

  // Árvore ativa.
  const treeEl = child(root, 'Tree');
  const specs = children(treeEl, 'Spec');
  const spec = specs[num(treeEl?.getAttribute('activeSpec'), 1) - 1] ?? specs[0] ?? null;
  const treeNodes = (spec?.getAttribute('nodes') ?? '')
    .split(',')
    .map((n) => Number(n))
    .filter((n) => Number.isInteger(n) && n > 0);

  return {
    className: build?.getAttribute('className') ?? '',
    ascendancy: build?.getAttribute('ascendClassName') ?? '',
    level: num(build?.getAttribute('level'), 1),
    treeNodes,
    treeVersion: spec?.getAttribute('treeVersion') ?? '',
    skills,
    items,
    // Notas sem os códigos de cor do PoB (^7, ^xRRGGBB).
    notes: (child(root, 'Notes')?.textContent ?? '').replace(/\^x[0-9a-fA-F]{6}|\^\d/g, '').trim().slice(0, 20000),
  };
}

/** Ordem dos slots na tela (igual à do PoB). */
const SLOT_ORDER = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Ring 3', 'Belt'];
export function slotOrder(slot: string): number {
  const i = SLOT_ORDER.indexOf(slot);
  if (i >= 0) return i;
  if (/swap/i.test(slot)) return 50;
  if (/^Flask/.test(slot)) return 60 + num(slot.replace(/\D+/g, ''));
  if (/^Charm/.test(slot)) return 70 + num(slot.replace(/\D+/g, ''));
  return 90;
}

/** Linhas de cabeçalho do texto do PoB que não são modificadores. */
const META = /^(Unique ID|League|Unreleased|Crafted|Prefix|Suffix|Catalyst|CatalystQuality|Cluster Jewel .*|Talisman Tier|Item Level|Quality|Sockets|Rune|LevelReq|Radius|Limited to|Requires Class .*|Implicits|Version|Selected Version|Base Variant|Selected Base Variant|Variant|Selected Variant|Selected Variant Group|Has Alt Variant.*|Selected Alt Variant.*|Allow Duplicate Variants|Charm Slots|Spirit|Armour|Evasion|Energy Shield|Runic Ward|Item Class|Evasion Rating|Ward):/;

/** Troca "(10-20)" pelo valor escolhido no PoB ({range:0.5} = meio da faixa). */
function applyRange(text: string, range: number): string {
  return text.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (_m, a: string, b: string) => {
    const lo = Number(a);
    const hi = Number(b);
    const v = lo + (hi - lo) * range;
    const dec = Math.max((a.split('.')[1] ?? '').length, (b.split('.')[1] ?? '').length);
    return dec ? v.toFixed(dec) : String(Math.round(v));
  });
}

/** Lê o texto de um item no formato do PoB (Item.lua BuildRaw). */
export function parsePobItem(raw: string, slot: string): PobItem | null {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length || !/^Rarity:/i.test(lines[0])) return null;
  const rarity = lines[0].replace(/^Rarity:\s*/i, '').toUpperCase();
  let i = 1;
  let name = '';
  let base = '';
  // Raros e únicos têm duas linhas (nome e base); normais e mágicos, uma só.
  if ((rarity === 'RARE' || rarity === 'UNIQUE' || rarity === 'RELIC') && lines[2] && !META.test(lines[2])) {
    name = lines[1];
    base = lines[2];
    i = 3;
  } else {
    base = lines[1] ?? '';
    i = 2;
  }

  const head = (key: string): string => lines.find((l) => l.startsWith(key + ':'))?.slice(key.length + 1).trim() ?? '';
  const selVariant = head('Selected Variant');
  let implicits = -1;
  const mods: PobMod[] = [];
  let corrupted = false;
  let seenImplicits = false;

  for (; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('Implicits:')) {
      implicits = num(line.slice(10).trim());
      seenImplicits = true;
      continue;
    }
    if (!seenImplicits) continue; // tudo antes de "Implicits:" é cabeçalho
    if (/^(Corrupted|Twice Corrupted)$/.test(line)) {
      corrupted = true;
      continue;
    }
    if (/^(Mirrored|Sanctified|Split)$/.test(line)) continue;

    // Prefixos {tag} / {tag:valor} do PoB.
    let text = line;
    const tags: Record<string, string> = {};
    for (;;) {
      const m = /^\{([a-zA-Z]+)(?::([^}]*))?\}/.exec(text);
      if (!m) break;
      tags[m[1]] = m[2] ?? '';
      text = text.slice(m[0].length);
    }
    const isImplicitLine = implicits > 0;
    if (implicits > 0) implicits--;
    // Linhas de variante: só a variante escolhida vale.
    if ('variant' in tags && selVariant && !tags['variant'].split(',').includes(selVariant)) continue;
    if ('disabled' in tags) continue;
    // Sem {range}, o PoB usa o meio da faixa.
    text = applyRange(text, 'range' in tags ? num(tags['range'], 0.5) : 0.5);
    let kind: PobModKind = isImplicitLine ? 'implicit' : 'explicit';
    if ('rune' in tags) kind = 'rune';
    else if ('enchant' in tags) kind = 'enchant';
    else if ('fractured' in tags) kind = 'fractured';
    else if ('desecrated' in tags) kind = 'desecrated';
    else if ('crafted' in tags) kind = 'crafted';
    if (text) mods.push({ text, kind });
  }

  return {
    slot,
    rarity,
    name,
    base,
    itemLevel: num(head('Item Level')),
    quality: num(head('Quality')),
    levelReq: num(head('LevelReq')),
    mods,
    corrupted,
    raw,
  };
}
