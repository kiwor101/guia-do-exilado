import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, effect, input, output, signal, viewChild } from '@angular/core';

/** public/data/passive-tree.json (gerado por scripts/import-build-planner-data.mjs). */
interface TreeData {
  treeVersion: string;
  ascendancies: string[];
  /** [número, x, y, tipo, stringId, ascendência (índice + 1; 0 = árvore principal)] */
  nodes: [number, number, number, string, string, number][];
  /** [a, b] reta ou [a, b, raio, sentido] arco. */
  edges: ([number, number] | [number, number, number, number])[];
}

interface Node {
  n: number;
  x: number;
  y: number;
  t: string;
  id: string;
}

export interface TreeTip {
  id: string;
  x: number;
  y: number;
}

let treeCache: Promise<TreeData | null> | null = null;
function loadTree(): Promise<TreeData | null> {
  treeCache ??= fetch('data/passive-tree.json')
    .then((r) => (r.ok ? (r.json() as Promise<TreeData>) : null))
    .catch(() => null);
  return treeCache;
}

/** Raio do círculo de cada tipo (unidades da árvore). */
const RADIUS: Record<string, number> = { k: 110, n: 75, j: 85, S: 70, C: 120, t: 45, p: 42 };

/**
 * Árvore de talentos desenhada num canvas (rápido com ~4.500 talentos): rolar = zoom, arrastar = mover.
 * Mostra a árvore principal ou só uma ascendência. Os talentos da build ficam acesos; os novos da etapa em verde e os que
 * saíram, marcados em vermelho. Ao passar o mouse, avisa qual talento está embaixo (o tooltip é desenhado por quem usa).
 */
