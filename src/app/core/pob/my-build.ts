/**
 * "Minha build": um modelo único para mostrar uma build vinda do Path of Building (código) ou do Build Planner do jogo (.build).
 * Funções puras: recebem os dados de nomes (public/data/build-planner.json) e devolvem o que a tela e o overlay mostram.
 */
import { slotOrder, type PobBuild, type PobMod } from './pob';
import { stripMarkup, type LevelRange, type PlannerBuild } from './build-file';

/** public/data/build-planner.json (gerado por scripts/import-build-planner-data.mjs). */
export interface BuildData {
  treeVersion: string;
  classes: Record<string, string[]>;
  gems: Record<string, string>;
  /** stringId → [número do PoB, nome, tipo, atributos?]. Tipos: k n a s j t p (ver o script). */
  passives: Record<string, [number, string, string, string?]>;
}

export interface MbGem {
  /** Id do jogo (para o ícone); vazio quando não se sabe. */
  id: string;
  name: string;
  support: boolean;
  enabled: boolean;
  level?: number;
  quality?: number;
  range?: LevelRange | undefined;
  note: string;
}

export interface MbSkill {
  title: string;
  slot: string;
  main: boolean;
  enabled: boolean;
  range?: LevelRange | undefined;
  gems: MbGem[];
}

export interface MbItem {
  slot: string;
  rarity: string;
  name: string;
  base: string;
  mods: PobMod[];
  corrupted: boolean;
  range?: LevelRange | undefined;
  note: string;
}

/** Tipo do talento para a tela: keystone, notável, ascendência, joia, atributo ou pequeno. */
export type MbPassiveType = 'keystone' | 'notable' | 'ascendancy' | 'jewel' | 'attribute' | 'small';

export interface MbPassive {
  id: string;
  name: string;
  type: MbPassiveType;
  stats: string;
  range?: LevelRange | undefined;
  note: string;
  /** Entrou nesta etapa (não estava na anterior). */
  isNew: boolean;
}

export interface MbStage {
  name: string;
  skills: MbSkill[];
  items: MbItem[];
  passives: MbPassive[];
  /** Talentos que saíram em relação à etapa anterior (respec). */
  removed: MbPassive[];
}

export interface MyBuild {
  source: 'pob' | 'planner';
  title: string;
  author: string;
  link: string;
  className: string;
  ascendancy: string;
  level: number;
  notes: string;
  stages: MbStage[];
}

const TYPE: Record<string, MbPassiveType> = { k: 'keystone', n: 'notable', a: 'ascendancy', s: 'ascendancy', j: 'jewel', t: 'attribute', p: 'small' };

function passive(data: BuildData | null, id: string, range?: LevelRange, note = ''): MbPassive {
  const p = data?.passives[id];
  return { id, name: p?.[1] ?? id, type: p ? (TYPE[p[2]] ?? 'small') : 'small', stats: p?.[3] ?? '', range, note: stripMarkup(note), isNew: false };
}

/** Nome de uma gema pelo id do jogo. Sem dados, deriva do id ("SkillGemExplosiveGrenade" → "Explosive Grenade"). */
export function gemName(data: BuildData | null, id: string): string {
  const known = data?.gems[id] ?? data?.gems[id.replace('/Gem/', '/Gems/')] ?? data?.gems[id.replace('/Gems/', '/Gem/')];
  if (known) return known;
  const last = id.split('/').pop() ?? id;
  return last
    .replace(/^(SkillGem|SupportGem|SpiritGem|Gem)/, '')
    .replace(/([a-z])([A-Z0-9])/g, '$1 $2')
    .trim();
}

/** Marca o que é novo em cada etapa e o que saiu. */
function diffStages(stages: MbStage[]): void {
  let prev: Map<string, MbPassive> | null = null;
  for (const st of stages) {
    const cur = new Map(st.passives.map((p) => [p.id, p]));
    if (prev) {
      for (const p of st.passives) p.isNew = !prev.has(p.id);
      st.removed = [...prev.values()].filter((p) => !cur.has(p.id)).map((p) => ({ ...p, isNew: false }));
    }
    prev = cur;
  }
}

