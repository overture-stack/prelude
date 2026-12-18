# Testing an MCP server build

To score an MCP server change before it's released, such as an Arranger pull request, run the case set on that build and compare it with a run on the baseline build. Everything else stays fixed, so any difference comes from the server.

Every commit merged to Arranger's `main` is published as `ghcr.io/overture-stack/arranger-mcp-server:<commit>`. A pull request has no published image, so you build it yourself.

1. **Get the build.**

   - Published: use its image name, such as `ghcr.io/overture-stack/arranger-mcp-server:9ac9ae10`.
   - A pull request: fetch Arranger's source (`git submodule update --init apps/arranger`), check out the pull request's branch in it, then from `apps/arranger`:

     ```bash
     docker build --platform linux/amd64 -f docker/Dockerfile.local --target mcp-server -t arranger-mcp-server:pr-<number> .
     ```

2. **Point the test bed at it** in `.env`: `ARRANGER_MCP_IMAGE=arranger-mcp-server:pr-<number>`.
3. **Start the MCP server on it:** `make start`. The check reports that only the server's image differs, which `make eval` accepts and `make eval-bootstrap` refuses, since expected results are derived on the baseline build.
4. **Run the case set:** `make eval`.
5. **Compare** with a baseline run on the current test bed: `make eval-compare A=<baseline run> B=<this run>`. Only the server should differ.
6. **Go back to the baseline:** remove `ARRANGER_MCP_IMAGE` from `.env`, then `make start`.

When a build becomes the new baseline, change the default image in `docker-compose.yml` and follow [Changing the data](/documentation/cases-and-data/test-data#changing-the-data) from step 2.
