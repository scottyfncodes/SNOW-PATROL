/** Many small files in one: vite.config.ts writes it, core/files.ts reads it. */

/** The pack: how long the index is (uint32), the index ({id: [offset, length]}, JSON), then the files end to end. */
export function packFiles(files: readonly { id: string; bytes: Uint8Array }[]): Uint8Array {
  let at = 0;
  const index: Record<string, [number, number]> = {};
  for (const f of files) {
    index[f.id] = [at, f.bytes.length];
    at += f.bytes.length;
  }
  const head = new TextEncoder().encode(JSON.stringify(index));
  const out = new Uint8Array(4 + head.length + at);
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  for (const f of files) out.set(f.bytes, 4 + head.length + index[f.id][0]);
  return out;
}
export function unpack(b: ArrayBuffer): Map<string, ArrayBuffer> {
  const n = new DataView(b).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as Record<string, [number, number]>;
  return new Map(Object.entries(index).map(([id, [at, len]]) => [id, b.slice(4 + n + at, 4 + n + at + len)]));
}
