import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { bridge } from '../../core/bridge';
import { DataService } from '../../core/data.service';
import { TPipe } from '../../core/i18n/i18n';
import type { LevelRange } from '../../core/pob/build-file';
import { BuildArtService, type ItemArt } from '../../core/pob/build-art.service';
import type { MbItem, MbPassive, MbPassiveType } from '../../core/pob/my-build';
import { MyBuildService, type MyBuildError } from '../../core/pob/my-build.service';
import { IconComponent } from '../../shared/icon.component';
import { PassiveTreeComponent, type TreeTip } from './passive-tree.component';

/** Ordem dos grupos de talentos na lista. */
const PASSIVE_GROUPS: MbPassiveType[] = ['ascendancy', 'keystone', 'notable', 'jewel'];

/**
 * Posição de cada slot no "boneco" do inventário (como no jogo): coluna, linha, largura e altura em células.
 * Grade de 8 colunas; frascos e amuletos ficam na linha de baixo.
 */
const DOLL: Record<string, [number, number, number, number]> = {
  'Weapon 1': [1, 1, 2, 4],
  Helmet: [4, 1, 2, 2],
  Amulet: [6, 2, 1, 1],
  'Weapon 2': [7, 1, 2, 4],
  'Ring 1': [3, 4, 1, 1],
  'Body Armour': [4, 3, 2, 3],
  'Ring 2': [6, 4, 1, 1],
  Gloves: [1, 5, 2, 2],
  Belt: [4, 6, 2, 1],
  Boots: [7, 5, 2, 2],
  'Flask 1': [1, 7, 1, 2],
  'Flask 2': [2, 7, 1, 2],
  'Charm 1': [4, 7, 1, 1],
  'Charm 2': [5, 7, 1, 1],
  'Charm 3': [6, 7, 1, 1],
};
/** Ícone do app para slots sem imagem. */
const SLOT_ICON: Record<string, string> = {
  'Weapon 1': 'swords',
  'Weapon 2': 'shield',
  Helmet: 'hood',
  'Body Armour': 'shirt',
  Gloves: 'dumbbell',
  Boots: 'steps',
  Belt: 'layers',
  Amulet: 'diamond',
  'Ring 1': 'target',
  'Ring 2': 'target',
};

/**
 * "Minha build" (aba Builds): o jogador cola o código do Path of Building ou abre arquivos .build do Build Planner do jogo
 * (soltos ou o .zip do Mobalytics) e vê cada etapa: gemas com ícones, equipamento no boneco do inventário e a árvore desenhada.
 */
