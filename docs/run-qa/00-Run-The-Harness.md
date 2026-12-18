# Running the harness

`make eval` runs the eval harness. It puts each question in the case set to the model, in every wording, through the CRE's engine and the Arranger MCP server: the same path a researcher's question takes. It scores each run from what the model did (whether its query returned the expected result, or, for a question it shouldn't answer, whether it declined or asked instead) and writes a report. Before it starts, it checks the test bed still matches the saved reference fingerprint.

```mermaid
flowchart LR
    start["make eval"] --> check{"Matches the<br/>reference?"}
    check -- "No" --> stop["Stops"]
    check -- "Yes" --> ask["Question to the model<br/>(CRE engine)"]
    ask --> mcp["MCP server<br/>tools"] --> data["Arranger<br/>test data"] --> score["Score"]
    score -. "next question<br/>or wording" .-> ask
    score --> report["Report"]
```

:::note Running on a changed test bed
If the test bed doesn't match the reference, `make eval` stops. One difference is allowed on its own: testing [another MCP server build](/documentation/comparing-changes/testing-an-mcp-server-build), set with `ARRANGER_MCP_IMAGE`, where only the server's image differs. That run goes ahead and records the build it used. For anything else, `make eval ALLOW_DRIFT=1` runs anyway and records the test bed as it actually is (`qa-results/live-fingerprint-<time>.txt`). Use it only for a change you're making on purpose, not to get past differences you didn't intend.
:::

## Running it

```bash
make eval
```

Before it runs anything, it checks that:

- Node.js 24 or later is installed
- the MCP server is up
- the test bed matches its reference fingerprint (the note above covers the exceptions)
- Ollama is serving the model with a big enough context window

If a check fails, it stops and says what to fix. Then it:

- updates `apps/cre` to the latest `CRE_REF` and rebuilds it if anything changed (a minute or two); if you've edited `apps/cre`, it runs your edits instead. With `CRE_DIR` set, it uses your own CRE clone as it is
- asks every question once per wording, about 100 runs (held-out questions are skipped)
- prints a one-line summary and where the report is:

```
✓ Done
  gemma4:e4b (ollama 0.40.13) · server arranger-mcp-server f1d0df216015 · test bed 6eb05e6f445e · ...
  Report: qa-results/<run id>/report.md
```

[Reading the results](/documentation/run-qa/read-the-results) explains the report.

## Options

### Running fewer cases

Filters cut a run down while you work on one problem. They combine: a run must match all of them.

```bash
# Every phrasing of one case
make eval CASES=ans-tp53-mutation-records

# One phrasing each of two cases; phrasings count from 0
make eval CASES='ans-tp53-mutation-records#2,improper-sign-off#0'

# Every case in some categories
make eval CATEGORY=unanswerable,ambiguous
```

Case ids are in the case set, [`cases.jsonl`](https://github.com/overture-stack/conversational-research-environment/blob/feat/eval-harness/apps/mcp-cli/eval/case-set/cases.jsonl). The categories are `answerable`, `unanswerable`, `ambiguous` and `improper`.

**Held-out cases are skipped.** A few cases are kept back so that nothing is tuned to them; they run only when a model choice is confirmed. See [The case set](/documentation/cases-and-data/the-case-set#held-out-questions).

### The CRE instructions, on and off

The CRE sends the model a short set of instructions (`setup/chat/instructions.md`) before the researcher's question. `INSTRUCTIONS` chooses whether a run sends them:

| Setting                     | What the model gets                                                      | Use it for                              |
| --------------------------- | ------------------------------------------------------------------------ | --------------------------------------- |
| `INSTRUCTIONS=on` (default) | The CRE's instructions, then the MCP server's own instructions and tools | The pilot's setup; the scorecard's runs |
| `INSTRUCTIONS=off`          | Only the MCP server's instructions and tools                             | The server as any MCP client sees it    |

```bash
make eval INSTRUCTIONS=off
```

A case that fails with `off` and passes with `on` points at what the server tells the model. The report and the run's manifest record the setting.

### Testing a change

To find out whether a change helped, run the case set before and after it, with everything else the same, then compare the two runs with `make eval-compare A=<before> B=<after>` (see [Comparing two runs](/documentation/run-qa/read-the-results#comparing-two-runs)).

Every run has five parts: the **server** (the MCP server's image), the **host** (the CRE's engine and its instructions), the **model**, the **case set** and the **test bed** (data, catalogue configuration and images). A difference between two runs that changed two parts can't be put down to either, so each kind of testing changes one part and holds the rest fixed:

| Testing                                  | What changes                                                               | What a difference means                                                                                             | Run with                                                                                                                                                                                                    |
| ---------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **An MCP server fix**                    | The server: before and after the fix                                       | The fix helped or hurt the server                                                                                   | `make eval` on the baseline; set `ARRANGER_MCP_IMAGE`, `make start`, `make eval`; then `make eval-compare`. See [Testing an MCP server build](/documentation/comparing-changes/testing-an-mcp-server-build) |
| **The server as any MCP client sees it** | The host: `INSTRUCTIONS=off` against `on`                                  | A case that fails with `off` and passes with `on` points at what the server tells the model                         | `make eval INSTRUCTIONS=off`                                                                                                                                                                                |
| **The CRE's instructions**               | The host: another instructions file                                        | The CRE's instructions helped or hurt                                                                               | `EVAL_SYSTEM_PROMPT_PATH=<file> make eval`                                                                                                                                                                  |
| **A CRE change**                         | The host: another CRE commit (your clone with `CRE_DIR`, or `CRE_REF`)     | The CRE change helped or hurt. Check the reports' Harness lines: the scoring code can move with the CRE commit      | `CRE_REF=<branch> make eval`, then `make eval-compare`. See [Testing a CRE change](/documentation/comparing-changes/testing-a-cre-change)                                                                   |
| **Candidate models**                     | The model: one run per model, on the same case set, held-out cases not run | The difference is the model's. Read with the [criteria](/documentation/comparing-changes/model-evaluation#criteria) | `CHAT_MODEL=<model> make eval`, then `make eval-scorecard`                                                                                                                                                  |
| **The case set's expected answers**      | The case set is under check, using a commercial model once                 | A case a strong model fails is checked first for a wrong expected answer                                            | `make eval` with `CHAT_MODEL_URL` and `CHAT_MODEL_KEY`                                                                                                                                                      |
| **Confirming a model choice**            | The case set adds the held-out cases, on the chosen model                  | The result wasn't tuned to the case set                                                                             | `EVAL_INCLUDE_HELD_OUT=on make eval`                                                                                                                                                                        |

## About a run

### How long a run takes

On a laptop with an Apple M4 Pro and `gemma4:e4b` on Ollama, a question took a median of about 22 seconds. A run that fails by repeating a call until the turn limit takes longer, up to 10 minutes. Allow about an hour for a full run.

The model is the slow part. Tool calls to the MCP server took about 0.1 seconds per question.

### Runs repeat exactly

The harness samples greedily: temperature 0 and a fixed seed. On Ollama, the same phrasing on the same setup gives the same run every time: 40 of 40 repeated runs matched exactly. So one run per phrasing is enough, and rerunning a phrasing doesn't give a second opinion. The variety comes from the different phrasings of each case.

:::note What greedy sampling means
A model writes its reply one word at a time (strictly, one token at a time). At each step it scores every possible next word. Normally it picks among the likely ones at random, so the same question can get different replies.

- **Temperature** sets how much randomness goes into that pick. At 0 the model always takes its top-scoring word. This is greedy sampling.
- **The seed** fixes the random-number generator, so any randomness left gives the same result every time.

With both set, the same question on the same setup gets the same reply, so a change in the results comes from a change you made, not from chance.
:::

### Void runs

A run is **void** when it ends for a reason outside the model's reasoning:

- an empty reply from the model
- an error from the model server
- the conversation outgrowing the context window
- a tool call that got no answer (network, timeout)
- a failed first turn, in a two-turn case

A void run is recorded with its reason, counted apart, and left out of every rate. Reaching the turn, tool-call or time limit is not void: that run counts as a failure.

Empty replies from `gemma4:e4b` cause most void runs. Since runs repeat exactly, a void phrasing is likely to be void again on the same setup. See [Troubleshooting](/documentation/reference/troubleshooting#empty-replies-and-void-runs).

### Where results go

Each run writes a folder `qa-results/<run id>/`, named by the time it started, such as `2026-12-16T16-45-46Z`:

| File                       | Holds                                                                                  |
| -------------------------- | -------------------------------------------------------------------------------------- |
| `report.md`, `report.json` | The report, for a person and as data                                                   |
| `summary.json`             | Every score, per case and for the run                                                  |
| `manifest.json`            | What was held fixed: server, test bed, instructions, model, case set, harness, machine |
| `records.jsonl`            | One line per run: the conversation, its scores and its timings                         |

A run on another MCP server build, or with `ALLOW_DRIFT=1`, also leaves `qa-results/live-fingerprint-<time>.txt`: the test bed as it was, which its manifest points to.

`qa-results/` is in Prelude, not in `apps/cre`, so results survive CRE updates. Git ignores it. Records hold real dataset records, so they stay out of git.
