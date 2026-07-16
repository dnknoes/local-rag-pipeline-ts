import { promises as fs } from 'fs';
import path from 'path';

export type LoadedDoc = {
  sourcePath: string;
  filename: string;
  modifiedTime: number;
  text: string;
};

function normalizeWhitespace(text: string): string {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, '  ')
    .replace(/[ \f\v]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function listFilesRec(dir: string): Promise<string[]> {
  const out: string[] = [];
  let entries: Array<{ name: string; isDirectory: () => boolean; isFile: () => boolean }> = [];
  try {
    entries = (await fs.readdir(dir, { withFileTypes: true })) as any;
  } catch {
    return out;
  }

  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      out.push(...(await listFilesRec(full)));
    } else if (e.isFile()) {
      out.push(full);
    }
  }
  return out;
}

/** Load all Markdown/text docs under <rootDir>/data/troubleshooting. */
export async function loadTroubleshootingDocs(rootDir: string): Promise<LoadedDoc[]> {
  const docsDir = path.join(rootDir, 'data', 'troubleshooting');
  const files = (await listFilesRec(docsDir)).filter((p) => /\.(md|txt)$/i.test(p));

  const docs: LoadedDoc[] = [];
  for (const p of files) {
    try {
      const st = await fs.stat(p);
      const raw = await fs.readFile(p, 'utf8');
      docs.push({
        sourcePath: path.relative(rootDir, p).replace(/\\/g, '/'),
        filename: path.basename(p),
        modifiedTime: st.mtimeMs,
        text: normalizeWhitespace(raw),
      });
    } catch {
      // skip unreadable file
    }
  }

  // Stable ordering for stable chunk IDs.
  return docs.sort((a, b) => a.sourcePath.localeCompare(b.sourcePath));
}
