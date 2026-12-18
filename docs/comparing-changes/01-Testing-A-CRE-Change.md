# Testing a CRE change

To score a change to the CRE, such as its instructions or how it handles context, run the case set on it and compare it with a run on the baseline CRE. The CRE sits outside the test bed, so the check passes as usual. Each run records the CRE commit it ran from (the report's Harness line), the host engine and the CRE's instructions.

1. **Point Prelude at the change:**
   - Your own clone, pushed or not: set `CRE_DIR` in `.env`. `make eval` runs it as it is.
   - A pushed branch: set `CRE_REF=<branch>` in `.env`. `make eval` moves `apps/cre` to it.
   - Only the instructions: point `EVAL_SYSTEM_PROMPT_PATH` at another instructions file.
2. **Run the case set:** `make eval`.
3. **Compare** with a run on the baseline CRE: `make eval-compare A=<baseline run> B=<this run>`. Only the host should differ.
4. **Go back:** switch your clone back to the baseline, or restore `CRE_REF`.

The harness lives in the CRE repository too, so a different CRE commit can bring different scoring. If the two reports' Harness lines differ, a score difference may come from the scoring.

**Hold the CRE still for runs you'll compare.** With `CRE_DIR`, check out the baseline commit in your clone for the baseline run. With `CRE_REF`, a branch name moves to its latest commit on every `make eval`, so pin a full 40-character commit id instead, from GitHub or `git rev-parse <short id>`:

```bash
CRE_REF=cbf844680fdab8cadde9969b702832a9335b4a69
```
