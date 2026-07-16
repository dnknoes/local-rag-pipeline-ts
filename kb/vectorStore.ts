import { getChromaBaseUrl } from './config';

export type VectorStoreDoc = {
  id: string;
  document: string;
  metadata: Record<string, any>;
  embedding: number[];
};

export type VectorStoreQueryHit = {
  id: string;
  document: string | null;
  metadata: Record<string, any> | null;
  distance: number | null;
};

type ChromaCollection = { id: string; name: string; [k: string]: any };

type ChromaQueryResult = {
  ids: string[][];
  distances?: number[][];
  documents?: (string | null)[][];
  metadatas?: (Record<string, any> | null)[][];
};

async function chromaFetch<T>(url: string, init: RequestInit): Promise<T> {
  const resp = await fetch(url, init);
  if (!resp.ok) throw new Error(`Chroma HTTP ${resp.status}: ${await resp.text()}`);
  return (await resp.json()) as T;
}

function baseUrl(): string {
  return getChromaBaseUrl();
}

export class ChromaVectorStore {
  private collectionId?: string;
  private collectionNameForId?: string;

  constructor(private collectionName: string) {}

  private collectionsUrl() {
    return `${baseUrl()}/api/v1/collections`;
  }

  private async listCollections(): Promise<ChromaCollection[]> {
    const data = await chromaFetch<any>(this.collectionsUrl(), {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });

    const arr: any[] = Array.isArray(data) ? data : Array.isArray(data?.collections) ? data.collections : [];
    return arr
      .filter((c) => c && typeof c === 'object')
      .map((c) => ({ id: String((c as any).id || ''), name: String((c as any).name || ''), ...(c as any) }))
      .filter((c) => c.id && c.name);
  }

  async resolveCollectionId(): Promise<string> {
    const targetName = String(this.collectionName || '').trim();
    if (!targetName) throw new Error('ChromaVectorStore: collection name is empty');

    if (this.collectionId && this.collectionNameForId === targetName) return this.collectionId;

    const existing = (await this.listCollections()).find((c) => c.name === targetName);
    if (existing?.id) {
      this.collectionId = existing.id;
      this.collectionNameForId = targetName;
      return existing.id;
    }

    // Create collection by name.
    let created: any = null;
    try {
      created = await chromaFetch<any>(this.collectionsUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: targetName }),
      });
    } catch (e: any) {
      const msg = String(e?.message || e);
      if (!/already exists|conflict|409/i.test(msg)) throw e;
    }

    const createdId = String(created?.id || created?.collection?.id || '');
    if (createdId) {
      this.collectionId = createdId;
      this.collectionNameForId = targetName;
      return createdId;
    }

    const after = (await this.listCollections()).find((c) => c.name === targetName);
    if (after?.id) {
      this.collectionId = after.id;
      this.collectionNameForId = targetName;
      return after.id;
    }

    throw new Error(`ChromaVectorStore: created collection '${targetName}' but could not resolve its id`);
  }

  async upsert(docs: VectorStoreDoc[]): Promise<void> {
    if (!docs.length) return;
    const id = await this.resolveCollectionId();
    const url = `${baseUrl()}/api/v1/collections/${encodeURIComponent(id)}/upsert`;

    await chromaFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ids: docs.map((d) => d.id),
        documents: docs.map((d) => d.document),
        metadatas: docs.map((d) => d.metadata),
        embeddings: docs.map((d) => d.embedding),
      }),
    });
  }

  async queryByEmbedding(queryEmbedding: number[], topK: number): Promise<VectorStoreQueryHit[]> {
    const id = await this.resolveCollectionId();
    const url = `${baseUrl()}/api/v1/collections/${encodeURIComponent(id)}/query`;
    const res = await chromaFetch<ChromaQueryResult>(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query_embeddings: [queryEmbedding], n_results: Math.max(1, topK) }),
    });

    const ids = (res.ids?.[0] || []).filter(Boolean);
    return ids.map((hitId, i) => ({
      id: hitId,
      document: res.documents?.[0]?.[i] ?? null,
      metadata: res.metadatas?.[0]?.[i] ?? null,
      distance: res.distances?.[0]?.[i] ?? null,
    }));
  }

  async wipeCollection(): Promise<void> {
    const targetName = String(this.collectionName || '').trim();
    if (!targetName) return;

    // Do not create the collection just to wipe; only delete if it exists.
    const existing = (await this.listCollections()).find((c) => c.name === targetName);
    if (!existing?.id) return;

    const url = `${baseUrl()}/api/v1/collections/${encodeURIComponent(existing.id)}`;
    const resp = await fetch(url, { method: 'DELETE', headers: { 'Content-Type': 'application/json' } });
    if (!resp.ok) {
      const body = await resp.text().catch(() => '');
      throw new Error(`Chroma wipe failed HTTP ${resp.status}: ${body}`);
    }

    // Clear cache.
    if (this.collectionId === existing.id) {
      this.collectionId = undefined;
      this.collectionNameForId = undefined;
    }
  }

  async tryCount(): Promise<number | null> {
    // Best-effort: attempt Chroma count endpoint if present.
    // If not available, return null and let callers fall back to manifest.
    try {
      const id = await this.resolveCollectionId();
      const url = `${baseUrl()}/api/v1/collections/${encodeURIComponent(id)}/count`;
      const resp = await fetch(url, { method: 'GET', headers: { 'Content-Type': 'application/json' } });
      if (!resp.ok) return null;
      const data: any = await resp.json().catch(() => null);
      const n = Number(data?.count ?? data);
      return Number.isFinite(n) ? n : null;
    } catch {
      return null;
    }
  }
}
