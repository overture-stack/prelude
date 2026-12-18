# Setting up

This page takes you from nothing to a running test bed that matches the reference. Restoring a snapshot of the test bed takes a few minutes; loading it from the CSVs takes about an hour.

## Prerequisites

| Tool                                                              | What it's for                                                                                                             |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [Docker](https://docs.docker.com/get-docker/), Engine 28 or later | Runs the stack. The pre-deployment check warns below 8 CPUs, 8 GB of memory or 64 GB of disk for Docker                   |
| [Node.js](https://nodejs.org/) 24 or later                        | Runs the CRE and the eval harness. If your default `node` is older, the scripts use the newest version installed with nvm |
| [uv](https://docs.astral.sh/uv/)                                  | Runs the case set's CSV cross-check, and installs fast-agent                                                              |
| [Ollama](https://ollama.com/)                                     | Serves the language model locally                                                                                         |

A computer with 16 GB of memory or more runs the default model, `gemma4:e4b`, which uses about 3 GB.

## 1. Get the repository

```bash
git clone -b demo/qaTestbed https://github.com/overture-stack/prelude.git
cd prelude
git submodule update --init apps/cre
```

This fetches the CRE (`apps/cre`), which holds the eval harness and the case set. The repository's other submodule, `apps/arranger`, is Arranger's source; you only need it to [test an MCP server build](/documentation/comparing-changes/testing-an-mcp-server-build).

## 2. Get the test data

The Drug Discovery test data is not in this repository. **Ask the QA maintainer for a copy**, in one of two forms:

- **A snapshot archive,** `testbed-<reference>.tar` (about 5 GB) and its `.sha256`. It restores in a few minutes, and is all you need to run QA.
- **The CSV folder.** It loads in about an hour. Maintainers need it, since deriving expected results reads the CSVs.

The CSV folder has five subfolders, named exactly:

- `Mutations`
- `mRNA expression`
- `Differential expression`
- `Protein Abundance`
- `Protein-protein interactions`

Put it anywhere outside this repository. Don't rename or edit any file in it: the fingerprint checks every file's contents.

## 3. Configure the settings file

```bash
cp .env.example .env
```

With the CSV folder, set `TESTBED_DATA_DIR` in `.env` (remove the leading `#`) to its absolute path:

```bash
TESTBED_DATA_DIR=/path/to/the/test-data-folder
```

`.env.example` also sets `CRE_REF=feat/eval-harness`, the CRE branch that holds the harness. Leave it as it is.

If you'll edit the case set or the CRE and already have a clone of the CRE repository, set `CRE_DIR` to it in `.env` instead. The `make` targets then use your clone as it is, and you don't need `apps/cre`.

## 4. Start the stack

With a snapshot archive:

```bash
make testbed-restore FILE=/path/to/testbed-c4c8ffd1.tar
```

It checks Docker, restores every index from the archive, starts the rest of the stack and checks it against the reference. The first time, building Stage adds a few minutes.

With the CSV folder:

```bash
make demo
```

What to expect:

1. It checks Docker and writes the MCP server's signing key to `.env`.
2. It builds the Stage image, which takes a few minutes.
3. It empties every index, then loads each table and checks its record count against the files. A count that doesn't match stops the load with an error.
4. The load takes about an hour, most of it the 13.7 million STRING rows.

When it finishes, the portal is at **http://localhost:3000** (3001 if port 3000 is taken), and these pages are under **Documentation**.

## 5. Start Ollama

Quit the Ollama app first: it runs its own server with a smaller context window. Then start Ollama's server in a terminal of its own, and leave it running:

```bash
OLLAMA_CONTEXT_LENGTH=16384 ollama serve
```

In a second terminal, download the default model (once):

```bash
ollama pull gemma4:e4b
```

The context window must be at least 16,384 tokens. The MCP server's tool descriptions and instructions take about 3,750 tokens in every request, so Ollama's default 4,096-token window leaves no room for the question, the field lists or the answer.

## 6. Check the test bed matches the reference

```bash
make testbed-check
```

Expect:

```
✓ Test bed matches the snapshot (142 facts)
```

If it lists differences instead, your test bed differs from the reference: the expected answers may not apply to it, so `make eval` won't run, and its results wouldn't compare with other people's. [Troubleshooting](/documentation/reference/troubleshooting#the-test-bed-has-drifted) lists the usual causes.

## Stopping and starting

- `make down` stops the test bed. The loaded data stays in a Docker volume.
- `make start` starts it again on that data, without reloading, and checks it against the reference. It takes about a minute.
- `make demo` rebuilds it from scratch, reloading every table (about an hour). You only need it the first time, or if `make start` says the data is gone (for example after `make reset`).
