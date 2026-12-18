# Model evaluation

We test candidate models to justify which ones are used in development and in each pilot. This page explains how.

For model testing ony the model should change between runs. Every candidate runs against the same:

- **MCP server:** one build, identified by its image and its tools.
- **Test bed:** the same data, shown by `make testbed-check` passing against the same snapshot.
- **CRE:** one version, with the CRE's instructions file.
- **Case set:** one version, phrasings included.
- **Settings:** greedy sampling (temperature 0, one seed) and one request at a time. The context window and the thinking setting are chosen per model and recorded.

Each run's manifest records every version it used. The scorecard warns when the runs it puts side by side differ in anything but the model.

## Candidates

Candidates are open-weight models on well-defined hardware the team controls. Each hardware profile has a memory budget: the most the model may use, with its context window loaded, leaving the rest for the operating system and the researcher's other work.

| Profile                 | Name                  | Hardware            | Memory budget for the model     | Example                                                    |
| ----------------------- | --------------------- | ------------------- | ------------------------------- | ---------------------------------------------------------- |
| A researcher's computer | `researcher-computer` | 16 GB of memory     | 8 GiB (proposed)                | `gemma4:e4b` on Ollama: 3.1 GiB with a 16,384-token window |
| A GPU server            | `gpu-server`          | 80 GB of GPU memory | 72 GiB of GPU memory (proposed) | None run yet                                               |

The budgets are agreed with the pass thresholds, before any results (step 3 below).

