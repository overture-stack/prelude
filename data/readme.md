# Data Folder

This folder holds the data files used by the platform.

## Layout

| Path         | Contents                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------- |
| `tables/argo_clinical/` | The ARGO clinical test records behind the `donor` catalogue (loaded by the setup step) |
| `testbed/`   | Empty: the default mount point for the QA test data. Set `TESTBED_DATA_DIR` in `.env` to the folder holding it; the data is never copied into this repository |
| `fixtures/`  | Prelude's earlier QA question format and its build scripts; not loaded on the QA test bed (the CRE case set replaced it) |

On the QA test bed, the Drug Discovery tables load from `TESTBED_DATA_DIR` as listed in the
`DATA_TABLES` variable of the `conductor-cli` service in `docker-compose.yml`. To add a table,
see "Adding a table" in `docs/cases-and-data/02-Test-Data.md`.

Below are guidelines for optimal data management:

## File Format

- Include headers in your CSV files for clear column identification your
  elasticsearch index mapping should match these field names

## Data Security

- If storing sensitive data, add your data files to `.gitignore` before
  committing to GitHub
- If pushing data files to github review them for any personally identifiable
  information (PII) before committing

## Dataset Size

- Use representative sample datasets of approximately 500 records for
  development and testing
- No strict minimum or maximum size limits exist beyond Docker and Elasticsearch
  resource constraints
