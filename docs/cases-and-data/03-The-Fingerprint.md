# The fingerprint

The fingerprint records the running test bed, so every QA machine can confirm it's testing the same thing. `make eval` and `make eval-bootstrap` check against the saved reference, `setup/testbed/snapshot.txt`, and stop on any difference.

| Command                    | What it does                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `make testbed-fingerprint` | Prints the current fingerprint and writes it to `setup/testbed/current.txt`                                         |
| `make testbed-check`       | Compares it with the reference and lists every difference                                                           |
| `make testbed-snapshot`    | Saves it as the new reference, after [Changing the data](/documentation/cases-and-data/test-data#changing-the-data) |

An excerpt of the snapshot file:

```text
testbed-data/Mutations/acc.MutationFrequency.Dec2026.csv = 0a2079b36c2c8a16
config/mutation/base.json = 5a6a138606578ae4
index/mutation-index/count = 810457
index/mutation-index/mapping = 9046d6a7cdffcb8e
introspection/mutation = 41f08215d8e46615
image/arranger-mcp = ghcr.io/overture-stack/arranger-mcp-server@sha256:e5681e8aa957…
```

The full file, `setup/testbed/snapshot.txt`, can be [found on GitHub here](https://github.com/overture-stack/prelude/blob/demo/qaTestbed/setup/testbed/snapshot.txt).

Each line is a data file, a catalogue's configuration, an index's record count or mapping, what Arranger reports about the catalogue, or a container's image. Stage sits outside the fingerprint, so rebuilding it is always safe.
