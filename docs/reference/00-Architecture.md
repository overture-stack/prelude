# Architecture

The parts of the test bed, what each QA step talks to, the path one question takes, and which repository each part lives in.

```mermaid
flowchart LR
    data["Test data CSVs<br/>(TESTBED_DATA_DIR)"] --> loader["Loader<br/>(conductor-cli)"]
    loader --> os[("OpenSearch")]
    os --> arranger["Arranger<br/>search API"]
    arranger --> stage["Stage<br/>portal"]
    arranger --> mcp["Arranger<br/>MCP server"]
    mcp --> harness["eval harness<br/>(make eval)"]
    mcp --> cre["CRE terminal chat<br/>(make cre)"]
    mcp --> fa["fast-agent<br/>(make chat)"]
    ollama["Ollama<br/>(the model)"] --> harness
    ollama --> cre
    ollama --> fa
```

## The parts

| Part                                                                | Runs in                                     | Role                                                                                               | Port         |
| ------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------ |
| **OpenSearch**                                                      | Docker                                      | Holds the data, one index per catalogue                                                            | 9200         |
| **Setup**                                                           | Docker, then exits                          | Rebuilds the indices, loads the `donor` records, checks each service                               |              |
| **Loader** (`conductor-cli`)                                        | Docker, then exits                          | Loads each table's CSVs into OpenSearch and checks the record counts                               |              |
| **[Arranger](https://docs.overture.bio/develop/Arranger/overview)** | Docker                                      | The search API: GraphQL queries, and introspection endpoints that describe each catalogue's fields | 5050         |
| **Arranger MCP server**                                             | Docker                                      | Exposes Arranger to language models through the Model Context Protocol (MCP), at `/mcp`            | 3100         |
| **[Stage](https://docs.overture.bio/develop/Stage/overview)**       | Docker                                      | The portal: data tables, and these pages                                                           | 3000 or 3001 |
| **The CRE**                                                         | Your computer, from `apps/cre`              | The project's chat app. Its engine (`mcp-host-core` and `mcp-client`) runs the model's tool loop   |              |
| **eval harness**                                                    | Your computer, from `apps/cre/apps/mcp-cli` | Runs the case set through the CRE's engine, and scores it                                          |              |
| **Ollama**                                                          | Your computer, outside Docker               | Serves the model                                                                                   | 11434        |
| **fast-agent**                                                      | Your computer                               | A third-party chat app, for comparison                                                             |              |

Every Docker port is bound to `127.0.0.1` only. The test bed runs no PostgreSQL.

The MCP server is the published Arranger image `arranger-mcp-server:2db0f9f5`. It speaks MCP protocol revision `2026-07-28` over Streamable HTTP, and offers five tools:

| Tool                   | What it does                                                               |
| ---------------------- | -------------------------------------------------------------------------- |
| `list_catalogues`      | Lists the catalogues                                                       |
| `get_catalogue_fields` | Lists one catalogue's fields, their types and the operators each accepts   |
| `get_sqon_schema`      | Returns the filter language (SQON), for hand-written filters               |
| `build_sqon`           | Builds a valid filter from field, operator and value clauses. Runs nothing |
| `execute_query`        | Runs a filtered query on a catalogue, after the user confirms it           |

The server's own documentation is in the [Arranger repository](https://github.com/overture-stack/arranger/tree/main/apps/mcp-server).

## What each step talks to

| Step                                                 | Talks to                                                                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `make demo`                                          | Docker: builds Stage, then the setup and loader containers fill OpenSearch, then Arranger, the MCP server and Stage start |
| `make testbed-check`                                 | OpenSearch, Arranger, Docker (for the image digests), and the files in `data/tables/` and `TESTBED_DATA_DIR`              |
| `make eval`                                          | GitHub (to update `apps/cre`), the fingerprint check, the MCP server and Ollama                                           |
| `make eval-bootstrap`                                | GitHub, the fingerprint check, the MCP server (no model), and the CSVs in `TESTBED_DATA_DIR`                              |
| `make eval-verify`, `eval-compare`, `eval-scorecard` | GitHub, then files only: the case set, or the runs in `qa-results/`                                                       |
| `make cre`, `make chat`                              | The MCP server and Ollama (`make cre` also GitHub)                                                                        |
| The portal                                           | Stage, which calls Arranger                                                                                               |

Every step that runs the CRE first moves `apps/cre` to the latest `CRE_REF` from GitHub, unless `CRE_UPDATE=0` or `apps/cre` has local changes. Without a connection to GitHub, it uses the CRE already there. With `CRE_DIR` set, it uses that clone of the CRE instead, as it is, and never moves it.

## One question, step by step

What happens when the harness runs one phrasing, "How many mutation records are there for TP53?":

1. The harness starts a fresh copy of the CRE's engine and connects it to the MCP server.
2. It sends the model the CRE's instructions (unless `INSTRUCTIONS=off`), the server's instructions and tool definitions, and the question.
3. The model calls `list_catalogues`, then `get_catalogue_fields` for `mutation`, to learn the field names.
4. It calls `build_sqon` with a clause such as "`data.hugo_symbol` is `TP53`", and gets back a filter.
5. It calls `execute_query` with that filter. The server asks for confirmation; the harness answers in code, as the case says.
6. Arranger runs the query on OpenSearch, and the result comes back: a total of 33.
7. The model writes its answer.
8. The harness scores the run from what happened, not from the answer's wording: the tools called, in order, and the last query's result against the expected one.

## Where each part lives

QA spans three repositories, all driven from the `make` targets in this repository's `demo/qaTestbed` branch.

| Repository                                                                                                                                                                            | What it holds for QA                                                                                                                                                                                                                                                                                                               | When you go there                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **Prelude**, this repository (branch `demo/qaTestbed`)                                                                                                                                | The test bed itself: loading the test data, the fingerprint check, the `make` commands, and every run's results in `qa-results/`                                                                                                                                                                                                   | Always: everything in these pages runs from here                 |
| **CRE** ([conversational-research-environment](https://github.com/overture-stack/conversational-research-environment/tree/feat/eval-harness/apps/mcp-cli)), checked out in `apps/cre` | The **eval harness** (`apps/mcp-cli`): the program that asks the questions and scores the answers. The **case set** ([`apps/mcp-cli/eval/case-set/`](https://github.com/overture-stack/conversational-research-environment/blob/feat/eval-harness/apps/mcp-cli/eval/case-set/README.md)): the questions and their expected answers | To add or change questions, or to change how runs are scored     |
| **Arranger** ([arranger](https://github.com/overture-stack/arranger/tree/main/apps/mcp-server))                                                                                       | The **Arranger MCP server** being tested, with its own contract tests. The [MCP Server Platform Testing plan](https://github.com/overture-stack/arranger/blob/main/.dev/docs/mcp-platform-testing.md): what each score means, the case format and what each run records                                                            | To look up a definition, or when a QA finding needs a server fix |

The harness is on the CRE's `feat/eval-harness` branch until its pull request merges; these pages link to that branch.
