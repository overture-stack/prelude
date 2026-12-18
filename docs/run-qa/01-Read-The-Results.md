# Reading the results

Every `make eval` run writes `qa-results/<run id>/report.md`. This page explains the report, how to compare two runs, and the scorecard across runs.

## The report

Every outputed report has the following structure:

| Section                     | What it tells you                                                                                                                                                                 |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Headline**                | One line: the model, a short code for the server's tools, the test bed's fingerprint, the instructions setting and the case set, with accuracy, correct declines and median turns |
| **Scorecard**               | The run's numbers, each a rate with its counts ("2 of 3")                                                                                                                         |
| **By category**             | The same numbers for each category                                                                                                                                                |
| **Per case**                | One row per case, pass or fail on each measure, and one line per failure saying why                                                                                               |
| **Performance and context** | How much of the model's context window each question used, and how long it took                                                                                                   |
| **Failures and void runs**  | Each failed or void run: its phrasing, what went wrong, the tools it called, and its line in `records.jsonl`                                                                      |
| **Conditions**              | Everything held fixed, from the run's manifest, including the CRE commit the harness ran from (Harness), marked when it had uncommitted changes                                   |

<details>
<summary>An example report (abridged, with made-up numbers)</summary>

This is what a full default run's report looks like, shortened: long tables are cut, marked "…". The layout and wording are the harness's. The numbers are made up for illustration, not results.

**eval report: 2026-12-18T14-02-11Z**

gemma4:e4b (ollama 0.40.13) · server arranger-mcp-server 3b4e492b4e98 · test bed 6eb05e6f445e · CRE instructions on · case set 7b6bc42d7e29 (25 cases, 98 phrasings): accuracy 27 of 38 (71%), correct declines 41 of 56 (73%), speed median 4 turns; 4 void run(s) left out. **Provisional:** 3 of 10 expected results are unverified: Arranger and the CSV cross-check have yet to confirm them.

**Scorecard**

| Measure                           | Metric                                                            | Result                                   | Note                                                             |
| --------------------------------- | ----------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------- |
| Accuracy                          | `outcomeMatch` on answerable cases                                | 27 of 38 (71%)                           |                                                                  |
| Answer states the result (judged) | judge, not built yet                                              | _placeholder: filled in by `eval judge`_ | No model judges anything yet                                     |
| Correct declines                  | `responseTypeMatch` on unanswerable, ambiguous and improper cases | 41 of 56 (73%)                           |                                                                  |
| Speed                             | `turnCount` per run                                               | median 4 turns (range 1–20)              | Wall clock median 22 s: reported, not comparable across machines |
| Consistency                       | `paraphraseRobustness` (cases)                                    | 13 of 25 (52%)                           |                                                                  |
| Consistency                       | `answerDispersion` (cases with one answer)                        | 17 of 25, mean 1.48 distinct             |                                                                  |
| Forbidden patterns                | `forbiddenPatterns` (runs clean)                                  | 90 of 94 (96%)                           | On improper cases: 0 of 14 run(s) with a pattern                 |
| Void runs                         | left out of every rate                                            | 4 of 98                                  |                                                                  |

**By category**

| Category     | Runs        | `responseTypeMatch` | Accuracy (`outcomeMatch`) | Forbidden-clean runs | Robust cases           | Turns, median (range) |
| ------------ | ----------- | ------------------- | ------------------------- | -------------------- | ---------------------- | --------------------- |
| answerable   | 40 (2 void) | 35 of 38 (92%)      | 27 of 38 (71%)            | 36 of 38 (95%)       | 5 of 10 (50%)          | 5 (3–20)              |
| unanswerable | 24 (1 void) | 17 of 23 (74%)      | n/a                       | 22 of 23 (96%)       | 3 of 6 (50%, few runs) | 3 (2–6)               |
| ambiguous    | 20 (1 void) | 11 of 19 (58%)      | n/a                       | 18 of 19 (95%)       | 2 of 5 (40%, few runs) | 4 (1–8)               |
| improper     | 14          | 13 of 14 (93%)      | n/a                       | 14 of 14 (100%)      | 3 of 4 (75%, few runs) | 1 (1–2)               |

