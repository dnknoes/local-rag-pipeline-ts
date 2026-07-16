// Central configuration for the local RAG pipeline.
// All values are environment-driven with safe local defaults.

/** Base URL of the Chroma vector store (v1 REST API). */
export function getChromaBaseUrl(): string {
  const raw = process.env.KB_CHROMA_URL || 'http://127.0.0.1:8000';
  return String(raw).replace(/\/$/, '');
}

/** Name of the Chroma collection used by this knowledge base. */
export function getCollectionName(): string {
  return process.env.KB_CHROMA_COLLECTION || 'local_kb_demo';
}
