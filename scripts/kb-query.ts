import { retrieveKbContext } from '../kb/retriever';

// CLI: retrieve the most relevant knowledge-base chunks for a question.
// Usage: npm run kb:query -- "how do I restart a stuck service?"
async function main() {
  const question = process.argv.slice(2).join(' ').trim();
  if (!question) {
    console.error('Usage: npm run kb:query -- "your question"');
    process.exitCode = 1;
    return;
  }

  const topK = Math.max(1, Math.min(20, Number(process.env.KB_TOP_K || 6)));
  const items = await retrieveKbContext({ question, topK });

  if (!items.length) {
    console.log('[kb] no results — is the store running and has `npm run kb:ingest` been run?');
    return;
  }

  console.log(`[kb] top ${items.length} result(s) for: ${question}\n`);
  for (const it of items) {
    console.log(`— [#${it.index}] ${it.filename || it.sourcePath || '(unknown source)'}  (distance=${it.score.toFixed(4)})`);
    console.log(it.snippet);
    console.log('');
  }
}

main().catch((e) => {
  console.error(`[kb] ERROR: ${e?.message || String(e)}`);
  process.exitCode = 1;
});