@Component({
  selector: 'app-passive-tree',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <canvas
      #cv
      (wheel)="onWheel($event)"
      (pointerdown)="onDown($event)"
      (pointermove)="onMove($event)"
      (pointerup)="onUp($event)"
      (pointerleave)="hover.set(null); tip.emit(null)"
      (dblclick)="fit()"
    ></canvas>
    @if (!ready()) {
      <div class="loading">…</div>
    }
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      border-radius: 10px;
      overflow: hidden;
      background: radial-gradient(ellipse at center, #15110d 0%, #0a0908 75%);
      border: 1px solid var(--line);
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
      cursor: grab;
      touch-action: none;
    }
    canvas:active {
      cursor: grabbing;
    }
    .loading {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: var(--muted);
    }
  `,
})
export class PassiveTreeComponent implements OnDestroy {
  /** stringIds alocados, novos nesta etapa e removidos. */
  readonly alloc = input<ReadonlySet<string>>(new Set());
  readonly fresh = input<ReadonlySet<string>>(new Set());
  readonly removed = input<ReadonlySet<string>>(new Set());
  /** Nome da ascendência para desenhar só ela; vazio = árvore principal. */
  readonly ascendancy = input('');

  /** Talento sob o mouse (posição relativa ao canvas), ou null. */
  readonly tip = output<TreeTip | null>();

  protected readonly ready = signal(false);
  protected readonly hover = signal<Node | null>(null);
  private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');

  private nodes: Node[] = [];
  private byNum = new Map<number, Node>();
  private edges: TreeData['edges'] = [];
  private scale = 0.05;
  private ox = 0;
  private oy = 0;
  private drag: { x: number; y: number; ox: number; oy: number; moved: boolean } | null = null;
  private ro: ResizeObserver | null = null;
  private raf = 0;
  private fitted = '';

  constructor() {
    afterNextRender(() => {
      this.ro = new ResizeObserver(() => this.resize());
      this.ro.observe(this.cv().nativeElement);
      void loadTree().then((t) => {
        if (!t) return;
        this.prepare(t);
        this.ready.set(true);
        this.resize();
      });
    });
    // Redesenha quando muda a build, a etapa ou a ascendência.
    effect(() => {
      this.alloc();
      this.fresh();
      this.removed();
      const key = this.ascendancy() + '|' + this.alloc().size;
      if (!this.ready()) return;
      if (key !== this.fitted) {
        this.fitted = key;
        this.fit();
      } else this.draw();
    });
  }

  ngOnDestroy(): void {
    this.ro?.disconnect();
    cancelAnimationFrame(this.raf);
  }

  private data: TreeData | null = null;
  private prepare(t: TreeData): void {
    this.data = t;
    this.filter();
  }

  /** Separa os talentos da árvore principal ou da ascendência pedida. */
  private filter(): void {
    const t = this.data;
    if (!t) return;
    const asc = this.ascendancy();
    const ai = asc ? t.ascendancies.indexOf(asc) + 1 : 0;
    this.nodes = t.nodes.filter((n) => n[5] === ai && (ai > 0 || n[3] !== 'S')).map(([n, x, y, tp, id]) => ({ n, x, y, t: tp, id }));
    this.byNum = new Map(this.nodes.map((n) => [n.n, n]));
    this.edges = t.edges.filter((e) => this.byNum.has(e[0]) && this.byNum.has(e[1]));
  }

  private lastAsc = '';
  /** Enquadra a build (ou a árvore inteira, se não houver talentos alocados aqui). */
  fit(): void {
    if (this.lastAsc !== this.ascendancy()) {
      this.lastAsc = this.ascendancy();
      this.filter();
    }
    const el = this.cv().nativeElement;
    const w = el.clientWidth || 1;
    const h = el.clientHeight || 1;
    const alloc = this.alloc();
    let pts = this.nodes.filter((n) => alloc.has(n.id));
    if (pts.length < 3 || this.ascendancy()) pts = this.nodes;
    if (!pts.length) return this.draw();
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const minX = Math.min(...xs) - 400;
    const maxX = Math.max(...xs) + 400;
    const minY = Math.min(...ys) - 400;
    const maxY = Math.max(...ys) + 400;
    this.scale = Math.min(w / (maxX - minX), h / (maxY - minY));
    this.ox = w / 2 - ((minX + maxX) / 2) * this.scale;
    this.oy = h / 2 - ((minY + maxY) / 2) * this.scale;
    this.draw();
  }

  private resize(): void {
    const el = this.cv().nativeElement;
    const dpr = window.devicePixelRatio || 1;
    el.width = Math.round(el.clientWidth * dpr);
    el.height = Math.round(el.clientHeight * dpr);
    if (this.ready()) this.fit();
  }

  private draw(): void {
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => this.paint());
  }

  private paint(): void {
    const el = this.cv().nativeElement;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, el.width, el.height);
    ctx.setTransform(dpr * this.scale, 0, 0, dpr * this.scale, dpr * this.ox, dpr * this.oy);
    const alloc = this.alloc();
    const fresh = this.fresh();
    const removed = this.removed();
    const px = 1 / this.scale; // 1 pixel de tela em unidades da árvore

    // Ligações: primeiro as apagadas, depois as da build por cima.
    const drawEdges = (lit: boolean) => {
      ctx.beginPath();
      for (const e of this.edges) {
        const a = this.byNum.get(e[0])!;
        const b = this.byNum.get(e[1])!;
        const on = alloc.has(a.id) && alloc.has(b.id);
        if (on !== lit) continue;
        ctx.moveTo(a.x, a.y);
        if (e.length === 4) this.arc(ctx, a, b, e[2], e[3]);
        else ctx.lineTo(b.x, b.y);
      }
      ctx.strokeStyle = lit ? '#e39a5b' : '#3a3027';
      ctx.lineWidth = Math.max(lit ? 22 : 10, (lit ? 2.2 : 1) * px);
      ctx.stroke();
    };
    drawEdges(false);
    drawEdges(true);

    const hov = this.hover();
    for (const n of this.nodes) {
      const r = RADIUS[n.t] ?? 42;
      const on = alloc.has(n.id);
      ctx.beginPath();
      ctx.arc(n.x, n.y, Math.max(r, 2.2 * px), 0, Math.PI * 2);
      if (on) ctx.fillStyle = fresh.has(n.id) ? '#7fd18b' : n.t === 'k' ? '#f4d9b0' : '#e39a5b';
      else ctx.fillStyle = n.t === 'k' || n.t === 'n' ? '#3a3027' : '#2b241d';
      ctx.fill();
      if (n.t === 'k' || n.t === 'n' || n.t === 'j' || removed.has(n.id) || n === hov) {
        ctx.lineWidth = Math.max(12, 1.5 * px);
        ctx.strokeStyle = n === hov ? '#ffffff' : removed.has(n.id) ? '#ec6a5a' : on ? '#c27a43' : '#5a4733';
        ctx.stroke();
      }
    }
  }

  /** Arco igual ao do PoB (SVG "A r r 0 0 sentido"), convertido para o canvas. */
  private arc(ctx: CanvasRenderingContext2D, a: Node, b: Node, r: number, sweep: number): void {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    if (!d || d > 2 * r) {
      ctx.lineTo(b.x, b.y);
      return;
    }
    const h = Math.sqrt(r * r - (d / 2) * (d / 2));
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    // Arco pequeno: centro do lado em que o arco gira no sentido pedido.
    const s = sweep ? 1 : -1;
    const cx = mx - (s * h * dy) / d;
    const cy = my + (s * h * dx) / d;
    const a0 = Math.atan2(a.y - cy, a.x - cx);
    const a1 = Math.atan2(b.y - cy, b.x - cx);
    ctx.arc(cx, cy, r, a0, a1, !sweep);
  }

  protected onWheel(ev: WheelEvent): void {
    ev.preventDefault();
    const el = this.cv().nativeElement.getBoundingClientRect();
    const mx = ev.clientX - el.left;
    const my = ev.clientY - el.top;
    const k = Math.exp(-ev.deltaY * 0.0015);
    const ns = Math.min(1.2, Math.max(0.01, this.scale * k));
    this.ox = mx - ((mx - this.ox) * ns) / this.scale;
    this.oy = my - ((my - this.oy) * ns) / this.scale;
    this.scale = ns;
    this.draw();
  }

  protected onDown(ev: PointerEvent): void {
    if (ev.button !== 0) return;
    (ev.target as HTMLElement).setPointerCapture(ev.pointerId);
    this.drag = { x: ev.clientX, y: ev.clientY, ox: this.ox, oy: this.oy, moved: false };
  }

  protected onUp(ev: PointerEvent): void {
    (ev.target as HTMLElement).releasePointerCapture?.(ev.pointerId);
    this.drag = null;
  }

  protected onMove(ev: PointerEvent): void {
    if (this.drag) {
      this.ox = this.drag.ox + ev.clientX - this.drag.x;
      this.oy = this.drag.oy + ev.clientY - this.drag.y;
      this.draw();
      return;
    }
    const rect = this.cv().nativeElement.getBoundingClientRect();
    const x = (ev.clientX - rect.left - this.ox) / this.scale;
    const y = (ev.clientY - rect.top - this.oy) / this.scale;
    let best: Node | null = null;
    let bd = Infinity;
    for (const n of this.nodes) {
      const d = Math.hypot(n.x - x, n.y - y);
      const lim = Math.max(RADIUS[n.t] ?? 42, 8 / this.scale);
      if (d < lim && d < bd) {
        bd = d;
        best = n;
      }
    }
    if (best !== this.hover()) {
      this.hover.set(best);
      this.draw();
    }
    this.tip.emit(best ? { id: best.id, x: ev.clientX - rect.left, y: ev.clientY - rect.top } : null);
  }
}
