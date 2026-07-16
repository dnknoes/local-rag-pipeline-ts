import crypto from 'crypto';
import type { LoadedDoc } from './loader';

export type KbChunkMeta = {
  sourcePath: string;
  filename: string;
  modifiedTime: number;
  chunkIndex: number;
};

export type KbChunk = {
  id: string;
  meta: KbChunkMeta;
  text: string;
};

const DEFAULT_TARGET = 1000;
const MIN_CHARS = 800;
const MAX_CHARS = 1200;
const OVERLAP = 200;

function sha1(s: string): string {
  return crypto.createHash('sha1').update(s).digest('hex');
}

function makeChunkId(meta: KbChunkMeta): string {
  // Stable ID based on path + mtime + index
  return `kb_${sha1(`${meta.sourcePath}|${meta.modifiedTime}|${meta.chunkIndex}`)}`;
}

export function chunkDocs(docs: LoadedDoc[]): KbChunk[] {
  const chunks: KbChunk[] = [];

  for (const doc of docs) {
    const text = String(doc.text ?? '');
    if (!text) continue;

    let start = 0;
    let idx = 0;

    while (start < text.length) {
      const remaining = text.length - start;
      let take = Math.min(MAX_CHARS, remaining);

      // Aim near target size but allow min/max.
      if (remaining > MAX_CHARS) {
        take = DEFAULT_TARGET;
        // Try to extend up to MAX_CHARS to land on a boundary.
        const window = text.slice(start, start + MAX_CHARS);
        const boundary = Math.max(window.lastIndexOf('\n\n'), window.lastIndexOf('\n'));
        if (boundary >= MIN_CHARS) {
          take = boundary;
        } else {
          // Otherwise, try whitespace boundary
          const ws = window.lastIndexOf(' ');
          if (ws >= MIN_CHARS) take = ws;
        }
      }

      // Clamp to min when possible.
      if (take < MIN_CHARS && remaining > MIN_CHARS) take = MIN_CHARS;

      const chunkText = text.slice(start, start + take).trim();
      if (!chunkText) break;

      const meta = {
        sourcePath: doc.sourcePath,
        filename: doc.filename,
        modifiedTime: doc.modifiedTime,
        chunkIndex: idx,
      } satisfies KbChunkMeta;

      chunks.push({ id: makeChunkId(meta), meta, text: chunkText });

      idx += 1;
      if (start + take >= text.length) break;
      start = Math.max(0, start + take - OVERLAP);
    }
  }

  return chunks;
}
