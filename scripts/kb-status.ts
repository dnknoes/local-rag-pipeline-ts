import path from 'path';
import { promises as fs } from 'fs';
import { ChromaVectorStore } from '../kb/vectorStore';
import { getCollectionName } from '../kb/config';

async function main() {
  const rootDir = process.cwd();
  const COLLECTION = getCollectionName();
  console.log(`[kb] status root=${rootDir}`);

  const store = new ChromaVectorStore(COLLECTION);
  let id: string | null = null;
  try {
    id = await store.resolveCollectionId();
    console.log(`[kb] chroma collection name=${COLLECTION} id=${id}`);
  } catch (e: any) {
    console.log(`[kb] chroma collection not available: ${e?.message || String(e)}`);
  }

  const count = await store.tryCount();
  if (count != null) {
    console.log(`[kb] chroma count=${count}`);
  } else {
    console.log('[kb] chroma count=NOT_AVAILABLE');
  }

  const manifestPath = path.join(rootDir, 'data', 'kb-manifest.json');
  try {
    const raw = await fs.readFile(manifestPath, 'utf8');
    const j: any = JSON.parse(raw);
    console.log(`[kb] manifest=${manifestPath.replace(/\\/g, '/')} docs=${Number(j?.docCount ?? 0)} chunks=${Number(j?.chunkCount ?? 0)} generatedAt=${String(j?.generatedAt ?? '')}`);
  } catch {
    console.log(`[kb] manifest=NOT_FOUND (${manifestPath.replace(/\\/g, '/')})`);
  }
}

main().catch((e) => {
  console.error(`[kb] ERROR: ${e?.message || String(e)}`);
  process.exitCode = 1;
});
