import { Injectable, signal } from '@angular/core';

/** public/data/build-art.json (gerado por scripts/import-build-art.py). Caminhos relativos a public/art/items/. */
interface ArtIndex {
  gems: Record<string, string>;
  bases: Record<string, [string, number, number]>;
  uniques: Record<string, [string, number, number]>;
}

export interface ItemArt {
  src: string;
  /** Tamanho no inventário do jogo, em células. */
  w: number;
  h: number;
}

/** Imagens de gemas e itens (arquivos locais do app, sem rede). Carrega o índice só quando a aba precisa. */
@Injectable({ providedIn: 'root' })
export class BuildArtService {
  private readonly index = signal<ArtIndex | null>(null);
  private loading = false;

  load(): void {
    if (this.loading) return;
    this.loading = true;
    fetch('data/build-art.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((j: ArtIndex | null) => this.index.set(j))
      .catch(() => this.index.set(null));
  }

  private path(p: string): string {
    return 'art/items/' + p.split('/').map(encodeURIComponent).join('/');
  }

  /** Ícone da gema pelo id do jogo (aceita "Gem/" e "Gems/"). */
  gem(id: string): string {
    const g = this.index()?.gems;
    if (!g || !id) return '';
    const p = g[id] ?? g[id.replace('/Gem/', '/Gems/')] ?? g[id.replace('/Gems/', '/Gem/')];
    return p ? this.path(p) : '';
  }

  /** Arte do item: o único pelo nome; senão a base. */
  item(unique: string, base: string): ItemArt | null {
    const idx = this.index();
    if (!idx) return null;
    const e = (unique && idx.uniques[unique]) || (base && idx.bases[base]) || null;
    return e ? { src: this.path(e[0]), w: e[1], h: e[2] } : null;
  }
}