// ---------------------------------------------------------------- Path of Building

export function fromPob(b: PobBuild, data: BuildData | null): MyBuild {
  const byNumber = new Map<number, string>();
  if (data) for (const [id, p] of Object.entries(data.passives)) byNumber.set(p[0], id);
  const passives = b.treeNodes.map((n) => {
    const id = byNumber.get(n);
    return id ? passive(data, id) : { id: String(n), name: String(n), type: 'small' as const, stats: '', note: '', isNew: false };
  });
  return {
    source: 'pob',
    title: b.skills.find((s) => s.main)?.gems.find((g) => !g.support)?.name ?? '',
    author: '',
    link: '',
    className: b.className,
    ascendancy: b.ascendancy,
    level: b.level,
    notes: b.notes,
    stages: [
      {
        name: '',
        skills: b.skills.map((s) => ({
          title: s.label || s.gems.find((g) => !g.support)?.name || s.gems[0]?.name || '—',
          slot: s.slot,
          main: s.main,
          enabled: s.enabled,
          gems: s.gems.map((g) => ({ id: g.id, name: g.name, support: g.support, enabled: g.enabled, level: g.level, quality: g.quality, note: '' })),
        })),
        items: b.items.map((i) => ({ slot: i.slot, rarity: i.rarity, name: i.name, base: i.base, mods: i.mods, corrupted: i.corrupted, note: '' })),
        passives,
        removed: [],
      },
    ],
  };
}

// ---------------------------------------------------------------- Build Planner (.build)

/** Slot do inventário do jogo → nome do slot como o PoB mostra. */
function slotName(inventory: string, x: number): string {
  const m = /^([A-Za-z]+?)(\d*)$/.exec(inventory);
  const kind = m?.[1] ?? inventory;
  const n = Number(m?.[2] || 1);
  switch (kind) {
    case 'Weapon':
      return `Weapon ${n}`;
    case 'Offhand':
      return `Weapon ${n + 1}`;
    case 'Helm':
      return 'Helmet';
    case 'BodyArmour':
      return 'Body Armour';
    case 'Ring':
      return `Ring ${n}`;
    case 'Flask':
      return `Flask ${x + 1}`;
    case 'Charm':
      return `Charm ${x + 1}`;
    case 'Gloves':
    case 'Boots':
    case 'Amulet':
    case 'Belt':
      return kind;
    default:
      return inventory;
  }
}

/** Texto livre do slot ("Base\n1. mod\n2. mod") → base e modificadores. */
function slotItem(s: PlannerBuild['slots'][number]): MbItem {
  const lines = stripMarkup(s.text)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const mods: PobMod[] = [];
  const extra: string[] = [];
  let base = '';
  for (const l of lines) {
    const m = /^\d+[.)]\s*(.+)$/.exec(l);
    if (m) mods.push({ text: m[1], kind: 'explicit' });
    else if (!base && !s.unique && !mods.length) base = l;
    else extra.push(l);
  }
  return {
    slot: slotName(s.inventory, s.x),
    rarity: s.unique ? 'UNIQUE' : mods.length ? 'RARE' : 'NORMAL',
    name: s.unique,
    base,
    mods,
    corrupted: false,
    range: s.level,
    note: extra.join('\n'),
  };
}

function plannerStage(b: PlannerBuild, data: BuildData | null): MbStage {
  const seen = new Set<string>();
  const passives: MbPassive[] = [];
  for (const p of b.passives) {
    if (seen.has(p.id)) continue; // arquivos de sites às vezes repetem o mesmo talento
    seen.add(p.id);
    passives.push(passive(data, p.id, p.level, p.text));
  }
  return {
    name: b.name,
    skills: b.skills.map((s) => ({
      title: gemName(data, s.id),
      slot: '',
      main: false,
      enabled: true,
      range: s.level,
      gems: [
        { id: s.id, name: gemName(data, s.id), support: false, enabled: true, range: s.level, note: stripMarkup(s.text) },
        ...s.supports.map((g) => ({ id: g.id, name: gemName(data, g.id), support: true, enabled: true, range: g.level, note: stripMarkup(g.text) })),
      ],
    })),
    items: b.slots.map(slotItem).sort((a, c) => slotOrder(a.slot) - slotOrder(c.slot)),
    passives,
    removed: [],
  };
}

