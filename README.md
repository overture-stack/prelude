# Overture Arranger MCP - Demo & Development Environment

This repository is the central demo environment for building conversational AI capabilities for Overture-based cancer genomics platforms.

<p align="center">
   <img src="https://github.com/user-attachments/assets/32c5c20e-e786-4a2a-9e15-5aca3effe7a0" alt="Portal Preview" width="800">
</p>

## Project Aims

1. **Conversational data discovery** - expose Overture's GraphQL search API through the Model Context Protocol, enabling natural language queries across any Overture deployment
2. **Pathway discovery** - integrate curated gene sets (MSigDB, 50,000+) for conversational pathway analysis alongside genomics data
3. **Local LLM support** - orchestrate MCP servers with local models (LM Studio, Ollama) for privacy-preserving, institutionally deployable workflows
4. **Interactive analysis & visualization** - LLM-generated code execution in sandboxed environments
5. **Federated discovery** - unified queries across distributed Overture instances and external repositories
6. **Platform extensibility** - MCP Integration Cookbook, workshop series, and Overture MCP Registry

## This Demo Environment

This branch (`demo/qaTestbed`) is the **QA test bed** for the Arranger MCP server: the Drug Discovery test data, loaded in full, frozen and fingerprinted so test runs can be compared. The data is not in this repository. Point `TESTBED_DATA_DIR` in `.env` at the folder holding it, one subfolder per dataset, and `make demo` loads it.

| Catalogue                     | Data folder                    | Records    | Source                            |
| ----------------------------- | ------------------------------ | ---------- | --------------------------------- |
| **`expression`**              | `mRNA expression`              | 648,281    | cBioPortal, 32 cancer types       |
| **`mutation`**                | `Mutations`                    | 810,457    | cBioPortal, 32 cancer types       |
| **`differential_expression`** | `Differential expression`      | 1,395,180  | TCGA tumour vs normal, 23 types   |
| **`protein_abundance`**       | `Protein Abundance`            | 503,346    | PaxDb, 53 normal tissues          |
| **`protein`**                 | `Protein-protein interactions` | 13,715,404 | STRING v12                        |

One catalogue comes from this repository: the ICGC-ARGO clinical `donor` catalogue (373 donors). The test bed has no `correlation` catalogue, and no `fixture` catalogue (Prelude's earlier QA questions, in `data/fixtures/`; the CRE's case set replaced them).

Tables load straight into OpenSearch with conductor's `upload-es`; Arranger reads only OpenSearch, so the demo profile runs no PostgreSQL. Each `make demo` empties the indices first and checks every table's record count after loading. A full load takes about an hour, most of it STRING. After a `make down`, `make start` brings the test bed back on its loaded data in about a minute, without reloading, and checks it against the reference. `make testbed-export` packs the loaded test bed as an OpenSearch snapshot archive (about 5 GB), and `make testbed-restore FILE=<archive>` restores it on another machine in a few minutes, without the CSVs.

**Checking the test bed.** `make testbed-snapshot` saves a fingerprint of what is loaded (data files, index counts and mappings, catalogue configs, Arranger introspection, images); `make testbed-check` compares the running stack against it before a test run and lists anything that changed.

These catalogues are the primary validation environment for **Aim 1** - demonstrating conversational data discovery through the Overture Arranger MCP Server.

## Running the Demo

Clone the repository and start the full stack:

```bash
git clone -b demo/qaTestbed https://github.com/overture-stack/prelude.git
cd prelude
git submodule update --init apps/cre
make demo
```

The portal will be available at **http://localhost:3000** once deployment completes.

> **Note:** `apps/arranger/` is a git submodule vendoring the [Overture Arranger](https://github.com/overture-stack/arranger) source at a pinned commit, kept for reference and documentation — the demo's search API and MCP server run from the published images in `docker-compose.yml`, not from this checkout. Fetch it only to build an MCP server image that isn't published yet: `git submodule update --init apps/arranger` (see "Testing an MCP server build", `docs/comparing-changes/00-Testing-An-MCP-Server-Build.md`).

<details>
<summary><strong>What this command does</strong></summary>

1. Runs system checks (Docker version, available resources) and writes the MCP server's confirmation signing key to `.env`
2. Builds the Stage frontend image
3. Starts all services via Docker Compose
4. Creates OpenSearch indices from the pre-configured mappings
5. Loads the sample catalogues into OpenSearch
6. Starts Arranger (search API), the Arranger MCP server, and Stage (portal UI)

When deployment completes, open the portal yourself at **http://localhost:3000** (the stack does not launch a browser for you).

</details>

## Services

Once running, the following long-lived containers are active (all ports bound to `127.0.0.1` only):

| Container      | Port   | Role                                                   |
| -------------- | ------ | ------------------------------------------------------ |
| `stage`        | 3000\* | Portal frontend                                        |
| `arranger`     | 5050   | Search API (GraphQL + introspection endpoints)         |
| `arranger-mcp` | 3100   | MCP server — connect an LLM host at `/mcp`             |
| `opensearch`   | 9200   | Search engine                                          |

\* Stage falls back to `3001` if `3000` is already in use. The `setup` and `conductor-cli` containers also run during startup, then exit once data is loaded.

```bash
docker ps
```

## QA on this branch

This branch is for QA: running the CRE's eval harness against the frozen test bed, reading its reports, and maintaining the case set and the test data. The documentation in [`docs/`](docs/) covers QA only, and the portal shows it under **Documentation** (http://localhost:3000/documentation).

- **Get started:** [The QA test bed](docs/get-started/00-The-QA-Test-Bed.md), [Setting up](docs/get-started/01-Set-Up.md)
- **Run QA:** [Running the harness](docs/run-qa/00-Run-The-Harness.md) (`make eval`), [Reading the results](docs/run-qa/01-Read-The-Results.md), [Chat smoke checks](docs/run-qa/02-Chat-Smoke-Checks.md) (`make cre`, `make chat`)
- **Comparing changes:** [Testing an MCP server build](docs/comparing-changes/00-Testing-An-MCP-Server-Build.md), [Testing a CRE change](docs/comparing-changes/01-Testing-A-CRE-Change.md), [Model evaluation](docs/comparing-changes/02-Model-Evaluation.md)
- **Cases and data:** [The case set](docs/cases-and-data/00-The-Case-Set.md) (including editing it), [Browse the case set](docs/cases-and-data/01-Browse-The-Case-Set.md), [The test data](docs/cases-and-data/02-Test-Data.md), [The fingerprint](docs/cases-and-data/03-The-Fingerprint.md)
- **Reference:** [Architecture](docs/reference/00-Architecture.md), [Settings and make targets](docs/reference/01-Settings-And-Make-Targets.md), [Troubleshooting](docs/reference/02-Troubleshooting.md)

Links between these pages point to the portal, so read them there once the stack is running.

## Stopping and Resetting

Stop all containers:

```bash
make down
```

Stop and wipe all data (full reset):

```bash
make reset
```

## Documentation

Full documentation is available in the [`docs/`](docs/) directory and rendered in the portal UI once running.

## Support

|                 |                                                                                                                                  |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Questions**   | [community support channels](https://docs.overture.bio/community/support) or [contact@overture.bio](mailto:contact@overture.bio) |
| **Bug reports** | [GitHub Issues](https://github.com/overture-stack/prelude/issues)                                                                |
