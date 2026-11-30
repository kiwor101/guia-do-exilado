import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TPipe } from '../core/i18n/i18n';
import type { BuildWidgetTab, WidgetKind } from '../core/models';
import { IconComponent } from '../shared/icon.component';
import { WidgetBase } from './widget-base';

/**
 * Overlay da build no jogo ("Minha build" da aba Builds): etapa atual com as gemas, os itens e os talentos.
 * Só mostra o que a janela principal manda; os botões (etapa, abas, fechar) voltam para ela como comandos.
 * O nível do personagem vem do Client.txt: o que ainda não é para o nível atual aparece apagado ("nv. X").
 */
@Component({
  selector: 'app-widget-build',
  imports: [TPipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (snap()?.build; as b) {
      <div class="card build" [class.dragging]="dragging()">
        <div class="head">
          <app-icon name="gem" [size]="17" [stroke]="2" />
          <span class="title" [title]="b.title">{{ b.title }}</span>
          <button class="grip" [title]="'widget.drag' | t" (pointerdown)="dragStart($event)" (pointerup)="dragEnd($event)" (pointercancel)="dragEnd($event)">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              @for (p of dots; track $index) {
                <circle [attr.cx]="p[0]" [attr.cy]="p[1]" r="1.1" />
              }
            </svg>
          </button>
          <button class="x close" [title]="'widget.close' | t" (click)="cmd({ type: 'build-close' })">×</button>
        </div>

        @if (b.stageCount > 1 || b.level) {
          <div class="stage">
            @if (b.stageCount > 1) {
              <button class="arrow" [disabled]="b.stageIdx === 0" [title]="'widget.buildPrev' | t" (click)="cmd({ type: 'build-stage', dir: -1 })">‹</button>
              <span class="sname">{{ b.stage }} <em>{{ b.stageIdx + 1 }}/{{ b.stageCount }}</em></span>
              <button class="arrow" [disabled]="b.stageIdx >= b.stageCount - 1" [title]="'widget.buildNext' | t" (click)="cmd({ type: 'build-stage', dir: 1 })">›</button>
            } @else {
              <span class="sname"></span>
            }
            @if (b.level) {
              <span class="lvl">{{ 'widget.buildLevel' | t: { n: b.level } }}</span>
            }
          </div>
        }

        <div class="tabs">
          @for (t of tabs; track t) {
            <button [class.on]="b.tab === t" (click)="cmd({ type: 'build-tab', tab: t })">{{ 'widget.buildTab.' + t | t }}</button>
          }
        </div>

        <div class="body">
          @switch (b.tab) {
            @case ('gems') {
              @for (s of b.skills; track $index) {
                <div class="skill" [class.later]="later(s.from, b.level)">
                  <div class="sk-name">
                    @if (s.icon) {
                      <img class="g-ico" [src]="s.icon" alt="" />
                    }
                    <span class="grow">{{ s.title }}</span>
                    @if (s.from) {
                      <em class="from">{{ 'widget.buildFrom' | t: { n: s.from } }}</em>
                    }
                  </div>
                  @if (s.gems.length) {
                    <div class="sups">
                      @for (g of s.gems; track $index) {
                        <span [class.later]="later(g.from, b.level)">@if (g.icon) { <img class="s-ico" [src]="g.icon" alt="" /> }{{ g.name }}@if (g.from) { <em class="from">{{ g.from }}</em> }</span>
                      }
                    </div>
                  }
                </div>
              } @empty {
                <p class="empty">{{ 'widget.buildEmpty' | t }}</p>
              }
            }
            @case ('items') {
              @for (i of b.items; track $index) {
                <div class="item" [class.later]="later(i.from, b.level)">
                  @if (i.icon) {
                    <img class="i-ico" [src]="i.icon" alt="" />
                  }
                  <div class="it-head">
                    <span class="slot">{{ i.slot }}</span>
                    @if (i.from) {
                      <em class="from">{{ 'widget.buildFrom' | t: { n: i.from } }}</em>
                    }
                  </div>
                  <div class="it-name">{{ i.name }}</div>
                  @for (m of i.mods; track $index) {
                    <div class="mod">{{ m }}</div>
                  }
                </div>
              } @empty {
                <p class="empty">{{ 'widget.buildEmpty' | t }}</p>
              }
            }
            @case ('tree') {
              <p class="count">
                {{ 'widget.buildPassives' | t: { n: b.tree.total } }}
                @if (b.tree.newCount) {
                  · <span class="new-txt">{{ 'widget.buildNew' | t: { n: b.tree.newCount } }}</span>
                }
              </p>
              @for (g of b.tree.groups; track g.type) {
                <div class="pgroup">{{ 'mb.p.' + g.type | t }}</div>
                <div class="pas">
                  @for (p of g.names; track $index) {
                    <span [class.new]="p.isNew">{{ p.name }}</span>
                  }
                </div>
              }
            }
          }
        </div>
      </div>
    }
  `,
  styleUrls: ['./widgets.scss', './widget-build.component.scss'],
})
export class WidgetBuildComponent extends WidgetBase {
  protected readonly dots = [[2, 2], [6, 2], [10, 2], [2, 6], [6, 6], [10, 6], [2, 10], [6, 10], [10, 10]];
  protected readonly kind: WidgetKind = 'build';
  protected readonly tabs: BuildWidgetTab[] = ['gems', 'items', 'tree'];

  /** Ainda não é para o nível do personagem (só quando o nível é conhecido). */
  protected later(from: number, level: number | null): boolean {
    return !!level && from > level;
  }
}
