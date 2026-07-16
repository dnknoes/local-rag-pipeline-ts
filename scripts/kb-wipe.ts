import path from 'path';
import { promises as fs } from 'fs';
import { ChromaVectorStore } from '../kb/vectorStore';
import { getCollectionName } from '../kb/config';

async function main() {
  const rootDir = process.cwd();
  const COLLECTION = getCollectionName();
  console.log(`[kb] wipe start root=${rootDir}`);

  const store = new ChromaVectorStore(COLLECTION);
  try {
    await store.wipeCollection();
    console.log(`[kb] wiped chroma collection name=${COLLECTION}`);
  } catch (e: any) {
    console.log(`[kb] wipe chroma failed: ${e?.message || String(e)}`);
  }

  const manifestPath = path.join(rootDir, 'data', 'kb-manifest.json');
  try {
    await fs.unlink(manifestPath);
    console.log('[kb] removed data/kb-manifest.json');
  } catch {
    // ignore
  }

  console.log('[kb] wipe done');
}

main().catch((e) => {
  console.error(`[kb] ERROR: ${e?.message || String(e)}`);
  process.exitCode = 1;
});
