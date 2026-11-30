/**
 * Leitor mínimo de .zip (sem dependências), só para abrir o pacote de arquivos .build que sites como o Mobalytics oferecem.
 * Aceita entradas guardadas sem compressão (método 0) ou com deflate (método 8), usando o DecompressionStream do navegador.
 */

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

export interface ZipLimits {
  /** Quantos arquivos no máximo. */
  maxFiles: number;
  /** Tamanho máximo de cada arquivo já aberto (bytes). */
  maxFileBytes: number;
  /** Só abre as entradas cujo nome passar neste filtro. */
  accept: (name: string) => boolean;
}

const u16 = (b: Uint8Array, o: number): number => b[o] | (b[o + 1] << 8);
const u32 = (b: Uint8Array, o: number): number => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

export function isZip(b: Uint8Array): boolean {
  return b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
}

async function inflateRaw(data: Uint8Array, max: number): Promise<Uint8Array> {
  const reader = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel();
      throw new Error('too-big');
    }
    parts.push(value);
  }
  const out = new Uint8Array(total);
  let p = 0;
  for (const part of parts) {
    out.set(part, p);
    p += part.length;
  }
  return out;
}

/** Lista e abre as entradas aceitas pelo filtro. Lança Error('zip') se o arquivo não for um zip válido. */
export async function readZip(buf: Uint8Array, limits: ZipLimits): Promise<ZipEntry[]> {
  // Fim do diretório central: assinatura 0x06054b50 nos últimos ~64 KB.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (u32(buf, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('zip');
  const count = u16(buf, eocd + 10);
  let p = u32(buf, eocd + 16);
  const out: ZipEntry[] = [];
  const dec = new TextDecoder('utf-8');
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (u32(buf, p) !== 0x02014b50) throw new Error('zip');
    const method = u16(buf, p + 10);
    const csize = u32(buf, p + 20);
    const usize = u32(buf, p + 24);
    const nameLen = u16(buf, p + 28);
    const extraLen = u16(buf, p + 30);
    const commentLen = u16(buf, p + 32);
    const local = u32(buf, p + 42);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith('/') || !limits.accept(name)) continue;
    if (out.length >= limits.maxFiles) break;
    if (usize > limits.maxFileBytes) throw new Error('too-big');
    if (u32(buf, local) !== 0x04034b50) throw new Error('zip');
    const start = local + 30 + u16(buf, local + 26) + u16(buf, local + 28);
    const raw = buf.subarray(start, start + csize);
    if (raw.length !== csize) throw new Error('zip');
    let data: Uint8Array;
    if (method === 0) data = raw.slice();
    else if (method === 8) data = await inflateRaw(raw, limits.maxFileBytes);
    else continue; // outros métodos de compressão não são usados por esses sites
    out.push({ name: name.split('/').pop() ?? name, data });
  }
  return out;
}
