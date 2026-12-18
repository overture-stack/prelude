# The QA test bed

The QA test bed is a copy of the stack the CRE talks to, running on your own machine in Docker: OpenSearch, Arranger, the Arranger MCP server and Stage, loaded with the Drug Discovery test data. We use it to review and QA five things before changes reach our dev environments: the CRE, the Arranger MCP server, the models (LLMs), the data, and the test questions themselves.

## How QA works here

1. **A fixed set of test questions (case set).** About 30 questions a researcher might ask, each worded a few different ways. Most have a correct answer, worked out from the data twice, independently, and confirmed when the two agree. The rest check that the model says when the data can't answer, asks when a question is unclear, and declines what it shouldn't do.
2. **The eval harness asks them.** `make eval` puts each question to a model through the CRE's engine and the Arranger MCP server, the same path a researcher's question takes.
3. **Each run is scored** against the expected answers, and the results are written up as a report in `qa-results/`.
4. **The test bed is frozen for QA.** The expected answers were written for this exact data. Before each run, `make eval` checks the test bed's fingerprint and stops if anything has changed. Because the data stays the same, any two runs can be compared. If the data is changed on purpose, a maintainer saves a new fingerprint with `make testbed-snapshot`.

## What it's for

- **The CRE:** scoring its engine and instructions with the MCP server, for the Aim 1 internal QA report, and trying questions by hand in its terminal chat.
- **The Arranger MCP server:** checking each fix before the pilots, by comparing a run after the fix with one before it, and checking it works in a third-party chat app too.
- **The models (LLMs):** comparing candidate models, to choose the models for development and the pilots.
- **The data:** checking the test data loaded correctly, and that it hasn't changed since the reference.
- **The test questions:** making sure the questions and their expected answers are themselves right. Each expected answer is worked out through Arranger and again from the original data files, and counts as verified once the two agree; the person who writes a question checks that its filter selects the records it asks for. Then a strong commercial model answers every question once: any question it gets wrong is reviewed first, in case the question or its expected answer is the problem rather than the model.

## What it isn't

- **Not the pilot.** Researchers don't use the test bed; the pilots run on their own setup.
- **Not real researcher data.** The Drug Discovery test data is public, and the ARGO `donor` records are test records.
- **Not the general demo.** On this branch the documentation covers QA only. Prelude's other branches carry the general demo.