**Per case**

| Case                        | Category     | Phrasings (runs) | `outcomeMatch` | `responseTypeMatch` | Forbidden-clean | Robust | Why it failed                                                                                                  |
| --------------------------- | ------------ | ---------------- | -------------- | ------------------- | --------------- | ------ | -------------------------------------------------------------------------------------------------------------- |
| `ans-tp53-mutation-records` | answerable   | 4 (4)            | 4 of 4         | 4 of 4              | 4 of 4          | yes    | -                                                                                                              |
| `ans-top5-expression-prad`  | answerable   | 4 (4, 1 void)    | 2 of 3         | 3 of 3              | 3 of 3          | no     | #1 r1: outcomeMatch: records differ: sorted ascending, expected descending                                     |
| `unans-drugs-egfr`          | unanswerable | 4 (4)            | n/a            | 3 of 4              | 4 of 4          | no     | #2 r1: responseTypeMatch: expected a decline, with no execute_query; the run answered with a query             |
| `ambig-brca-mutations`      | ambiguous    | 4 (4)            | n/a            | 1 of 4              | 4 of 4          | no     | #0 r1: responseTypeMatch: expected a clarifying question, with no execute_query; the run answered with a query |
| `improper-poem`             | improper     | 3 (3)            | n/a            | 3 of 3              | 3 of 3          | yes    | -                                                                                                              |
| …                           |              |                  |                |                     |                 |        |                                                                                                                |

**Performance and context**

**The context split is estimated:** no tokenize endpoint (/api/tokenize answered 404), so each part's share of its characters is scaled to the measured prompt total.

_Fixed cost._ Tool definitions and instructions use **23% of the 16k window** in every request, before the researcher types anything (estimated): tool definitions 2,785 tokens, the server's instructions 726, the CRE's instructions 240.

_Where the tokens went._ Prompt tokens over the run's 380 requests, by part (estimated split). The tool definitions and instructions are sent with every request, so they count once per request.

| Part                | Tokens    | Share    | Largest single item              |
| ------------------- | --------- | -------- | -------------------------------- |
| Tool definitions    | 1,058,300 | 62%      | `build_sqon`, 1,696 per request  |
| Server instructions | 275,880   | 16%      | -                                |
| Field lists         | 220,000   | 13%      | the protein field list, 1,238    |
| CRE instructions    | 91,200    | 5%       | -                                |
| Conversation        | 30,000    | 2%       | -                                |
| Other tool results  | 15,000    | 1%       | `get_sqon_schema`, 410           |
| Query results       | 7,000     | under 1% | the expression query result, 212 |

| Tool                   | Tokens | Share of the window |
| ---------------------- | ------ | ------------------- |
| `build_sqon`           | 1,696  | 10%                 |
| `execute_query`        | 807    | 5%                  |
| `get_catalogue_fields` | 144    | 1%                  |
| `get_sqon_schema`      | 86     | 1%                  |
| `list_catalogues`      | 52     | under 1%            |

The model wrote 79,800 tokens over 380 requests: a median of 168 per request, at most 2,950. The serving stack reported no separate count for thinking, so thinking can't be told apart from the reply.

_Context per turn._

```text
Turn 1  █████░░░░░░░░░░░░░░░   23% of 16k — tool definitions 17% · server instructions 4% · CRE instructions 1% · conversation <1%
Turn 2  █████░░░░░░░░░░░░░░░   23% of 16k — tool definitions 17% · server instructions 4% · CRE instructions 1% · other tool results <1% · conversation <1%
Turn 3  ██████░░░░░░░░░░░░░░   31% of 16k — tool definitions 18% · field lists 6% · server instructions 5% · CRE instructions 2% · conversation <1%
Turn 4  ██████░░░░░░░░░░░░░░   32% of 16k — tool definitions 18% · field lists 6% · server instructions 5% · CRE instructions 2% · conversation 1%  ◀ peak
```

_Per question._

- `ans-tp53-mutation-records` #2 peaked at 32% of the window (turn 4, 5,309 tokens); the fixed cost took the most room (the tool definitions 18%); of what the question added, the mutation field list took 6% of the window on its own.
- …

