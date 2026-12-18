# The test data

## What the test bed holds

The test data comprises five catalogues derived from public sources and refined by the OICR Drug Discovery team:

| Catalogue                 | Records    | Source                                                          |
| ------------------------- | ---------- | --------------------------------------------------------------- |
| `expression`              | 648,281    | mRNA expression, cBioPortal, 32 cancer types                    |
| `mutation`                | 810,457    | Mutation and copy-number frequency, cBioPortal, 32 cancer types |
| `differential_expression` | 1,395,180  | Tumour against normal, TCGA, 23 cancer types                    |
| `protein_abundance`       | 503,346    | Normal tissues, PaxDb, 53 tissues                               |
| `protein`                 | 13,715,404 | Protein-protein interactions, STRING v12                        |

The sixth catalogue, `donor`, holds 373 synthetic ICGC ARGO clinical test records.

## How the data loads

`make demo` builds the test bed from scratch every time:

1. **The setup container** rebuilds every OpenSearch index, empty, from its mapping file, `configs/opensearch/<name>-mapping.json`. It also loads the `donor` records from `data/tables/argo_clinical/`.
2. **The loader** (the `conductor-cli` container) loads each table listed in `DATA_TABLES`, in `docker-compose.yml`, straight into OpenSearch, which is where Arranger reads it. It keeps running for about an hour after `make demo` returns, and is done when `docker ps` no longer lists `conductor-cli`.
3. **Each table's record count is checked** against the rows in its files.

## Changing the data

Any change to the data, a mapping, a catalogue's configuration or a container image makes a new test bed, so it's a maintainer's job, done once, in this order:

1. **Make the change.**
2. **Reload:** run `make demo`, then wait for the loader to finish.
3. **Check:** `make testbed-check` should list only the differences you expect (see [The fingerprint](/documentation/cases-and-data/the-fingerprint)).
4. **Save the new reference:** `make testbed-snapshot` writes it to `setup/testbed/snapshot.txt`.
5. **Derive and verify the expected results again:** `make eval-bootstrap`, as [When the data changes](/documentation/cases-and-data/the-case-set#when-the-data-changes) describes.
6. **Commit `setup/testbed/snapshot.txt`** in Prelude, with any mapping or configuration you changed.
7. **Share the new test bed:** `make testbed-export`, then pass the archive to everyone who runs QA.

Every run records the reference's hash in its manifest.

### Adding a table

For the MCP server and the harness, a new table needs:

| Add                                    | Where                                                               |
| -------------------------------------- | ------------------------------------------------------------------- |
| An index mapping                       | `configs/opensearch/<name>-mapping.json`                            |
| An Arranger catalogue                  | `configs/arranger/<name>/`, as the existing catalogues are laid out |
| The data and a loader line             | A `<name>\|<path>` line in `DATA_TABLES`                            |
| The catalogue in the MCP server's list | `ARRANGER_MCP_CATALOGUES` in `.env`                                 |

To show the table in the Stage portal too, Stage's source needs changes as well however the harness only needs the four above.

## Sharing the test bed as a snapshot

Loading from the CSVs takes about an hour; restoring a snapshot of the loaded test bed takes a few minutes and needs no CSVs.

| Command                                      | What it does                                                                                                                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `make testbed-export`                        | Checks the test bed against its reference, then writes `setup/volumes/snapshots/testbed-<reference>.tar` (about 5 GB) and a `.sha256` beside it. Takes about three minutes |
| `make testbed-restore FILE=<archive or URL>` | Replaces every index with the archive's, starts the rest of the test bed and checks it against the reference. Refuses an archive from another reference unless `FORCE=1`   |

Without the CSVs, `make testbed-check` compares everything the test bed serves and skips the CSV files' lines, saying so. Deriving expected results still needs the CSVs, so maintainers load from them.

For now, archives stay on the maintainer's machine and are shared by hand.
