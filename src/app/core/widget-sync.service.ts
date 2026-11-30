import { Injectable, computed, effect, inject } from '@angular/core';
import { bridge } from './bridge';
import { DataService } from './data.service';
import { I18n } from './i18n/i18n';
import { LevelService } from './level.service';
import type { BuildWidget, WidgetSnapshot } from './models';
import { BuildArtService } from './pob/build-art.service';
import { MyBuildService } from './pob/my-build.service';
import { ToolsService, clock } from './tools.service';

/** Grupos de talentos que o overlay da build mostra, nesta ordem (os pequenos só entram na contagem). */
const TREE_GROUPS = ['ascendancy', 'keystone', 'notable', 'jewel'];

/**
 * A janela principal é a dona dos alarmes e das notas; esta classe publica o que os overlays
 * (alarme e notas fixas) mostram e executa os botões deles (pausar, parar, fechar...).
 */
@Injectable({ providedIn: 'root' })
export class WidgetSyncService {
  private tools = inject(ToolsService);
  private i18n = inject(I18n);
  private myBuild = inject(MyBuildService);
  private level = inject(LevelService);
  private data = inject(DataService);
  private art = inject(BuildArtService);

  /** Overlay da build: a etapa escolhida, com nomes no idioma do jogo. */
  private readonly buildWidget = computed<BuildWidget | null>(() => {
    const b = this.myBuild.build();
    const st = this.myBuild.stage();
    if (!this.myBuild.overlay() || !b || !st) return null;
    const from = (r?: [number, number]): number => (r && r[0] > 1 ? r[0] : 0);
    return {
      title: b.title || [b.className, b.ascendancy].filter(Boolean).join(' · '),
      stage: st.name,
      stageIdx: b.stages.indexOf(st),
      stageCount: b.stages.length,
      level: this.level.charLevel() ?? null,
      tab: this.myBuild.overlayTab(),
      skills: [...st.skills]
        .filter((k) => k.enabled)
        .sort((x, y) => Number(y.main) - Number(x.main))
        .map((k) => ({
          title: k.title,
          icon: this.art.gem(k.gems.find((g) => !g.support)?.id ?? ''),
          from: from(k.range),
          gems: k.gems.filter((g) => g.support && g.enabled).map((g) => ({ name: g.name, icon: this.art.gem(g.id), support: true, from: from(g.range) })),
        })),
      items: st.items.map((i) => ({
        slot: i.slot,
        name: i.name ? this.data.gameName(i.name, 'uniques') : this.data.gameName(i.base, 'bases'),
        icon: this.art.item(i.name, i.base)?.src ?? '',
        mods: i.mods.map((m) => m.text),
        from: from(i.range),
      })),
      tree: {
        total: st.passives.length,
        newCount: b.stages.length > 1 ? st.passives.filter((p) => p.isNew).length : 0,
        groups: TREE_GROUPS.map((type) => ({
          type,
          names: st.passives
            .filter((p) => p.type === type)
            .map((p) => ({ name: p.name, isNew: b.stages.length > 1 && p.isNew }))
            .sort((x, y) => Number(y.isNew) - Number(x.isNew)),
        })).filter((g) => g.names.length),
      },
    };
  });

  /** Só muda quando o texto muda (o relógio interno atualiza 4x por segundo). */
  private readonly snapshot = computed<WidgetSnapshot>(
    () => ({
      alarmOverlay: this.tools.overlay() && !this.tools.overlayClosed(),
      alarms: this.tools.alarms().map((a) => {
        const left = this.tools.leftOf(a);
        return {
          id: a.id,
          label: a.label || clock(a.total),
          time: a.state === 'ringing' ? this.i18n.t('tools.done') : clock(left),
          state: a.state,
          pct: a.state === 'ringing' ? 100 : a.total ? Math.round(100 - (left / a.total) * 100) : 0,
        };
      }),
      notes: this.tools
        .notes()
        .filter((n) => n.pinned)
        .map((n) => ({ id: n.id, title: n.title.trim() || n.text.trim().split('\n')[0].slice(0, 40), text: n.title.trim() ? n.text : '', icon: n.icon || 'edit', tasks: n.tasks ?? [] })),
      build: this.buildWidget(),
    }),
    { equal: (x, y) => JSON.stringify(x) === JSON.stringify(y) },
  );

  constructor() {
    this.art.load();
    effect(() => bridge.widgets.sendState(this.snapshot()));
    bridge.widgets.onRequestState(() => bridge.widgets.sendState(this.snapshot()));
    bridge.widgets.onCommand((cmd) => {
      switch (cmd.type) {
        case 'alarm-pause':
          this.tools.pauseAlarm(cmd.id);
          break;
        case 'alarm-resume':
          this.tools.resumeAlarm(cmd.id);
          break;
        case 'alarm-restart':
          this.tools.restartAlarm(cmd.id);
          break;
        case 'alarm-remove':
          this.tools.removeAlarm(cmd.id);
          break;
        case 'alarm-silence':
          this.tools.dismissRinging();
          break;
        case 'alarm-close':
          this.tools.overlayClosed.set(true);
          break;
        case 'note-close':
          this.tools.unpinAll();
          break;
        case 'note-unpin':
          this.tools.togglePin(cmd.id);
          break;
        case 'note-task':
          this.tools.toggleTask(cmd.id, cmd.taskId);
          break;
        case 'build-close':
          this.myBuild.overlay.set(false);
          break;
        case 'build-stage':
          this.myBuild.stepStage(cmd.dir === -1 ? -1 : 1);
          break;
        case 'build-tab':
          if (cmd.tab === 'gems' || cmd.tab === 'items' || cmd.tab === 'tree') this.myBuild.overlayTab.set(cmd.tab);
          break;
      }
    });
  }
}