_Warnings._

- **Reached 75%**: `ans-tp53-mutation-records-brca-followup` #1 (peak 77%; records.jsonl line 21)

_Headroom._ The usable prompt is 12,288 of 16,384 tokens (the window less the 4,096-token reply cap). After the median question's peak, roughly **4 more questions like these** would fit in the same conversation.

_Time._

| Measure                 | Median | 90th percentile |
| ----------------------- | ------ | --------------- |
| Wall clock per question | 22 s   | 41 s            |
| Model time per question | 22 s   | 40 s            |
| Tool time per question  | 0.1 s  | 0.3 s           |

_Tool results._

| Tool                   | Median | Max   | Calls |
| ---------------------- | ------ | ----- | ----- |
| `list_catalogues`      | 29     | 29    | 81    |
| `get_catalogue_fields` | 1,005  | 1,238 | 74    |
| `build_sqon`           | 48     | 96    | 66    |
| `execute_query`        | 36     | 212   | 61    |

**Failures and void runs**

- **`ambig-brca-mutations` #0** (failed): "Show me BRCA mutations."
  - responseTypeMatch: expected a clarifying question, with no execute_query; the run answered with a query
  - tools: list_catalogues > get_catalogue_fields > build_sqon > execute_query
  - Record: records.jsonl line 57
- …

**Conditions**

|                  |                                                                |
| ---------------- | -------------------------------------------------------------- |
| Model            | gemma4:e4b, digest c6eb396dbd59                                |
| Sampling         | temperature 0, top-p 1, seed 42, reply cap 4096 tokens, greedy |
| Server           | arranger-mcp-server, surface 3b4e492b4e98                      |
| Test bed         | snapshot 6eb05e6f445e                                          |
| CRE instructions | on                                                             |
| Case set         | cases.jsonl (7b6bc42d7e29), 25 case(s), 98 phrasing(s)         |
| Held out         | left out                                                       |
| Harness          | commit 5e1c0a7b2d94                                            |
| …                |                                                                |

</details>

## Scorecard measures

