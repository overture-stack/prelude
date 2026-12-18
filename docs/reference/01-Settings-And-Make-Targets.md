# Settings and make targets

Every `make` target and every setting the QA steps read. `make help` prints the targets too.

## Make targets

### Test bed

| Target                                       | What it does                                                                                                                                          |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `make demo`                                  | Builds Stage and starts the stack, then empties every index and loads the test data (about an hour)                                                   |
| `make testbed-check`                         | Compares the running test bed with the saved reference snapshot, and lists every difference                                                           |
| `make testbed-snapshot`                      | Saves the running test bed's fingerprint as the new reference. Maintainers only                                                                       |
| `make testbed-fingerprint`                   | Prints the running test bed's fingerprint                                                                                                             |
| `make testbed-export`                        | Exports the loaded test bed as a snapshot archive, `setup/volumes/snapshots/testbed-<reference>.tar`, once it matches the reference. Maintainers only |
| `make testbed-restore FILE=<archive or URL>` | Restores the test bed from a snapshot archive in a few minutes, then starts and checks it. `FORCE=1` restores an archive from another reference       |

### QA

| Target                                   | What it does                                                                                                                                                                                           |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `make eval`                              | Runs the case set, then writes the report. Takes `CASES`, `CATEGORY`, `INSTRUCTIONS`, `ALLOW_DRIFT`                                                                                                    |
| `make eval-compare A=<run> B=<run>`      | Compares two runs                                                                                                                                                                                      |
| `make eval-scorecard RUNS="<run> <run>"` | The scorecard across runs                                                                                                                                                                              |
| `make eval-bootstrap`                    | Drafts each case's expected result from the CSVs, derives it through Arranger, and verifies it where the two agree, writing into the case set. Takes `CASES`, `CATEGORY`. Maintainers only             |
| `make eval-verify FILE=<file>`           | Verifies from an earlier bootstrap file, such as one cases were refused from; a dry run unless `WRITE=1`. `make eval-approve` is its former name. Takes `AGREEING`, `CASES`, `WRITE`. Maintainers only |
| `make case-set-view`                     | Builds the filterable case set table shown on [Browse the case set](/documentation/cases-and-data/browse-the-case-set), from the CRE's `cases.jsonl`. Read-only; the output is git-ignored             |
| `make cre`                               | The CRE's terminal chat                                                                                                                                                                                |
| `make chat`                              | The fast-agent chat                                                                                                                                                                                    |

A run (`<run>`) is a run id, the folder name in `qa-results/`, or a path to a run folder. A bootstrap file (`<file>`) is a file name in the case set's `expectations/` folder, or a path.

### Services

| Target                  | What it does                                                                                                                                                                                                                                                                                                                 |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `make down`             | Stops every container. The loaded data stays in its Docker volume                                                                                                                                                                                                                                                            |
| `make start`            | Starts the test bed again on its loaded data, without reloading it, then runs `make testbed-check` (about a minute). Starts OpenSearch, Arranger, the MCP server and Stage one at a time, skipping the setup step and the loader, which would empty and reload the indices. If the data is gone, it says so: run `make demo` |
| `make restart`          | `make down`, then `make start`                                                                                                                                                                                                                                                                                               |
| `make status`           | Shows each service's status                                                                                                                                                                                                                                                                                                  |
| `make restart-arranger` | Restarts Arranger only. Safe on the test bed                                                                                                                                                                                                                                                                                 |
| `make rebuild`          | Rebuilds and restarts Stage only, for example after editing these pages. Safe on the test bed: Stage is not in the fingerprint                                                                                                                                                                                               |
| `make check-space`      | Shows Docker's disk use                                                                                                                                                                                                                                                                                                      |

### Not for the test bed

| Target       | Why not                                             |
| ------------ | --------------------------------------------------- |
| `make reset` | Deletes every container and volume: all loaded data |
| `make nuke`  | `make reset`, and deletes the images too            |

## Settings

**Where a setting goes matters.** Docker Compose reads the stack's settings from `.env`. Of the QA settings, the scripts read only four from `.env`: `TESTBED_DATA_DIR`, `CRE_DIR`, `CRE_REF` and `MCP_PORT`. Set every other QA setting on the command line, before or after the `make` target:

```bash
CHAT_MODEL=qwen3:14b make eval CASES=ans-tp53-mutation-records
```

### The test bed (in `.env`)

