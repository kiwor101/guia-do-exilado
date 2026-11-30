import { Injectable, computed, effect, signal } from '@angular/core';
import type { BuildWidgetTab } from '../models';
import { cleanPobCode, decodePobCode, parsePobXml } from './pob';
import { parseBuildFile, type PlannerBuild } from './build-file';
import { fromPlanner, fromPob, type BuildData, type MyBuild } from './my-build';
import { isZip, readZip } from './zip';

const KEY = 'gde.mybuild.v1';
/** Escolhas de tela (etapa, overlay ligado, aba do overlay), separadas da build. */
const UI_KEY = 'gde.mybuild.ui.v1';
const MAX_FILES = 20;
const MAX_FILE_BYTES = 2_000_000;

export type MyBuildError =
  | 'empty'
  | 'link'
  | 'invalid'
  | 'too-big'
  | 'decode'
  | 'not-pob'
  | 'no-files'
  | 'zip'
  | 'json'
  | 'not-build'
  | 'too-many';

type Saved = { kind: 'pob'; code: string } | { kind: 'planner'; files: string[] };

/**
 * Build do jogador: código do Path of Building ou arquivos .build do Build Planner (soltos ou num .zip do Mobalytics).
 * Tudo é lido localmente; a build fica só neste computador (localStorage) e nada vai para a rede.
 */
@Injectable({ providedIn: 'root' })
export class MyBuildService {
  readonly build = signal<MyBuild | null>(null);
  readonly loading = signal(false);
  /** Etapa escolhida (a mesma no app e no overlay). */
  readonly stageIdx = signal(0);
  /** Overlay da build ligado no jogo. */
  readonly overlay = signal(false);
  readonly overlayTab = signal<BuildWidgetTab>('gems');
  readonly stage = computed(() => {
    const b = this.build();
    return b ? (b.stages[Math.min(Math.max(0, this.stageIdx()), b.stages.length - 1)] ?? null) : null;
  });
  private data: Promise<BuildData | null> | null = null;
  /** Nomes e atributos dos talentos (para o tooltip da árvore), quando já carregados. */
  readonly names = signal<BuildData | null>(null);

  constructor() {
    try {
      const ui = JSON.parse(localStorage.getItem(UI_KEY) ?? 'null');
      if (ui && typeof ui === 'object') {
        if (Number.isInteger(ui.stage)) this.stageIdx.set(ui.stage);
        this.overlay.set(ui.overlay === true);
        if (ui.tab === 'gems' || ui.tab === 'items' || ui.tab === 'tree') this.overlayTab.set(ui.tab);
      }
    } catch {
      /* sem escolhas salvas */
    }
    effect(() => {
      const ui = { stage: this.stageIdx(), overlay: this.overlay(), tab: this.overlayTab() };
      try {
        localStorage.setItem(UI_KEY, JSON.stringify(ui));
      } catch {
        /* sem espaço: vale só nesta sessão */
      }
    });
    let saved: Saved | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    } catch {
      /* armazenamento indisponível ou corrompido: começa vazio */
    }
    if (saved?.kind === 'pob' && typeof saved.code === 'string') void this.importPob(saved.code, false);
    else if (saved?.kind === 'planner' && Array.isArray(saved.files)) void this.loadPlanner(saved.files.filter((f) => typeof f === 'string'), false);
  }

  /** Nomes de talentos e gemas (carregados só quando precisa). */
  private buildData(): Promise<BuildData | null> {
    this.data ??= fetch('data/build-planner.json')
      .then((r) => (r.ok ? (r.json() as Promise<BuildData>) : null))
      .catch(() => null)
      .then((d) => {
        this.names.set(d);
        return d;
      });
    return this.data;
  }

  /** Código do Path of Building colado. Devolve o motivo do erro ou null. */
  async importPob(text: string, save = true): Promise<MyBuildError | null> {
    const { code, error } = cleanPobCode(text);
    if (error) return error;
    this.loading.set(true);
    try {
      let xml: string;
      try {
        xml = await decodePobCode(code);
      } catch (e) {
        return (e as Error)?.message === 'too-big' ? 'too-big' : 'decode';
      }
      let pob;
      try {
        pob = parsePobXml(xml);
      } catch {
        return 'not-pob';
      }
      this.build.set(fromPob(pob, await this.buildData()));
      if (save) {
        this.stageIdx.set(0);
        this.save({ kind: 'pob', code });
      }
      return null;
    } finally {
      this.loading.set(false);
    }
  }

  /** Arquivos escolhidos ou arrastados: .build, .json ou .zip com .build dentro. */
  async importFiles(files: File[]): Promise<MyBuildError | null> {
    if (!files.length) return 'no-files';
    this.loading.set(true);
    try {
      const texts: string[] = [];
      const dec = new TextDecoder('utf-8');
      for (const f of files.slice(0, MAX_FILES)) {
        if (f.size > 20_000_000) return 'too-big';
        const bytes = new Uint8Array(await f.arrayBuffer());
        if (isZip(bytes)) {
          let entries;
          try {
            entries = await readZip(bytes, { maxFiles: MAX_FILES, maxFileBytes: MAX_FILE_BYTES, accept: (n) => /\.(build|json)$/i.test(n) });
          } catch (e) {
            return (e as Error)?.message === 'too-big' ? 'too-big' : 'zip';
          }
          for (const e of entries) texts.push(dec.decode(e.data));
        } else if (/\.(build|json)$/i.test(f.name)) {
          if (f.size > MAX_FILE_BYTES) return 'too-big';
          texts.push(dec.decode(bytes));
        }
      }
      if (!texts.length) return 'no-files';
      if (texts.length > MAX_FILES) return 'too-many';
      return await this.loadPlanner(texts, true);
    } finally {
      this.loading.set(false);
    }
  }

  private async loadPlanner(texts: string[], save: boolean): Promise<MyBuildError | null> {
    const builds: PlannerBuild[] = [];
    for (const t of texts) {
      try {
        builds.push(parseBuildFile(t));
      } catch (e) {
        return (e as Error)?.message === 'json' ? 'json' : 'not-build';
      }
    }
    if (!builds.length) return 'no-files';
    this.build.set(fromPlanner(builds, await this.buildData()));
    if (save) {
      this.stageIdx.set(0);
      this.save({ kind: 'planner', files: texts });
    }
    return null;
  }

  private save(s: Saved): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* sem espaço: a build vale só nesta sessão */
    }
  }

  /** Garante os nomes dos talentos carregados (a árvore desenhada usa no tooltip). */
  ensureNames(): void {
    void this.buildData();
  }

  /** Etapa anterior/seguinte (botões do overlay). */
  stepStage(dir: 1 | -1): void {
    const n = this.build()?.stages.length ?? 0;
    if (n) this.stageIdx.set(Math.min(n - 1, Math.max(0, this.stageIdx() + dir)));
  }

  clear(): void {
    this.build.set(null);
    this.overlay.set(false);
    this.stageIdx.set(0);
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nada a fazer */
    }
  }
}
