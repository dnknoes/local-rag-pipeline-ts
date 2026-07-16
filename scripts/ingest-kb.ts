import path from 'path';
import { promises as fs } from 'fs';
import { loadTroubleshootingDocs } from '../kb/loader';
import { chunkDocs } from '../kb/chunker';
import { createOllamaEmbeddings } from '../kb/embeddings';
import { ChromaVectorStore } from '../kb/vectorStore';
import { getCollectionName } from '../kb/config';

type ManifestEntry = {
  sourcePath: string;
  filename: string;
  modifiedTime: number;
  chunkCount: number;
};

type Manifest = {
  collection: string;
  generatedAt: string;
  docCount: number;
  chunkCount: number;
  docs: ManifestEntry[];
};

async function writeManifest(rootDir: string, manifest: Manifest) {
  const outPath = path.join(rootDir, 'data', 'kb-manifest.json');
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, JSON.stringify(manifest, null, 2), 'utf8');
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

async function main() {
  const rootDir = process.cwd();
  const COLLECTION = getCollectionName();
  console.log(`[kb] ingest start root=${rootDir}`);

  const docs = await loadTroubleshootingDocs(rootDir);
  console.log(`[kb] found docs=${docs.length} under data/troubleshooting (md/txt)`);

  const chunks = chunkDocs(docs);
  console.log(`[kb] chunked chunks=${chunks.length}`);

  const embeddings = createOllamaEmbeddings();
  const store = new ChromaVectorStore(COLLECTION);
  const collectionId = await store.resolveCollectionId();
  console.log(`[kb] chroma collection name=${COLLECTION} id=${collectionId}`);

  const BATCH = 32;
  let upserted = 0;
  for (const batch of chunkArray(chunks, BATCH)) {
    const texts = batch.map((c) => c.text);
    const vecs = await embeddings.embed(texts);

    await store.upsert(
      batch.map((c, i) => ({
        id: c.id,
        document: c.text,
        embedding: vecs[i] || [],
        metadata: {
          sourcePath: c.meta.sourcePath,
          filename: c.meta.filename,
          modifiedTime: c.meta.modifiedTime,
          chunkIndex: c.meta.chunkIndex,
        },
      }))
    );

    upserted += batch.length;
    console.log(`[kb] upserted ${upserted}/${chunks.length}`);
  }

  const manifest: Manifest = {
    collection: COLLECTION,
    generatedAt: new Date().toISOString(),
    docCount: docs.length,
    chunkCount: chunks.length,
    docs: docs.map((d) => ({
      sourcePath: d.sourcePath,
      filename: d.filename,
      modifiedTime: d.modifiedTime,
      chunkCount: chunks.filter((c) => c.meta.sourcePath === d.sourcePath).length,
    })),
  };

  await writeManifest(rootDir, manifest);
  console.log(`[kb] wrote data/kb-manifest.json (metadata only)`);
  console.log('[kb] ingest done');
}

main().catch((e) => {
  console.error(`[kb] ERROR: ${e?.message || String(e)}`);
  process.exitCode = 1;
});
