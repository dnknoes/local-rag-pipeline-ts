export type EmbeddingsProvider = {
  embed(texts: string[]): Promise<number[][]>;
};

type OllamaEmbeddingsResponse = { embedding: number[] };

export function createOllamaEmbeddings(opts?: {
  baseUrl?: string;
  model?: string;
}): EmbeddingsProvider {
  const baseUrl = (opts?.baseUrl || process.env.OLLAMA_URL || 'http://localhost:11434').replace(/\/$/, '');
  const model = opts?.model || process.env.OLLAMA_EMBED_MODEL || 'nomic-embed-text';

  return {
    async embed(texts: string[]): Promise<number[][]> {
      const out: number[][] = [];
      for (const t of texts) {
        const prompt = String(t ?? '').trim();
        if (!prompt) {
          out.push([]);
          continue;
        }

        const resp = await fetch(`${baseUrl}/api/embeddings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model, prompt }),
        });

        if (!resp.ok) {
          const body = await resp.text().catch(() => '');
          throw new Error(`Ollama embeddings HTTP ${resp.status} (${baseUrl}/api/embeddings): ${body}`);
        }

        const data = (await resp.json()) as OllamaEmbeddingsResponse;
        if (!data?.embedding || !Array.isArray(data.embedding)) {
          throw new Error('Ollama embeddings: missing embedding in response');
        }
        out.push(data.embedding.map((n) => Number(n)));
      }
      return out;
    },
  };
}