| Setting                   | Default                                                                   | What it does                                                                                                                                                                                                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TESTBED_DATA_DIR`        | none                                                                      | The test-data folder, one subfolder per dataset. Use an absolute path. Read by the loader, the fingerprint and the CSV cross-check. Leave it unset on a test bed restored from a snapshot: the fingerprint check then skips the CSVs                                                                  |
| `CRE_DIR`                 | unset: `apps/cre`                                                         | Your own clone of the CRE repository, used as it is: whatever branch it's on, edits included. Nothing is fetched or switched, so `CRE_REF` and `CRE_UPDATE` don't apply. For maintainers who edit the case set or the CRE. A relative path is from Prelude                                            |
| `CRE_REF`                 | `main`                                                                    | The CRE branch, tag or commit to run in `apps/cre`. A branch follows its latest commit, updated before each run; a tag or commit stays fixed. For a commit, use the full 40-character id (GitHub won't fetch by the short form). `.env.example` sets `feat/eval-harness`, the branch with the harness |
| `MCP_PORT`                | `3100`                                                                    | The MCP server's port on your computer                                                                                                                                                                                                                                                                |
| `ARRANGER_MCP_CATALOGUES` | every catalogue                                                           | The catalogues the MCP server is configured with. Changing it changes what the server accepts, so runs before and after don't compare                                                                                                                                                                 |
| `ARRANGER_MCP_IMAGE`      | the baseline build, `ghcr.io/overture-stack/arranger-mcp-server:2db0f9f5` | The MCP server image under test, used by `make start`. Set it to test another build; see [Testing an MCP server build](/documentation/comparing-changes/testing-an-mcp-server-build)                                                                                                                  |

`.env.example` lists the stack's other settings: the OpenSearch password, OpenSearch's memory, the MCP server's allowed hosts, signing key and log level, and Stage's display name. The defaults work for the test bed.

### Runs (command line)

| Setting        | Default | Used by                                 | What it does                                                                                                                                                                                                                                                                      |
| -------------- | ------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CASES`        | all     | `eval`, `eval-bootstrap`, `eval-verify` | Case ids, comma-separated. `id#n` keeps phrasing `n`, counting from 0                                                                                                                                                                                                             |
| `CATEGORY`     | all     | `eval`, `eval-bootstrap`                | `answerable`, `unanswerable`, `ambiguous`, `improper`, comma-separated                                                                                                                                                                                                            |
| `INSTRUCTIONS` | `on`    | `eval`                                  | `on` sends the CRE's instructions (`setup/chat/instructions.md`); `off` sends only the server's                                                                                                                                                                                   |
| `ALLOW_DRIFT`  | unset   | `eval`, `eval-bootstrap`                | `1` runs on a test bed that differs from its snapshot; the run records the test bed as it is (`qa-results/live-fingerprint-<time>.txt`). Not needed to test another MCP server build: with `ARRANGER_MCP_IMAGE` set, `make eval` accepts a difference in the server's image alone |
| `AGREEING`     | unset   | `eval-verify`                           | `1` verifies every case where Arranger and the CSVs agree                                                                                                                                                                                                                         |
| `WRITE`        | unset   | `eval-verify`                           | `1` writes the verifications; otherwise a dry run                                                                                                                                                                                                                                 |
| `CRE_UPDATE`   | unset   | every step that runs the CRE            | `0` keeps `apps/cre` where it is instead of updating it to `CRE_REF`. Not needed with `CRE_DIR`                                                                                                                                                                                   |

### The model (command line)

| Setting            | Default                | Used by               | What it does                                                                                         |
| ------------------ | ---------------------- | --------------------- | ---------------------------------------------------------------------------------------------------- |
| `CHAT_MODEL`       | `gemma4:e4b`           | `eval`, `cre`, `chat` | The model                                                                                            |
| `CHAT_MODEL_URL`   | local Ollama           | `eval`, `chat`        | An OpenAI-compatible endpoint. Only local Ollama is checked before a run                             |
| `CHAT_MODEL_KEY`   | none                   | `eval`, `chat`        | The endpoint's API key. Never commit it                                                              |
| `CHAT_MIN_CONTEXT` | `16384`                | `eval`, `cre`, `chat` | The context window, in tokens: the smallest accepted from Ollama, and the window the harness records |
| `CHAT_MAX_TOKENS`  | `8192`                 | `chat`                | The longest reply                                                                                    |
| `CHAT_REASONING`   | `none` on local Ollama | `chat`                | Sent as `reasoning_effort`: `low`, `medium` or `high` turns thinking on                              |
| `CHAT_TEMPERATURE` | `0`                    | `chat`                | Sampling temperature                                                                                 |
| `CRE_POLICY`       | `allow`                | `cre`                 | Before each tool call: `allow`, `ask` or `deny`. The server still confirms queries                   |
| `FAST_AGENT`       | found on `PATH`        | `chat`                | The fast-agent command                                                                               |

### Harness settings (command line)

Any setting of the harness that `make eval` doesn't set itself passes through. The ones you are most likely to use:

| Setting                                     | What it does                                                                                                                                                                                                                     |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EVAL_INCLUDE_HELD_OUT=on`                  | Runs the held-out cases too                                                                                                                                                                                                      |
| `EVAL_CATALOGUE_FILTER`                     | Runs only cases about these catalogues                                                                                                                                                                                           |
| `EVAL_REPEATS`                              | Runs each phrasing this many times (default 1)                                                                                                                                                                                   |
| `EVAL_HARDWARE_PROFILE`                     | The hardware profile the run stands for: `researcher-computer` or `gpu-server`. The scorecard checks the model's memory against its budget. See [Model evaluation](/documentation/comparing-changes/model-evaluation#candidates) |
| `EVAL_SYSTEM_PROMPT_PATH`                   | Another instructions file, instead of `setup/chat/instructions.md`                                                                                                                                                               |
| `EVAL_EXPECTATIONS_DIR`                     | Where `eval-bootstrap` writes, instead of the case set's `expectations/`                                                                                                                                                         |
| `LLM_REASONING_EFFORT`                      | Sent as `reasoning_effort`; `none` turns thinking off. Unset by default                                                                                                                                                          |
| `LLM_SERVING_ENGINE`, `LLM_SERVING_VERSION` | The serving stack, when it isn't Ollama                                                                                                                                                                                          |

Every harness setting, with its default, is in the harness's [`.env.schema`](https://github.com/overture-stack/conversational-research-environment/blob/feat/eval-harness/apps/mcp-cli/.env.schema).

### The fingerprint (command line)

| Setting        | Default                 | What it does |
| -------------- | ----------------------- | ------------ |
| `ES_URL`       | `http://localhost:9200` | OpenSearch   |
| `ARRANGER_URL` | `http://localhost:5050` | Arranger     |