@Component({
  selector: 'app-my-build-view',
  imports: [TPipe, IconComponent, PassiveTreeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './my-build-view.component.html',
  styleUrl: './my-build-view.component.scss',
})
export class MyBuildViewComponent {
  protected readonly svc = inject(MyBuildService);
  protected readonly art = inject(BuildArtService);
  private readonly data = inject(DataService);
  protected readonly text = signal('');
  protected readonly error = signal<MyBuildError | null>(null);
  protected readonly replacing = signal(false);
  protected readonly dragging = signal(false);
  protected readonly showSmall = signal(false);
  /** Slot escolhido no boneco (detalhes ao lado). */
  protected readonly slotSel = signal('');
  protected readonly slotHover = signal('');
  protected readonly treeTip = signal<TreeTip | null>(null);
  protected readonly ascTip = signal<TreeTip | null>(null);

  protected readonly build = this.svc.build;
  protected readonly stage = this.svc.stage;

  constructor() {
    this.art.load();
    this.svc.ensureNames();
  }

  /** Itens no boneco (slots conhecidos) e o resto (troca de arma, joias...). */
  protected readonly dollItems = computed(() => (this.stage()?.items ?? []).filter((i) => DOLL[i.slot]));
  protected readonly otherItems = computed(() => (this.stage()?.items ?? []).filter((i) => !DOLL[i.slot]));
  protected readonly emptySlots = computed(() => {
    const used = new Set(this.dollItems().map((i) => i.slot));
    return ['Weapon 1', 'Helmet', 'Amulet', 'Weapon 2', 'Ring 1', 'Body Armour', 'Ring 2', 'Gloves', 'Belt', 'Boots'].filter((s) => !used.has(s));
  });
  protected readonly selected = computed<MbItem | null>(() => {
    const items = this.stage()?.items ?? [];
    const want = this.slotHover() || this.slotSel();
    return items.find((i) => i.slot === want) ?? this.dollItems()[0] ?? items[0] ?? null;
  });

  protected readonly skills = computed(() =>
    [...(this.stage()?.skills ?? [])].sort((a, b) => Number(b.main) - Number(a.main) || Number(b.enabled) - Number(a.enabled)),
  );
  protected readonly passiveGroups = computed(() => {
    const list = this.stage()?.passives ?? [];
    return PASSIVE_GROUPS.map((type) => ({ type, items: list.filter((p) => p.type === type) })).filter((g) => g.items.length);
  });
  protected readonly smallPassives = computed(() => (this.stage()?.passives ?? []).filter((p) => p.type === 'small' || p.type === 'attribute'));
  protected readonly newCount = computed(() => (this.stage()?.passives ?? []).filter((p) => p.isNew).length);
  protected readonly multiStage = computed(() => (this.build()?.stages.length ?? 0) > 1);

  // Conjuntos para a árvore desenhada.
  protected readonly allocSet = computed<ReadonlySet<string>>(() => new Set((this.stage()?.passives ?? []).map((p) => p.id)));
  protected readonly freshSet = computed<ReadonlySet<string>>(() =>
    this.multiStage() ? new Set((this.stage()?.passives ?? []).filter((p) => p.isNew).map((p) => p.id)) : new Set(),
  );
  protected readonly removedSet = computed<ReadonlySet<string>>(() => new Set((this.stage()?.removed ?? []).map((p) => p.id)));

  protected async importCode(): Promise<void> {
    this.error.set(null);
    this.done(await this.svc.importPob(this.text()));
  }

  protected async pickFiles(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    await this.importFiles(files);
  }

  protected onDragOver(ev: DragEvent): void {
    ev.preventDefault();
    this.dragging.set(true);
  }

  protected async onDrop(ev: DragEvent): Promise<void> {
    ev.preventDefault();
    this.dragging.set(false);
    await this.importFiles(Array.from(ev.dataTransfer?.files ?? []));
  }

  private async importFiles(files: File[]): Promise<void> {
    this.error.set(null);
    this.done(await this.svc.importFiles(files));
  }

  private done(err: MyBuildError | null): void {
    if (err) {
      this.error.set(err);
      return;
    }
    this.text.set('');
    this.replacing.set(false);
    this.slotSel.set('');
  }

  protected remove(): void {
    this.svc.clear();
    this.replacing.set(false);
  }

  protected open(url: string): void {
    if (/^https:\/\//.test(url)) void bridge.files.openExternal(url);
  }

  protected rarityClass(r: string): string {
    return 'r-' + r.toLowerCase();
  }

  protected uniqueName(n: string): string {
    return this.data.gameName(n, 'uniques');
  }
  protected baseName(n: string): string {
    return this.data.gameName(n, 'bases');
  }

  protected itemArt(i: MbItem): ItemArt | null {
    return this.art.item(i.name, i.base);
  }

  /** Estilo da célula no boneco: posição e tamanho na grade. */
  protected cell(slot: string): Record<string, string> {
    const d = DOLL[slot];
    return d ? { 'grid-column': `${d[0]} / span ${d[2]}`, 'grid-row': `${d[1]} / span ${d[3]}` } : {};
  }

  protected slotIcon(slot: string): string {
    return SLOT_ICON[slot] ?? (/^Flask/.test(slot) ? 'drop' : /^Charm/.test(slot) ? 'gem' : 'bag');
  }

  protected hasRange(r?: LevelRange): boolean {
    return !!r && (r[0] > 1 || r[1] < 100);
  }

  protected passiveTip(p: MbPassive): string {
    return [p.stats, p.note].filter(Boolean).join('\n\n');
  }

  /** Nome e atributos do talento sob o mouse na árvore. */
  protected tipInfo(id: string): { name: string; stats: string[]; state: string } {
    const p = this.svc.names()?.passives[id];
    const st = this.stage();
    const inBuild = st?.passives.find((x) => x.id === id);
    const state = inBuild ? (inBuild.isNew && this.multiStage() ? 'new' : 'on') : st?.removed.some((x) => x.id === id) ? 'removed' : '';
    return { name: p?.[1] ?? id, stats: (p?.[3] ?? '').split('\n').filter(Boolean), state };
  }
}