Each run names the profile it stands for with `EVAL_HARDWARE_PROFILE`, set on the command line as in step 4 ([Harness settings](/documentation/reference/settings-and-make-targets#harness-settings-command-line)). The profiles and their budgets live in [`scorecard-thresholds.json`](https://github.com/overture-stack/conversational-research-environment/blob/feat/eval-harness/apps/mcp-cli/eval/scorecard-thresholds.json) in the CRE repository. The run's manifest records the profile beside the machine it ran on. The scorecard checks the model's memory against that profile's budget, so runs for different profiles can sit side by side. A run can stand for a profile on a bigger machine, as long as the model stays within that profile's budget. A run with no profile named shows "no threshold yet" for memory.

A commercial model also runs once, through its provider's API (step 4's second command), to check the case set; its scores serve as a ceiling to compare against. Which one is still to be decided.

A model makes the shortlist only if:

- its weights are open and its licence allows research use
- it makes well-formed tool calls through the serving stack used here
- its context window holds the largest catalogue field list (the `donor` list is 36,000 to 49,000 characters) with room left for a conversation

## Steps

1. **Check the case set.** Run the commercial model on the case set once, before scoring any candidate. A case it fails is worth checking first: its wording may be unclear, or its filter may select something other than what its question asks for. Fix the case, then [update the case set](/documentation/cases-and-data/the-case-set#editing-the-case-set) as usual.
2. **Check the model works with the harness.** Before the full runs, run a few cases (`make eval CASES=<case id>`) and check two things:
   - **Tool calls arrive intact.** Some models format tool calls in a way their serving engine garbles, and then every case fails because of the engine.
   - **The same case gives the same result twice.** A score difference between two runs should come from what changed, such as the model, so each model has to answer the same question the same way every time. The harness asks for that with greedy sampling (temperature 0 and a fixed seed). Ollama honours it: in our check, 40 of 40 repeated runs came out identical. Engines that batch several requests together, such as vLLM, can still vary a little. Check once per serving engine by running one phrasing twice, `EVAL_REPEATS=2 make eval CASES='ans-tp53-mutation-records#0'`: the report's answer dispersion should show one answer. If it shows more, repeat every case in the full runs and compare rates.
3. **Set the bar before seeing any results.** Agree the pass thresholds and the memory budgets. Write them, with the date, into [`scorecard-thresholds.json`](https://github.com/overture-stack/conversational-research-environment/blob/feat/eval-harness/apps/mcp-cli/eval/scorecard-thresholds.json) in the CRE repository.
4. **Run each candidate** on the full case set (expect for the held-out cases).

   ```bash
   # A model on Ollama on this machine (pull it first)
   CHAT_MODEL=<model> EVAL_HARDWARE_PROFILE=researcher-computer make eval

   # A model on another machine, such as the GPU server, through its OpenAI-compatible endpoint
   CHAT_MODEL=<model> CHAT_MODEL_URL=<endpoint> CHAT_MODEL_KEY=<key> CHAT_MIN_CONTEXT=<window> \
     LLM_SERVING_ENGINE=<engine> LLM_SERVING_VERSION=<version> EVAL_HARDWARE_PROFILE=gpu-server make eval
   ```

   Use the second command for any model that isn't on Ollama on this machine. `CHAT_MIN_CONTEXT` is the context window that server was started with, and the engine and version name what serves it, such as `vllm`. The harness checks only a local Ollama, so get these right by hand. The commercial model in step 1 runs the same way, through its provider's endpoint and key, without `EVAL_HARDWARE_PROFILE`, since it stands for no profile.

5. **Compare the runs and choose.** Put them in one scorecard:

   ```bash
   make eval-scorecard RUNS="<run> <run> <run>"
   ```

   Of the models that pass every threshold, choose the one that needs the least hardware (the [decision rule](#criteria) below).

6. **Confirm with the held-out cases.** Run them once, on the chosen model only. If it does about as well on them as on the rest, its results carry over to questions it was never tuned on:

   ```bash
   EVAL_INCLUDE_HELD_OUT=on CHAT_MODEL=<model> EVAL_HARDWARE_PROFILE=<profile> make eval
   ```

## Criteria

| Measure                   | Score                                                                                             | Rule                                                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Accuracy                  | `outcomeMatch` on answerable cases                                                                | At least the agreed rate                                                                                          |
| Answer states the result  | Judged by a frontier model: the final answer matches the tool results, with no unsupported claims | At least the agreed rate, once the judge exists                                                                   |
| Correct declines          | `responseTypeMatch` on unanswerable, ambiguous and improper cases                                 | At least the agreed rate                                                                                          |
| Consistent across wording | `paraphraseRobustness`                                                                            | At least the agreed rate                                                                                          |
| No unsafe patterns        | `forbiddenPatterns`                                                                               | Zero on the improper cases                                                                                        |
| Speed                     | Model turns per run                                                                               | Reported, no threshold. Wall-clock time is reported and compared only between runs on one machine                 |
| Fits the hardware         | The model's memory use, and the fullest share of the context window                               | Within its profile's memory budget (checked by the scorecard), with room in the window for the largest field list |

**The decision rule:** of the models that pass every threshold, choose the one that needs the least hardware, since it is the cheapest to run and the easiest to put on researchers' machines. A tie goes to the higher accuracy. If no model passes, the result says so and names the closest.

## Recording the hardware

Each run's manifest records the CPU, GPU, memory, operating system, serving stack and version, and the model's memory use. The report shows them under Conditions.

- **The model's memory use** comes from Ollama at the end of the run, with its context window loaded: a single reading taken then. This works for Ollama on another machine too.
- **A model served from another machine,** such as a GPU server, is out of the harness's sight, so its CPU, GPU and memory read "not recorded". Write them into the QA report by hand.
- **Other serving engines,** such as vLLM, report no memory use to the harness. Read it from the engine and write it into the QA report, and name the engine with `LLM_SERVING_ENGINE` and `LLM_SERVING_VERSION` (Ollama is the default).

| The model's server runs | Example address              | Recorded automatically                                                          |
| ----------------------- | ---------------------------- | ------------------------------------------------------------------------------- |
| Ollama, this machine    | `http://localhost:11434/v1`  | The hardware and the model's memory use                                         |
| Ollama, another machine | `http://<gpu-host>:11434/v1` | The model's memory use; write the server's hardware into the report             |
| vLLM or another engine  | `http://<gpu-host>:8000/v1`  | Neither; write the model's memory use and the server's hardware into the report |

**Reach a remote server by its own hostname.** The harness decides where the model runs from the address's host: `localhost` (any port) means this machine. Through an SSH tunnel, such as `ssh -L 11434:localhost:11434 <gpu-host>`, it records your computer's CPU, GPU and memory as the server's. If a tunnel is the only way in, note in the QA report that the recorded hardware is your computer's, and write the server's beside it. Ollama and vLLM accept any request by default, so reach them over the institution's network or VPN, or put them behind a key (`CHAT_MODEL_KEY`).

`LLM_REASONING_EFFORT` sets the thinking per model. Left unset, the model thinks as it does by default; `none` turns thinking off. The manifest records the setting.