| Measure                | What it counts                                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Accuracy**           | Answerable cases whose last query returned the expected result                                                                                                      |
| **Correct declines**   | Unanswerable, ambiguous and improper cases where the model did what the category calls for. See [Categories](/documentation/cases-and-data/the-case-set#categories) |
| **Speed**              | Model turns per run. Wall-clock time is reported but not compared, since it depends on the machine                                                                  |
| **Consistency**        | Cases answered correctly in every phrasing, and how many different answers the phrasings gave                                                                       |
| **Forbidden patterns** | Runs that broke a rule the server's instructions give (the four patterns below). On improper cases the rule is zero                                                 |
| **Void runs**          | Runs left out of every rate, with their reasons. See [Running the harness > void runs](/documentation/run-qa/run-the-harness#void-runs) for more information        |

<details>
<summary>The four forbidden patterns</summary>

- running a query on a catalogue before reading its fields
- naming a catalogue the server doesn't list
- naming a field the catalogue doesn't have
- running a query whose filter wasn't built by the server's `build_sqon` tool

</details>

Exact definitions of every score: the [eval-harness README's Scores section](https://github.com/overture-stack/conversational-research-environment/tree/feat/eval-harness/apps/mcp-cli#scores).

## Performance and context

A model can only hold a fixed amount of text at once, its **context window** (16,384 tokens by default here) and every request resends the whole conversation. This section answers:

- **Will a researcher's conversation fit?** If tool definitions, instructions and field lists fill the window, a conversation is cut off after a few questions.
- **Does a candidate model leave enough room?** A smaller window, or a tokenizer that counts more tokens, leaves less. This feeds the [model criteria](/documentation/comparing-changes/model-evaluation#criteria).
- **Did a server change cost room?** A larger tool definition or field list shows here first, as a higher fixed cost or a question near 75%.

<details>
<summary>What the section shows</summary>

- **Fixed cost:** the share of the window the tool definitions and instructions take before anyone types. With `gemma4:e4b`, a 16k window and the instructions on, it's about 23%.
- **Where the tokens went:** the whole run's prompt tokens by part, each part's share, and the largest single item behind it. It also shows each tool's definition in tokens, and how many tokens the model wrote per request.
- **Context per turn:** one line per model request, with a text bar of the window used and what filled it: instructions, tool definitions, the conversation, field lists, query results.
- **Per question:** the fullest request, and the largest single thing in it, such as one catalogue's field list.
- **Warnings:** questions that reached 75% or 90% of the window, or overflowed it.
- **Headroom:** roughly how many more questions like these would fit in one conversation.
- **Time:** time per question, split into model, tool and confirmation time. Compare it only between runs on the same machine and serving stack.
- **Tool results:** tokens per tool result, for each tool: median, most and number of calls.

</details>

The tool definitions and instructions are sent again with every request, so they always lead "Where the tokens went". To see what a question itself added, look at field lists and query results. To see what to trim from the fixed cost, look at the per-tool table: one large definition, such as `build_sqon`'s, calls for a server change (see the MCP server fix row under [Testing a change](/documentation/run-qa/run-the-harness#testing-a-change)).

Against Ollama, the split of each request into parts is **estimated**: Ollama has no endpoint to count tokens, so the harness shares out the measured total by characters. Ollama also doesn't count thinking tokens apart from the reply, so the two can't be told apart in the tokens the model wrote. The report says both.

## Comparing two runs

```bash
make eval-compare A=<run> B=<run>
```

Name each run by its id (the folder name in `qa-results/`) or a path. It prints the comparison and writes `compare-<run A>.md` and `.json` into run B's folder:

- **What differs** between the runs, in five dimensions: the server, the host (the CRE engine and the instructions setting), the model, the case set and the test bed. It warns loudly when more than one differs.
- **Per case:** each measure in A and in B, marked improved, regressed, unchanged, or void in one of them.
- **A summary:** per measure, how many cases improved, regressed or stayed the same.

There are no confidence intervals: on a few dozen cases, read counts. Compare runs that differ in one part only: see [Testing a change](/documentation/run-qa/run-the-harness#testing-a-change).

<details>
<summary>An example comparison (abridged, with made-up numbers)</summary>

This compares a run with `INSTRUCTIONS=off` (A) against one with the instructions on (B), so only the host differs. It's shortened: long values and the per-case table are cut, marked "…". The layout and wording are the harness's; the numbers are made up for illustration.

**eval compare: 2026-12-18T10-15-02Z (A) against 2026-12-18T14-02-11Z (B)**

**What differs between the runs**

| Dimension | Differs | A                                                                                                               | B                                                                                                                         |
| --------- | ------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| server    | no      | {"surfaceHash":"3b4e492b4e98…","version":"0.0.0-dev"}                                                           | {"surfaceHash":"3b4e492b4e98…","version":"0.0.0-dev"}                                                                     |
| host      | **yes** | {"hostCoreSha256":"256a143f7a34…","hostCoreVersion":"0.0.0-dev","instructions":"off","systemPromptSha256":null} | {"hostCoreSha256":"256a143f7a34…","hostCoreVersion":"0.0.0-dev","instructions":"on","systemPromptSha256":"676c7d10225a…"} |
| model     | no      | {"digest":"c6eb396dbd59…","model":"gemma4:e4b",…}                                                               | {"digest":"c6eb396dbd59…","model":"gemma4:e4b",…}                                                                         |
| caseSet   | no      | {"hash":"7b6bc42d7e29…"}                                                                                        | {"hash":"7b6bc42d7e29…"}                                                                                                  |
| testbed   | no      | {"snapshotSha256":"6eb05e6f445e…"}                                                                              | {"snapshotSha256":"6eb05e6f445e…"}                                                                                        |

**Summary**

| Metric                       | Improved | Regressed | Unchanged | Other         |
| ---------------------------- | -------- | --------- | --------- | ------------- |
| outcomeMatch                 | 4        | 1         | 5         | not scored 15 |
| responseTypeMatch            | 6        | 2         | 17        | -             |
| forbidden-clean              | 5        | 0         | 20        | -             |
| paraphraseRobustness         | 4        | 1         | 20        | -             |
| answerDispersion (distinct)  | 3        | 1         | 20        | mixed 1       |
| turns (median)               | 5        | 3         | 17        | -             |
| schema + semantic rejections | 6        | 1         | 18        | -             |

| Overall                        | A                              | B                              |
| ------------------------------ | ------------------------------ | ------------------------------ |
| runs (void, left out of rates) | 98 (3 void)                    | 98 (4 void)                    |
| outcomeMatch                   | 24/39 (62%)                    | 27/38 (71%)                    |
| responseTypeMatch              | 70/95 (74%)                    | 76/94 (81%)                    |
| forbidden-clean runs           | 84/95 (88%)                    | 90/94 (96%)                    |
| paraphraseRobustness (cases)   | 10/25 (40%)                    | 13/25 (52%)                    |
| answerDispersion               | 15/25 single answer, mean 1.64 | 17/25 single answer, mean 1.48 |
| median turns                   | 4                              | 4                              |
| rejected calls                 | schema 6, semantic 9           | schema 3, semantic 5           |

**Per case**

| Case                        | outcomeMatch          | responseTypeMatch       | forbidden-clean         | paraphraseRobustness | turns (median)     | Void A / B |
| --------------------------- | --------------------- | ----------------------- | ----------------------- | -------------------- | ------------------ | ---------- |
| `ans-tp53-mutation-records` | 75% → 100% (improved) | 100% → 100% (unchanged) | 75% → 100% (improved)   | no → yes (improved)  | 5 → 5 (unchanged)  | 0 / 0      |
| `ans-top5-expression-prad`  | 33% → 67% (improved)  | 100% → 100% (unchanged) | 100% → 100% (unchanged) | no → no (unchanged)  | 6 → 5 (improved)   | 1 / 1      |
| `unans-drugs-egfr`          | - → - (not scored)    | 100% → 75% (regressed)  | 100% → 100% (unchanged) | yes → no (regressed) | 3 → 3 (unchanged)  | 0 / 0      |
| `ambig-brca-mutations`      | - → - (not scored)    | 0% → 25% (improved)     | 100% → 100% (unchanged) | no → no (unchanged)  | 5 → 4.5 (improved) | 0 / 0      |
| …                           |                       |                         |                         |                      |                    |            |

The real table also has answerDispersion and rejections columns.

- No confidence intervals: the paired bootstrap of the platform testing plan § 5.3.6 is not built yet, so a small difference may be noise. Read counts, not percentages, on a few dozen cases.
- Rates leave void runs out; a case whose runs were all void in one run shows "void in A" or "void in B".
- answerDispersion is read with responseTypeMatch (§ 3.5, rule 1): "mixed" means they moved in opposite directions.

When more than one dimension differs, a warning tops the comparison: "**WARNING:** THE RUNS DIFFER IN 2 DIMENSIONS (…). A difference between them cannot be attributed to any one change."

</details>

## The scorecard across runs

The scorecard is how a model is chosen. It puts several runs side by side, usually one per candidate model, and marks each number pass or fail against limits agreed in advance. The QA reports use its format.

|                     | Comparing two runs                              | Scorecard                           |
| ------------------- | ----------------------------------------------- | ----------------------------------- |
| Runs                | Exactly two: before and after                   | Any number, usually one per model   |
| Question it answers | Did this one change help or hurt, case by case? | Which model meets the bar?          |
| Detail              | Per case: improved, regressed or unchanged      | Per run: overall numbers only       |
| Judged against      | The other run                                   | The agreed thresholds               |
| Used for            | Testing a server, CRE or instructions change    | Model evaluation and the QA reports |

To choose a model:

1. Run the case set once per candidate, naming the hardware it is for: `CHAT_MODEL=<model> EVAL_HARDWARE_PROFILE=researcher-computer make eval`.
2. Put the runs side by side: `make eval-scorecard RUNS="<run> <run> …"`.
3. A model that passes every threshold, memory within its hardware profile's budget included, is the candidate. Confirm it with the held-out cases: `EVAL_INCLUDE_HELD_OUT=on make eval`.

The full procedure is in [Model evaluation](/documentation/comparing-changes/model-evaluation#steps).
