/**
 * Arquivos .build do Build Planner do Path of Exile 2 (formato oficial da GGG, versão 1 "experimental"):
 * https://www.pathofexile.com/developer/docs/game — o jogo lê esses arquivos de Documentos\My Games\Path of Exile 2\BuildPlanner.
 * Sites como Mobalytics e poe.ninja exportam neste formato. A leitura aqui é tolerante: campos desconhecidos são ignorados.
 */

export type LevelRange = [number, number];

export interface PlannerPassive {
  id: string;
  level?: LevelRange | undefined;
  weaponSet?: number | undefined;
  text: string;
}

export interface PlannerGem {
  id: string;
  level?: LevelRange | undefined;
  text: string;
}

export interface PlannerSkill extends PlannerGem {
  supports: PlannerGem[];
}

export interface PlannerSlot {
  inventory: string;
  x: number;
  y: number;
  level?: LevelRange | undefined;
  unique: string;
  text: string;
}

export interface PlannerBuild {
  name: string;
  author: string;
  description: string;
  link: string;
  ascendancy: string;
  passives: PlannerPassive[];
  skills: PlannerSkill[];
  slots: PlannerSlot[];
}

const str = (v: unknown, max = 4000): string => (typeof v === 'string' ? v.slice(0, max) : '');
const uint = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : undefined);
const arr = (v: unknown, max = 2000): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);

/** level_interval: [mín, máx] ou um número só (a partir daquele nível). */
function range(v: unknown): LevelRange | undefined {
  if (Array.isArray(v)) {
    const a = uint(v[0]);
    const b = uint(v[1]);
    if (a === undefined) return undefined;
    return [a, b ?? 100];
  }
  const n = uint(v);
  return n === undefined ? undefined : [n, 100];
}

/** Cada entrada pode ser só o id (string) ou um objeto com id. */
function entry(v: unknown): { id: string; o: Record<string, unknown> } | null {
  if (typeof v === 'string') return v ? { id: v.slice(0, 200), o: {} } : null;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    const id = str(o['id'], 200);
    return id ? { id, o } : null;
  }
  return null;
}

/** Tira a marcação de texto do jogo: <b>{texto}, <red>{texto}, <rgb(1,2,3)>{texto} → texto. */
export function stripMarkup(s: string): string {
  let t = s;
  for (let i = 0; i < 10 && /<[^<>{}]+>\{/.test(t); i++) t = t.replace(/<[^<>{}]+>\{([^{}]*)\}/g, '$1');
  return t;
}

/** Lê o texto de um .build (JSON). Lança Error('json') ou Error('not-build'). */
export function parseBuildFile(text: string): PlannerBuild {
  let j: unknown;
  try {
    j = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    throw new Error('json');
  }
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('not-build');
  const o = j as Record<string, unknown>;
  const hasContent = Array.isArray(o['passives']) || Array.isArray(o['skills']) || Array.isArray(o['inventory_slots']);
  if (typeof o['name'] !== 'string' || !hasContent) throw new Error('not-build');

  const gem = (v: unknown): PlannerGem | null => {
    const e = entry(v);
    return e ? { id: e.id, level: range(e.o['level_interval']), text: str(e.o['additional_text']) } : null;
  };

  return {
    name: str(o['name'], 200).trim(),
    author: str(o['author'], 200),
    description: str(o['description'], 20000),
    link: /^https:\/\/[^\s]+$/.test(str(o['link'], 400)) ? str(o['link'], 400) : '',
    ascendancy: str(o['ascendancy'], 100),
    passives: arr(o['passives'])
      .map((v): PlannerPassive | null => {
        const e = entry(v);
        return e ? { id: e.id, level: range(e.o['level_interval']), weaponSet: uint(e.o['weapon_set']), text: str(e.o['additional_text']) } : null;
      })
      .filter((p): p is PlannerPassive => !!p),
    skills: arr(o['skills'], 100)
      .map((v): PlannerSkill | null => {
        const g = gem(v);
        if (!g) return null;
        const sup = v && typeof v === 'object' ? arr((v as Record<string, unknown>)['support_skills'], 20) : [];
        return { ...g, supports: sup.map(gem).filter((s): s is PlannerGem => !!s) };
      })
      .filter((s): s is PlannerSkill => !!s),
    slots: arr(o['inventory_slots'], 100)
      .map((v): PlannerSlot | null => {
        if (!v || typeof v !== 'object') return null;
        const s = v as Record<string, unknown>;
        const inventory = str(s['inventory_id'], 60);
        if (!inventory) return null;
        return { inventory, x: uint(s['slot_x']) ?? 0, y: uint(s['slot_y']) ?? 0, level: range(s['level_interval']), unique: str(s['unique_name'], 200), text: str(s['additional_text']) };
      })
      .filter((s): s is PlannerSlot => !!s),
  };
}
