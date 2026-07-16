# Restarting a stuck background service

If a local background service stops responding — for example it no longer answers
health checks or its port refuses connections — work through these steps in order.

## 1. Confirm it is actually stuck

- Check whether the process is still running (look it up by name or port).
- Try the health endpoint directly. A slow-but-eventual reply usually means it is
  overloaded rather than dead; a connection refused means it is down.
- Look at the most recent lines of its log file for a stack trace or an
  "out of memory" message.

## 2. Try a graceful restart first

- Send the service a normal stop/restart command and wait 10-15 seconds.
- A graceful restart lets it flush in-flight work and release its port cleanly,
  which avoids "address already in use" errors on the next start.

## 3. Force-stop only if graceful fails

- If the process ignores a graceful stop, terminate it by process id.
- Confirm the port is released before starting again. If the old process is gone
  but the port is still held, wait for the socket's TIME_WAIT to clear or pick a
  different port temporarily.

## 4. Start it back up and verify

- Start the service and immediately tail its log until you see a "ready" or
  "listening on port" line.
- Re-run the health check. If it fails the same way within a minute, the problem
  is almost always configuration or a missing dependency, not the restart itself.

## Common causes

- **Port already in use** — a previous instance did not exit; stop it first.
- **Bad or missing config** — an environment variable is unset; the service crashes
  on startup. Compare against the example config.
- **Dependency unavailable** — a database or upstream API it needs is down, so the
  service starts and then immediately exits.
