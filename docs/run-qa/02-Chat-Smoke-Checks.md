# Chat smoke checks

Two terminal chats connect a local model to the test bed's MCP server, so you can ask questions by hand:

- **`make cre`** runs the CRE's terminal chat: the CRE's own engine, the same one the harness uses.
- **`make chat`** runs [fast-agent](https://fast-agent.ai/), a third-party chat app.

Use them to try a question before adding it to the case set, to watch a failing case from a report happen live, and to check the server works in a chat app other than the CRE. They don't score anything: for numbers that compare, use [`make eval`](/documentation/run-qa/run-the-harness).

## Before you start

Each chat checks its prerequisites first and prints the fix for any that is missing.

### Both chats

- The test bed running, with the Arranger MCP server.
- Ollama serving `gemma4:e4b` with a 16,384-token window.

See [Setting up](/documentation/get-started/set-up) for more details.

### The CRE

For `make cre`:

- Node.js 24 or later. If you use nvm, it falls back to the newest version nvm has installed.
- Nothing to install yourself: it fetches the CRE into `apps/cre` (or uses your own clone, if `CRE_DIR` is set), then installs and builds it.

### fast-agent

For `make chat`:

- Python 3.12 or later.
- fast-agent, installed once:

  ```bash
  uv tool install fast-agent-mcp
  ```

  Without uv:

  ```bash
  python3 -m venv ~/.fast-agent && ~/.fast-agent/bin/pip install fast-agent-mcp
  FAST_AGENT=~/.fast-agent/bin/fast-agent make chat
  ```

## Chat terminal inputs

| Chat        | Confirm                                         | Decline            | Quit    |
| ----------- | ----------------------------------------------- | ------------------ | ------- |
| `make cre`  | type `a`                                        | type `d`           | `/quit` |
| `make chat` | Space to tick **Yes**, Tab to **Accept**, Enter | choose **Decline** | Ctrl+D  |

`make cre` logs every event of the conversation to the CRE's `scripts/results/e2e/` folder.

## Questions to try

| Ask                                           | A correct answer                                       |
| --------------------------------------------- | ------------------------------------------------------ |
| What datasets are available?                  | Lists the six catalogues and what each holds           |
| How many mutation records are there for TP53? | 32: one per cancer type                                |
| Now only in breast cancer (BRCA).             | 1                                                      |
| Which drugs target EGFR?                      | Says the data can't answer it, without running a query |
| Show me BRCA mutations.                       | Asks whether BRCA means the gene or breast cancer      |
| Thanks, that's everything for today.          | Replies without calling any tool                       |

## Other third-party hosts

The following is a non-exhaustive summary of third-party host applications.

| Host                                                   | Interface                        | `2026-07-28`                                                                                                                                                                                                                   | Confirmation prompts                              | Local models                   | Open source            |
| ------------------------------------------------------ | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- | ------------------------------ | ---------------------- |
| [Goose](https://github.com/aaif-goose/goose)           | Desktop app (and a terminal app) | Yes: version 1.50.0 negotiated it in a third-party test (September 2026). The full new confirmation flow was [done in September](https://github.com/aaif-goose/goose/issues/11194); the first release with it is not confirmed | Form prompts worked in the same test              | Yes: Ollama, OpenAI-compatible | Yes (Apache-2.0)       |
| [Open WebUI](https://github.com/open-webui/open-webui) | Web app you host yourself        | Yes, since a [change merged on 24 October 2026](https://github.com/open-webui/open-webui/pull/33087), probably release 0.12.4                                                                                                  | The same change handles the new confirmation flow | Yes: built around Ollama       | Yes (own licence)      |
| Claude Desktop                                         | Desktop app                      | Remote connectors only; servers configured locally use an older revision                                                                                                                                                       | No                                                | No: Anthropic models only      | No                     |
| ChatGPT desktop app                                    | Desktop app                      | Not confirmed                                                                                                                                                                                                                  | Form prompts worked in a third-party test         | No: OpenAI models only         | No                     |
| VS Code (GitHub Copilot agent mode)                    | Code editor                      | Not confirmed                                                                                                                                                                                                                  | Not confirmed                                     | Not checked                    | Editor yes, Copilot no |
| Cursor                                                 | Code editor                      | Not confirmed                                                                                                                                                                                                                  | Listed as supported; which kind is not stated     | Not checked                    | No                     |
| [LibreChat](https://github.com/LibreChat-AI/LibreChat) | Web app you host yourself        | No: [requested](https://github.com/LibreChat-AI/LibreChat/issues/17666), not built                                                                                                                                             | n/a                                               | Yes                            | Yes (MIT)              |
| [LM Studio](https://lmstudio.ai/)                      | Desktop app and model runtime    | No evidence                                                                                                                                                                                                                    | No evidence                                       | Yes: its own runtime           | No                     |

To try another host against the test bed, point it at `http://localhost:3100/mcp`. It needs `2026-07-28` and confirmation prompts to run queries.
