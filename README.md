# local-rag-pipeline-ts

A small, **framework-free TypeScript RAG pipeline** for a local knowledge base of Markdown/text documents. It chunks your docs, embeds them locally with [Ollama](https://ollama.com), stores the vectors in [Chroma](https://www.trychroma.com), and retrieves the most relevant passages for a natural-language question.

Everything runs locally. There are **no runtime npm dependencies** — the pipeline talks to Ollama and Chroma over their HTTP APIs using the built-in `fetch`.

## What it does

```
data/troubleshooting/*.md ──► load ──► chunk ──► embed (Ollama) ──► store (Chroma)
                                                                         │
                          "how do I …?"  ──► embed query ──► search ◄────┘  ──► ranked snippets
```

- **loader** — reads `.md` / `.txt` files under `data/troubleshooting/`, normalizes whitespace
- **chunker** — splits documents into ~1000-char overlapping chunks on natural boundaries, with stable content-hash IDs
- **embeddings** — generates vectors via a local Ollama model (`nomic-embed-text` by default)
- **vectorStore** — a thin Chroma v1 REST client (upsert / query / count / wipe)
- **retriever** — embeds a question and returns the top-K matching chunks with source metadata

## Prerequisites

- **Node.js 18+** (for global `fetch`)
- **[Ollama](https://ollama.com)** running locally, with an embedding model pulled:
  ```bash
  ollama pull nomic-embed-text
  ```
- **[Chroma](https://docs.trychroma.com)** running locally (exposes the v1 REST API on `:8000`):
  ```bash
  chroma run --path ./chroma-data --port 8000
  ```

## Setup

```bash
npm install
cp .env.example .env   # optional — defaults already point at localhost
```

Configuration (all optional, with local defaults):

| Variable | Default | Purpose |
| --- | --- | --- |
| `KB_CHROMA_URL` | `http://127.0.0.1:8000` | Chroma base URL |
| `KB_CHROMA_COLLECTION` | `local_kb_demo` | Chroma collection name |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama base URL |
| `OLLAMA_EMBED_MODEL` | `nomic-embed-text` | Embedding model |
| `KB_TOP_K` | `6` | Results returned by the query CLI |

## Usage

1. Put your `.md` / `.txt` documents under `data/troubleshooting/` (two small synthetic samples are included).
2. Ingest them into the vector store:
   ```bash
   npm run kb:ingest
   ```
3. Check what's indexed:
   ```bash
   npm run kb:status
   ```
4. Ask a question:
   ```bash
   npm run kb:query -- "how do I restart a stuck background service?"
   ```
5. Clear the collection (and the local manifest):
   ```bash
   npm run kb:wipe
   ```

Type-check the project with `npm run typecheck`.

## Using it as a library

```ts
import { retrieveKbContext } from './kb/retriever';

const hits = await retrieveKbContext({ question: 'disk is full, what do I clear?', topK: 5 });
for (const h of hits) console.log(h.filename, h.score, h.snippet);
```

## Notes

- `data/kb-manifest.json` is generated at ingest time (metadata only) and is git-ignored.
- The included documents under `data/troubleshooting/` are **synthetic samples**. Replace them with your own notes; nothing is uploaded anywhere — embeddings and vectors stay on your machine.

## License

MIT © dnknoes
