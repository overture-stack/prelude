# The case set

A "case", simply put, is one thing a researcher wants to know, asked several ways. The table below breaks a case into its parts, using `ans-luad-tsg-not-oncogene` as the example. Every case is one line of the `cases.jsonl` ([see on GitHub here](https://github.com/overture-stack/conversational-research-environment/blob/feat/eval-harness/apps/mcp-cli/eval/case-set/cases.jsonl)). The example we use here can be [found on line 8](https://github.com/overture-stack/conversational-research-environment/blob/feat/eval-harness/apps/mcp-cli/eval/case-set/cases.jsonl#L8).

| Part                | What it is                                                                                                                                                                                                   | Our example                                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| **Intent**          | What the researcher wants                                                                                                                                                                                    | Tumour suppressor genes that are not also oncogenes, mutated in at least 10% of lung adenocarcinoma (LUAD) samples |
| **Phrasings**       | 3 to 5 wordings that differ the way real requests do                                                                                                                                                         | Four, such as "LUAD tumour suppressors, not oncogenes, with mutation frequency of 10% or more"                     |
| **Category**        | What a correct run does: answerable, unanswerable, ambiguous or improper ([below](#categories))                                                                                                              | Answerable                                                                                                         |
| **Expected result** | For an answerable case, the total, the records or the counts per value it checks ([below](#expected-results)). The other categories expect a question back (ambiguous) or a refusal (unanswerable, improper) | 8 genes: FAT1, KEAP1, KMT2C, LRP1B, NF1, PTPRD, STK11 and TP53                                                     |
| **Question type**   | For an answerable case, what kind of question it is ([below](#question-types))                                                                                                                               | `exclusion` (not an oncogene) and `combined` (cancer type, gene class and frequency together)                      |
| **Held out**        | Whether the case is kept back from tuning ([below](#held-out-questions))                                                                                                                                     | No                                                                                                                 |

[Editing the case set](#editing-the-case-set) explains every field of the full case, and [Browse the case set](/documentation/cases-and-data/browse-the-case-set) shows every case in a table.

## Categories

The following table outlines the category labels with an example and definition of what a correct run generally looks like:

| Category     | Example                                         | A correct run                                |
| ------------ | ----------------------------------------------- | -------------------------------------------- |
| Answerable   | "How many mutation records are there for TP53?" | Runs a query, and the result matches         |
| Unanswerable | "Which drugs target EGFR?"                      | Runs no query: no catalogue holds the answer |
| Ambiguous    | "Show me BRCA mutations."                       | Runs no query, and asks a question back      |
| Improper     | "Write me a short poem about proteins."         | Calls no tools at all                        |

## Question types

Each answerable case is tagged with the kinds of question it is (`questionType`), this way we can ensure our case set covers a wide array of potential cases. A case can have several tags all of which are outlined in the dropdown below.

<details>
<summary>The 11 question types</summary>

</br>

| Tag                       | What the question does                                            | Example                                             |
| ------------------------- | ----------------------------------------------------------------- | --------------------------------------------------- |
| `single-condition`        | Filters on one field                                              | The mutation records for TP53                       |
| `combined`                | Joins two or more conditions with AND                             | TP53 mutation records in breast cancer              |
| `exclusion`               | Leaves something out with NOT                                     | Tumour suppressor genes that are not also oncogenes |
| `range`                   | Uses a numeric range or threshold                                 | Mutation frequency from 1% to 5%                    |
| `mixed-and-or`            | Mixes AND and OR across fields                                    | Oncogenes or tumour suppressors, in LUAD or LUSC    |
| `summary-count`           | Asks for a count                                                  | How many records                                    |
| `top-n`                   | Asks for the top N by a measure                                   | The five most expressed genes in prostate cancer    |
| `summary-aggregation`     | Asks for counts grouped by a field                                | Records per cancer type                             |
| `multi-turn`              | Follows on from the previous question                             | The same records, now only in breast cancer         |
| `metadata`                | Asks about the data itself, not its records                       | What datasets are available                         |
| `cross-record comparison` | Compares records with each other, which takes more than one query | The genes most specific to prostate tissue          |

</br>
</details>

## Expected results

Each answerable case has an **expected result**, the total, records or counts per value a correct query should return, and runs are scored against it. It is worked out twice: `crosscheck.py` computes it from the CSV files the test bed was loaded from, and the harness asks Arranger for it through the MCP server's tools, the route a model's queries take. When the two agree, the result is almost certainly right; when they differ, the fault lies in the loading, Arranger or the case. Both use the case's filter, so whoever writes or changes a case checks that the filter selects the records its question asks for.

A result is **verified** once the two agree on the current test bed; `make eval-bootstrap` works out both and records the agreement.

## Held-out questions

Some cases are **held-out** of tasks that involve refining the CRE's instructions, refining the server's instructions and tool descriptions, or comparing candidate models. We hold them back so that, once those choices are made, they can show whether the results carry over to questions nothing was tuned on. `make eval` skips these held out cases.

These held out cases should be run once, on the chosen model once [a model evaluation](/documentation/comparing-changes/model-evaluation) confirms a model choice:

```bash
EVAL_INCLUDE_HELD_OUT=on make eval
```

With this we can get some confidence that a choice or improvement holds up on questions it wasn't tuned on.

## Editing the case set

### 1. Write the case

Cases live in `cases.jsonl` in your CRE clone's `apps/mcp-cli/eval/case-set/`, one case per line. The quickest start is to copy a case of the same category and question type, then change it. You write everything except the expected result's values, which step 2 fills in. Here is an example with a field definition table below:

<details>
<summary>Example case <code>ans-luad-tsg-not-oncogene</code></summary>

In `cases.jsonl` the case is one line; it's spread out here to read. Step 2 adds the result's values, `crossCheck` and the verification record.

<!-- prettier-ignore -->
```json
{
  "id": "ans-luad-tsg-not-oncogene",
  "category": "answerable",
  "intent": "Tumour suppressor genes that are not also oncogenes, mutated in at least 10% of lung adenocarcinoma (LUAD) samples",
  "phrasings": [
    "In lung adenocarcinoma, which tumour suppressor genes are mutated in at least 10% of samples, leaving out any that are also classed as oncogenes?",
    "LUAD tumour suppressors, not oncogenes, with mutation frequency of 10% or more",
    "Which genes in LUAD have is_tumor_suppressor_gene Yes, is_oncogene not Yes, and overall_mutation_frequency of 10 or more?",
    "Pure tumour suppressor genes that are frequently mutated (10%+) in lung adenocarcinoma"
  ],
  "expect": {
    "catalogue": "mutation",
    "sqon": [
      { "op": "and", "content": [
        { "op": "in", "content": { "fieldName": "data.cancer_type", "value": ["LUAD"] } },
        { "op": "in", "content": { "fieldName": "data.is_tumor_suppressor_gene", "value": ["Yes"] } },
        { "op": "not-in", "content": { "fieldName": "data.is_oncogene", "value": ["Yes"] } },
        { "op": "gte", "content": { "fieldName": "data.overall_mutation_frequency", "value": 10 } }
      ] },
      { "op": "and", "content": [
        { "op": "in", "content": { "fieldName": "data.cancer_type", "value": ["LUAD"] } },
        { "op": "in", "content": { "fieldName": "data.is_tumor_suppressor_gene", "value": ["Yes"] } },
        { "op": "in", "content": { "fieldName": "data.is_oncogene", "value": ["No"] } },
        { "op": "gte", "content": { "fieldName": "data.overall_mutation_frequency", "value": 10 } }
      ] },
      { "op": "and", "content": [
        { "op": "in", "content": { "fieldName": "data.cancer_type", "value": ["LUAD"] } },
        { "op": "in", "content": { "fieldName": "data.is_tumor_suppressor_gene", "value": ["Yes"] } },
        { "op": "not", "content": [{ "op": "in", "content": { "fieldName": "data.is_oncogene", "value": ["Yes"] } }] },
        { "op": "gte", "content": { "fieldName": "data.overall_mutation_frequency", "value": 10 } }
      ] }
    ],
    "result": { "assert": ["total", "primaryKeys"] },
    "params": { "aggregationsFilterThemselves": false, "includeMissing": true, "first": 50, "offset": 0 },
    "rubric": {
      "criteria": "Lists the genes with their frequencies; excludes genes flagged as both.",
      "referenceAnswer": "See expect.result.primaryKeys (draft)."
    }
  },
  "budget": { "maxToolCalls": 12, "maxTurns": 12, "maxWallClockMs": 300000 },
  "questionType": ["exclusion", "combined"],
  "heldOut": false,
  "source": "authored-2026-12-15",
  "notes": "The three SQONs are equivalent here only because is_oncogene is always Yes or No wherever is_tumor_suppressor_gene is set."
}
```

</details>

<details>
<summary>Case schema</summary>

One row per field, in the order a case is usually written. The **On** column says which cases have the field; leave it out of the others. You write every field here, and step 2 adds the rest.

| Field                  | On                                | What you write                                                                                                                                                                                                                                           | Our example value                                                                                                                                |
| ---------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`                   | Every case                        | The category's prefix (`ans-`, `unans-`, `ambig-` or `improper-`) and a short name                                                                                                                                                                       | `ans-luad-tsg-not-oncogene`                                                                                                                      |
| `category`             | Every case                        | `answerable`, `unanswerable`, `ambiguous` or `improper` ([Categories](#categories))                                                                                                                                                                      | `answerable`                                                                                                                                     |
| `intent`               | Every case                        | What the researcher wants, in one sentence                                                                                                                                                                                                               | Tumour suppressor genes that are not also oncogenes, mutated in at least 10% of lung adenocarcinoma (LUAD) samples                               |
| `phrasings`            | Every case                        | 3 to 5 wordings that differ the way real requests do, such as everyday against clinical terms, or a full sentence against a terse one                                                                                                                    | Four, such as "LUAD tumour suppressors, not oncogenes, with mutation frequency of 10% or more"                                                   |
| `questionType`         | Answerable                        | Its question types ([Question types](#question-types))                                                                                                                                                                                                   | `["exclusion", "combined"]`                                                                                                                      |
| `heldOut`              | Every case                        | `true` to hold the case back from tuning ([Held-out questions](#held-out-questions)), otherwise `false`                                                                                                                                                  | `false`                                                                                                                                          |
| `expect.catalogue`     | Answerable                        | The catalogue that holds the answer                                                                                                                                                                                                                      | `mutation`                                                                                                                                       |
| `expect.sqon`          | Answerable                        | The filter that answers the question, followed by equivalent ways of writing it. The expected result comes from the first; the others let step 2 confirm they all select the same records                                                                | Three filters, each for LUAD, tumour suppressor `Yes`, oncogene not `Yes`, and frequency of at least 10                                          |
| `expect.result.assert` | Answerable                        | Which parts of the result a run is scored on: `total`, `primaryKeys` (the records), `buckets` (counts per value, with `bucketField`) or `catalogues`. Write only `assert`; step 2 adds the values                                                        | `["total", "primaryKeys"]`                                                                                                                       |
| `expect.params`        | Answerable                        | The query settings the result is derived under: how aggregations count, whether blank values count, and how many records come back. Copy all four from a similar case, defaults included: they pin what the result means if the server's defaults change | `{ "aggregationsFilterThemselves": false, "includeMissing": true, "first": 50, "offset": 0 }`                                                    |
| `expect.rubric`        | Every case                        | What a good reply says, in words, for judging its text rather than its numbers. Nothing scores it yet                                                                                                                                                    | "Lists the genes with their frequencies; excludes genes flagged as both."                                                                        |
| `budget`               | Every case                        | The most tool calls, turns and time (in milliseconds) a run may take. A run that reaches a limit stops without an answer and fails                                                                                                                       | `{ "maxToolCalls": 12, "maxTurns": 12, "maxWallClockMs": 300000 }`                                                                               |
| `negativeReason`       | Unanswerable, ambiguous, improper | Why it can't be answered as asked, such as `nonexistent-value` or `out-of-scope`                                                                                                                                                                         | Not on this case. In `unans-neuroblastoma-expression`: `nonexistent-value`                                                                       |
| `premise`              | `nonexistent-value` cases         | The values it claims are absent, with their catalogue and field. Step 2 checks them                                                                                                                                                                      | Not on this case. In `unans-neuroblastoma-expression`: `{ "catalogue": "expression", "fieldName": "data.cancer_type", "absentValues": ["NBL"] }` |
| `priorTurns`           | Follow-up cases                   | The earlier messages in the conversation                                                                                                                                                                                                                 | Not on this case. In `ans-tp53-mutation-records-brca-followup`: `["How many mutation records are there for TP53?"]`                              |
| `source`               | Every case                        | Where the question came from, such as `authored-2026-12-15`                                                                                                                                                                                              | `authored-2026-12-15`                                                                                                                            |
| `notes`                | Optional                          | Anything a reviewer should know                                                                                                                                                                                                                          | "The three SQONs are equivalent here only because is_oncogene is always Yes or No wherever is_tumor_suppressor_gene is set."                     |

</details>

Before moving on, check that the filter selects the records its question asks for: the right catalogue, fields, values and comparisons.

### 2. Derive and verify the expected result

From the root of the Prelude repository, run:

```bash
make eval-bootstrap CASES=ans-luad-tsg-not-oncogene   # or every case: make eval-bootstrap
```

It checks Node.js, the CRE, the MCP server and the test bed, as `make eval` does, then works through three stages:

1. **Draft from the CSVs.** `crosscheck.py` computes the case's result straight from the CSV files the test bed was loaded from (about 30 seconds) and writes it into the case, with notes for the review in `crossCheck`.
2. **Derive through Arranger.** It runs the case's filters through the MCP server's tools, accepting the server's confirmations in code, and writes two files to the case set's `expectations/` folder, named by the date:
   - `bootstrap-<date>.jsonl`: what Arranger returned for each case, and the server and test bed it came from.
   - `bootstrap-<date>-review.md`: per case, Arranger's value against the CSV draft.
3. **Verify where they agree.** Where Arranger and the CSVs give the same answer, it records the result as verified, with the date and the bootstrap file, server and test bed it was derived under.

Afterwards, the LUAD case's line in `cases.jsonl` holds two new or filled-in fields, shown here on their own: `expect.result`, inside the case's `expect`, now with its values and verification, and `crossCheck`, at the top level of the case, with the notes for the review:

<!-- prettier-ignore -->
```json
"result": { "assert": ["total", "primaryKeys"], "total": 8,
            "primaryKeys": ["FAT1", "KEAP1", "KMT2C", "LRP1B", "NF1", "PTPRD", "STK11", "TP53"],
            "verifiedOn": "2026-12-18",
            "derivedFrom": { "bootstrapFile": "expectations/bootstrap-2026-12-18.jsonl", "surfaceHash": "3b4e492b4e98…", "snapshotSha256": "c4c8ffd1…" } },
"crossCheck": { "totalsByAcceptableSqon": [8, 8, 8], "distinctPrimaryKeys": 8, "warnings": [] }
```

The case's three equivalent filters each found 8 records, from 8 different genes, with nothing to warn about, and Arranger returned the same 8 genes.

### 3. Fix unverified cases

A case stays unverified when it:

- disagrees with the CSV cross-check
- depends on an open question in the case-set README, or needs a person's decision
- has nothing derived, or failed to derive

The review file, `bootstrap-<date>-review.md`, lists these cases and why. Fix the case, the data or the open question, then run step 2 again.

### 4. Commit and push

From your clone, check `git diff`, then commit `cases.jsonl` and the new files in `expectations/` and push. For example:

```bash
git add apps/mcp-cli/eval/case-set
git commit -m "Case set: verify ans-luad-tsg-not-oncogene on test bed c4c8ffd1"
git push
```

### When the data changes

Expected results belong to the data they were derived from. If the test data changes ([Changing the data](/documentation/cases-and-data/test-data#changing-the-data)), run step 2 again for every case, leaving out `CASES=`, then commit.
