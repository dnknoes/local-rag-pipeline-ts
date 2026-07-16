import type { EmbeddingsProvider } from './embeddings';
import { createOllamaEmbeddings } from './embeddings';
import { ChromaVectorStore } from './vectorStore';
import { getCollectionName } from './config';

export type RetrievedKbContextItem = {
  index: number;
  filename: string;
  sourcePath: string;
  snippet: string;
  score: number;
};

function makeSnippet(text: string, maxLen = 700): string {
  const t = String(text ?? '').trim();
  if (t.length <= maxLen) return t;
  return t.slice(0, maxLen).trimEnd() + '…';
}

export async function retrieveKbContext(opts: {
  question: string;
  topK?: number;
  embeddings?: EmbeddingsProvider;
}): Promise<RetrievedKbContextItem[]> {
  const q = String(opts.question ?? '').trim();
  if (!q) return [];

  const topK = Math.max(1, Math.min(20, Number(opts.topK ?? 6)));
  const embeddings = opts.embeddings || createOllamaEmbeddings();

  const [qEmb] = await embeddings.embed([q]);
  if (!qEmb || !Array.isArray(qEmb) || qEmb.length === 0) return [];

  const store = new ChromaVectorStore(getCollectionName());
  const hits = await store.queryByEmbedding(qEmb, topK);

  return hits.map((h, i) => {
    const md: any = h.metadata || {};
    const filename = typeof md.filename === 'string' ? md.filename : '';
    const sourcePath = typeof md.sourcePath === 'string' ? md.sourcePath : '';

    return {
      index: i,
      filename,
      sourcePath,
      snippet: makeSnippet(String(h.document ?? '')),
      // Chroma returns distance; lower is better.
      score: Number(h.distance ?? 0),
    };
  });
}
