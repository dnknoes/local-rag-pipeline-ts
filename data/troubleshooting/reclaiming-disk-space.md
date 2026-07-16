# Reclaiming disk space from a full cache directory

When a machine reports low or no free disk space, a runaway cache or log directory
is one of the most common causes. Here is a safe way to find and clear it.

## 1. Find what is using the space

- Check overall free space on the affected drive first.
- Sort directories by size, starting from the largest, to find the biggest consumer.
- Typical offenders: build caches, package-manager caches, temporary files, and
  log directories that were never rotated.

## 2. Clear caches safely

- Caches are safe to delete because they are regenerated on demand — deleting one
  only costs the time to rebuild it.
- Prefer the tool's own "clean" command (for example a package manager's cache-clean
  command) over deleting files by hand, so internal indexes stay consistent.
- Never delete a directory you cannot identify. If you are unsure whether something
  is a cache, move it aside first and confirm nothing breaks before removing it.

## 3. Rotate and cap logs

- Truncate or archive oversized log files rather than deleting the active one, so the
  writing process keeps its file handle.
- Set up size-based or time-based rotation so a single log cannot grow without bound.

## 4. Verify and prevent recurrence

- Re-check free space after cleanup to confirm it recovered.
- If the same directory fills up again quickly, the fix is a retention/rotation
  policy, not repeated manual cleanup.

## Quick checklist

- [ ] Identify the largest directory before deleting anything.
- [ ] Clear regenerable caches first (lowest risk).
- [ ] Rotate logs instead of deleting the active file.
- [ ] Add a retention policy so it does not refill.
