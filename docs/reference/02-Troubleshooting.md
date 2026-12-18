# Troubleshooting

Each check before a run prints the fix for what it finds. This page covers what those messages don't, and the server behaviours you will see in every report.

## The context window is too small

**Symptom:** the model check fails with "Ollama loaded gemma4:e4b with a 4096-token context window", or chat replies stop mid-sentence or repeat the same tool calls.

**Cause:** Ollama is serving with its default window. The Ollama app runs its own server, with the default. The endpoint the chats and the harness use can't set the window per request.

**Fix:** quit the Ollama app, then start the server yourself:

```bash
OLLAMA_CONTEXT_LENGTH=16384 ollama serve
```

## Empty replies and void runs

**Symptom:** the report lists void runs with the reason "empty reply", or a chat answers with nothing.

**Cause:** `gemma4:e4b` sometimes ends a turn without a reply. Whether thinking helps differs by host: in the harness, turning thinking off gave more empty replies (3 of 8 runs, against 0 of 7 with it on), while fast-agent showed the reverse. So the two hosts default differently: the harness leaves thinking on, and `make chat` turns it off on local Ollama.

**What to do:**

- Report void runs as they are. Runs repeat exactly, so rerunning a void phrasing on the same setup is likely to give the same empty reply.
- Compare runs only with the same thinking setting. The manifest records it.
- To change it: `LLM_REASONING_EFFORT=none` for the harness, `CHAT_REASONING=low` for `make chat`.

## The test bed has drifted

**Symptom:** `make eval` stops with "The test bed differs from its saved snapshot", and `make testbed-check` lists differences, each as a `snapshot:` line and a `now:` line.

What the differing lines usually mean:

| Lines that differ                                          | Likely cause                                            | Fix                                                                                                                  |
| ---------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Every `testbed-data/...` line, or `testbed-data = missing` | `TESTBED_DATA_DIR` isn't set, or points somewhere else  | Set it in `.env` to the test-data folder                                                                             |
| Some `testbed-data/...` lines                              | A different or edited copy of the data                  | Get a fresh copy from the QA maintainer                                                                              |
| `index/.../count`                                          | A partial or interrupted load                           | `make demo`                                                                                                          |
| `image/...`                                                | A container runs a different image from the reference's | Ask the QA maintainer which image the reference expects                                                              |
| `config/...` or `introspection/...`                        | A catalogue's configuration was edited                  | Undo the edit, or, if it is intended, see [The test data](/documentation/cases-and-data/test-data#changing-the-data) |

Don't save a new snapshot to make a difference go away. The reference is shared: change it only when the test bed is meant to change.

## The MCP server doesn't answer

**Symptom:** "No MCP server answers at http://localhost:3100/ping".

**Fix:**

- Check the stack is up: `make status`. If it isn't, `make demo`.
- Read the server's log: `docker logs arranger-mcp`. It names the problem.
- "MCP_REQUEST_STATE_SECRET is not set": the stack was started without `make demo`, which writes that key to `.env`.
- After a `make down`: `make start` brings the test bed back on its loaded data. If it reports an index missing or empty, the data is gone: `make demo`.

## A catalogue fails after a cold start

**Symptom:** setup reports a catalogue as unhealthy, with "GraphQL schema unavailable or invalid" and `resource_already_exists_exception`.

**Cause:** every catalogue starts at once, and one sometimes loses a race to create a shared index.

**Fix:** `make restart-arranger`. The data is untouched.

## The CRE doesn't update, or has no harness

| Message                                             | Fix                                                                             |
| --------------------------------------------------- | ------------------------------------------------------------------------------- |
| "apps/cre has local changes, so it was not updated" | Commit or discard the changes in `apps/cre`, or run as it is                    |
| "The CRE has no branch, tag or commit named ..."    | Check `CRE_REF` in `.env`. A new branch must be pushed to GitHub first          |
| "apps/cre at ... has no eval harness"               | Set `CRE_REF=feat/eval-harness` in `.env`                                       |
| "No CRE at ... (CRE_DIR)"                           | Fix the path in `CRE_DIR`, or remove it to use `apps/cre`                       |
| "your CRE clone ... has no eval harness"            | Check out a branch with the harness, such as `feat/eval-harness`, in your clone |
| "The CRE needs Node.js 24 or later"                 | Install Node.js 24, for example `nvm install 24`                                |

## The cross-check is skipped

**Symptom:** `make eval-bootstrap` warns "uv is not installed" or "TESTBED_DATA_DIR is not set".

**Fix:** install [uv](https://docs.astral.sh/uv/), and set `TESTBED_DATA_DIR` in `.env`, then run it again. Without them no drafts are written from the CSVs: the derivation still runs, but compares Arranger with the drafts as they were, so a result the data changed won't verify.

## These pages are out of date in the portal

Stage builds these pages into its image. After editing them, `make rebuild` rebuilds Stage only; the test bed's data and fingerprint are untouched.

## Known server behaviours

The test bed runs the published MCP server image `2db0f9f5`. These behaviours are the server's, not faults in the test bed, and show up in reports:

- **`execute_query` with `queryType: aggregations` returns counts per value but no total.** A model that needs a total must ask for `hits` or `both`.
- **Counts per value ignore the query's own filter on that field** by default (`aggregationsFilterThemselves` is false). An aggregation on the field being filtered lists every value, not the filtered ones. A model can read these as counts of the filtered records, and a long list can overflow the context window.
- **The server reports its version as `0.0.0-dev`.** A run identifies the server by the hash of its tools and instructions, and by the image digest in the test bed's snapshot.

Failures you will often see from small models, which the case set is built to catch:

- **The `wildcard` operator for an exact match.** The model filters with `wildcard` instead of `in`, so `*TP53*` also matches TP53BP1 and other genes, and the total is wrong while the answer looks right.
- **Stopping to ask permission** after a failed query, despite the instructions.