/** "Mercenary3" → classe Mercenary, 3ª ascendência. Aceita também o nome da ascendência por extenso. */
function ascendancy(data: BuildData | null, v: string): { className: string; ascendancy: string } {
  const m = /^([A-Za-z]+?)(\d+)$/.exec(v);
  if (m && data?.classes[m[1]]) return { className: m[1], ascendancy: data.classes[m[1]][Number(m[2]) - 1] ?? '' };
  if (data) for (const [c, list] of Object.entries(data.classes)) if (list.includes(v)) return { className: c, ascendancy: v };
  return { className: m?.[1] ?? v, ascendancy: '' };
}

/** Nome comum das etapas ("ACT 1 - [0.5.5] Grenades Gemling" → "[0.5.5] Grenades Gemling") e o nome curto de cada etapa. */
function splitNames(names: string[]): { title: string; stages: string[] } {
  const parts = names.map((n) => {
    const i = n.indexOf(' - ');
    return i > 0 ? [n.slice(0, i).trim(), n.slice(i + 3).trim()] : [n.trim(), ''];
  });
  const rest = parts.map((p) => p[1]).filter(Boolean);
  // O resto pode vir cortado de jeitos diferentes; o mais longo é o título.
  const title = rest.sort((a, b) => b.length - a.length)[0] ?? '';
  return title ? { title, stages: parts.map((p) => p[0]) } : { title: names[0] ?? '', stages: names };
}

/** Posição da etapa pelo nome que os sites usam, ou null se não reconhecer. */
export function stageRank(name: string): number | null {
  const n = name.toLowerCase().split(' - ')[0];
  const act = /\b(?:act|ato)\s*(\d)/.exec(n);
  if (act) return Number(act[1]) * 10;
  if (/interl[uú]d/.test(n)) return 70;
  if (/campaign|campanha|leveling/.test(n)) return 5;
  if (/end\s*game|mapping|maps|atlas/.test(n)) {
    if (/early|in[ií]cio|starter/.test(n)) return 100;
    if (/mid|meio/.test(n)) return 110;
    if (/late|final/.test(n)) return 120;
    if (/uber|pinnacle|bis|max/.test(n)) return 130;
    return 105;
  }
  return null;
}

/**
 * Um ou mais .build da mesma build (os sites exportam uma etapa por arquivo: Ato 1, Ato 2… Endgame).
 * As etapas ficam em ordem de progressão: menos talentos primeiro.
 */
export function fromPlanner(files: PlannerBuild[], data: BuildData | null): MyBuild {
  const stages = files.map((f) => plannerStage(f, data)).map((st, i) => ({ st, f: files[i], rank: stageRank(files[i].name) }));
  // Pelo nome quando todas as etapas são reconhecidas (Ato 1, Interlúdios, Early/Mid/Uber Endgame); senão, menos talentos primeiro.
  const byName = stages.every((s) => s.rank !== null);
  stages.sort((a, b) => (byName ? (a.rank ?? 0) - (b.rank ?? 0) : 0) || a.st.passives.length - b.st.passives.length);
  const names = splitNames(stages.map((s) => s.f.name));
  stages.forEach((s, i) => (s.st.name = stages.length > 1 ? names.stages[i] : ''));
  const first = stages[0]?.f;
  const asc = ascendancy(data, first?.ascendancy ?? '');
  const out = stages.map((s) => s.st);
  diffStages(out);
  return {
    source: 'planner',
    title: (stages.length > 1 ? names.title : first?.name) ?? '',
    author: first?.author ?? '',
    link: first?.link ?? '',
    className: asc.className,
    ascendancy: asc.ascendancy,
    level: 0,
    notes: stripMarkup(first?.description ?? ''),
    stages: out,
  };
}
