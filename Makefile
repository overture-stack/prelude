SHELL := /bin/bash
.DEFAULT_GOAL := help

# Auto-detect Stage port: use 3001 if port 3000 is already occupied (e.g. Docusaurus)
STAGE_PORT := $(shell bash -c '(echo > /dev/tcp/localhost/3000) 2>/dev/null && echo 3001 || echo 3000')

help:
	@echo "================ Prelude Makefile Commands ================"
	@echo ""
	@echo "Getting Started:"
	@echo "  make demo              - Build the QA test bed: loads the test data (about an hour)"
	@echo "  make chat              - Chat with the demo data (fast-agent + a local model)"
	@echo "  make cre               - Chat with the demo data through the CRE (local model)"
	@echo ""
	@echo "Test Bed:"
	@echo "  make testbed-check     - Check the demo still matches the saved snapshot"
	@echo "  make testbed-snapshot  - Save the demo's current state as the snapshot"
	@echo "  make testbed-fingerprint - Print what the demo holds now"
	@echo "  make testbed-export    - Export the loaded test bed as a snapshot archive (setup/volumes/snapshots/)"
	@echo "  make testbed-restore FILE=<archive or URL> - Restore the test bed from a snapshot archive, in minutes"
	@echo ""
	@echo "QA (the CRE's eval harness; results in qa-results/):"
	@echo "  make eval              - Run the QA cases, then write the report"
	@echo "                           [CASES=id,id#n] [CATEGORY=answerable,...] [INSTRUCTIONS=on|off]"
	@echo "                           [ALLOW_DRIFT=1 runs on a test bed that differs from its snapshot]"
	@echo "  make eval-compare A=<run> B=<run> - Compare two runs (folders or run ids)"
	@echo "  make eval-scorecard RUNS=\"<run> <run>\" - The standard scorecard across runs"
	@echo ""
	@echo "QA maintainers (write to apps/cre's case set, committed in the CRE repository):"
	@echo "  make eval-bootstrap    - Draft expected results from the CSVs, derive them through Arranger, verify where they agree [CASES=] [CATEGORY=]"
	@echo "  make eval-verify FILE=<bootstrap file>  - Verify from an earlier bootstrap file [CASES=] [AGREEING=1] [WRITE=1]"
	@echo "                           [AGREEING=1] [CASES=id,id] [WRITE=1]; a dry run unless WRITE=1"
	@echo "  make case-set-view     - Build the filterable case set table for the docs (Cases and data > Browse the case set)"
	@echo ""
	@echo "Service Management:"
	@echo "  make start             - Start the test bed again on its loaded data, then check it (about a minute)"
	@echo "  make restart           - make down, then make start"
	@echo "  make restart-arranger  - Restart the arranger service only"
	@echo "  make rebuild           - Rebuild and redeploy stage only"
	@echo "  make down              - Gracefully shutdown all containers"
	@echo "  make status            - Show status of all services"
	@echo ""
	@echo "Maintenance:"
	@echo "  make check-space       - Check Docker disk usage"
	@echo ""
	@echo "Danger Zone:"
	@echo "  make reset             - DANGER: Remove all containers and volumes (DATA LOSS)"
	@echo "  make nuke              - DANGER: Complete cleanup including images"
	@echo ""
	@echo "  make help              - Show this help message"
	@echo "==========================================================="

# Run pre-deployment checks
phase0:
	@echo "Running Pre-deployment checks..."
	chmod +x ./setup/scripts/deployments/phase0.sh
	./setup/scripts/deployments/phase0.sh

# Start demo deployment (populates portal with data for you)
demo: phase0
	@if [ "$(STAGE_PORT)" = "3001" ]; then \
		printf "\033[1;33m⚠  Port 3000 is occupied — Stage will start on port 3001 instead\033[0m\n"; \
	else \
		printf "\033[1;36mStage will start on port 3000\033[0m\n"; \
	fi
	@echo ""
	@printf "\033[1;33mBuilding portal UI (stage) image (this may take a couple minutes)...\033[0m\n"
	@echo ""
	@echo ""
	@echo ""
	@docker compose build stage 2>&1 | { \
		line1=""; line2=""; line3=""; \
		while IFS= read -r line; do \
			line1="$$line2"; line2="$$line3"; line3="$$line"; \
			printf "\033[4A\033[2K\r\033[1;33mBuilding portal UI (stage) image (this may take a minute)....\033[0m\n"; \
			[ -n "$$line1" ] && echo "$${line1:0:64}" || echo ""; \
			[ -n "$$line2" ] && echo "$${line2:0:64}" || echo ""; \
			[ -n "$$line3" ] && echo "$${line3:0:64}" || echo ""; \
		done; \
	}
	@echo ""
	@printf "\033[1;32mStage Portal UI built\033[0m\n"
	@echo ""
	@STAGE_PORT=$(STAGE_PORT) PROFILE=demo docker compose -f ./docker-compose.yml --profile demo up --attach setup

# Start platform services without data upload (user uploads their own data via conductor)
# Start the test bed again on its loaded data (no reload), then check it against the reference
start:
	@chmod +x ./setup/scripts/testbed/start.sh
	@./setup/scripts/testbed/start.sh

# Chat with the running demo through fast-agent and a local model (checks prerequisites first)
chat:
	@chmod +x ./setup/scripts/chat.sh
	@./setup/scripts/chat.sh

# Chat through the CRE (apps/cre submodule): the terminal chat until the desktop app has one
cre:
	@chmod +x ./setup/scripts/cre.sh
	@./setup/scripts/cre.sh

# QA with the CRE's eval harness (apps/cre/apps/mcp-cli): see setup/scripts/eval.sh for the settings.
# CASES, CATEGORY, INSTRUCTIONS, ALLOW_DRIFT, AGREEING and WRITE reach the script through the environment.
eval:
	@chmod +x ./setup/scripts/eval.sh
	@./setup/scripts/eval.sh run

eval-compare:
	@chmod +x ./setup/scripts/eval.sh
	@./setup/scripts/eval.sh compare $(A) $(B)

eval-scorecard:
	@chmod +x ./setup/scripts/eval.sh
	@./setup/scripts/eval.sh scorecard $(RUNS)

eval-bootstrap:
	@chmod +x ./setup/scripts/eval.sh
	@./setup/scripts/eval.sh bootstrap

eval-verify:
	@chmod +x ./setup/scripts/eval.sh
	@./setup/scripts/eval.sh verify $(FILE)

# The former name of eval-verify
eval-approve: eval-verify

# The read-only case set table embedded in docs/cases-and-data/01-Browse-The-Case-Set.md (git-ignored output)
case-set-view:
	@node ./setup/scripts/case-set-view.mjs

# Test bed: fingerprint the running demo (data, indices, configs, introspection, images)
testbed-fingerprint:
	@chmod +x ./setup/scripts/testbed/fingerprint.sh
	@./setup/scripts/testbed/fingerprint.sh

testbed-snapshot:
	@chmod +x ./setup/scripts/testbed/fingerprint.sh
	@./setup/scripts/testbed/fingerprint.sh --save

testbed-check:
	@chmod +x ./setup/scripts/testbed/fingerprint.sh
	@./setup/scripts/testbed/fingerprint.sh --check

# Export the loaded test bed as an OpenSearch snapshot archive, or restore one (minutes, no CSVs)
testbed-export:
	@chmod +x ./setup/scripts/testbed/export.sh
	@./setup/scripts/testbed/export.sh

testbed-restore: phase0
	@chmod +x ./setup/scripts/testbed/restore.sh
	@CALLER_DIR="$(CURDIR)" ./setup/scripts/testbed/restore.sh $(FILE)

# Gracefully shutdown all containers while preserving volumes
down:
	@echo "Shutting down all running containers..."
	PROFILE=default docker compose -f ./docker-compose.yml --profile default down

# Stop the test bed, then start it again on its loaded data
restart: down start

# Restart only the arranger service
restart-arranger:
	@echo "Restarting arranger..."
	@docker compose -f ./docker-compose.yml restart arranger
	@printf "\033[1;32m✓ arranger restarted\033[0m\n"

# Show status of all services
status:
	@PROFILE=demo docker compose --profile demo ps

# Rebuild and redeploy stage service only
rebuild:
	@echo "Stopping stage service..."
	@PROFILE=demo docker compose stop stage
	@echo "Rebuilding stage image..."
	@PROFILE=demo docker compose build --no-cache stage
	@echo "Starting stage service..."
	@PORT=$$(bash -c '(echo > /dev/tcp/localhost/3000) 2>/dev/null && echo 3001 || echo 3000'); \
	STAGE_PORT=$$PORT PROFILE=demo docker compose --profile demo up -d --no-deps stage; \
	printf "\033[1;32m✓ Stage rebuilt and redeployed — http://localhost:$$PORT\033[0m\n"

# Check disk usage for volumes and containers
check-space:
	@printf "\033[1;33m=== Docker System Overview ===\033[0m\n"
	@docker system df
	@echo ""
	@printf "\033[1;33m=== Project Volumes ===\033[0m\n"
	@docker volume ls --filter name=prelude
	@echo ""
	@printf "\033[1;33m=== Available Disk Space ===\033[0m\n"
	@df -h . | tail -1

# Shutdown all containers and remove all volumes (Deletes all data)
reset:
	@echo ""
	@printf "\033[1;31m╔════════════════════════════════════════════════════════════╗\033[0m\n"
	@printf "\033[1;31m║                        DANGER ZONE                         ║\033[0m\n"
	@printf "\033[1;31m╚════════════════════════════════════════════════════════════╝\033[0m\n"
	@echo ""
	@echo "This will permanently delete:"
	@echo "  • All Docker containers"
	@echo "  • All Docker volumes, including the loaded test data (make demo reloads it: about an hour)"
	@echo ""
	@printf "\033[1;33mData size to be removed:\033[0m\n"
	@docker system df -v 2>/dev/null | grep prelude | awk '{print "  " $$1 ": " $$3}' || true
	@echo ""
	@read -p "Type 'DELETE' to confirm permanent data deletion: " confirm; \
	if [ "$$confirm" = "DELETE" ]; then \
		echo ""; \
		printf "\033[1;33mShutting down containers and removing volumes...\033[0m\n"; \
		PROFILE=default docker compose -f ./docker-compose.yml --profile default down -v; \
		echo ""; \
		printf "\033[1;32m✓ Reset complete. All data has been removed.\033[0m\n"; \
	else \
		echo ""; \
		printf "\033[1;32mReset cancelled. No data was deleted.\033[0m\n"; \
	fi

# Complete cleanup: remove containers, volumes, AND images
nuke:
	@printf "\033[1;31mDANGER:\033[0m This will remove all containers, volumes, AND Docker images.\n"
	@echo "This is the most destructive option and will require a full rebuild on next start."
	@read -p "Are you absolutely sure? [y/N] " confirm; \
	if [ "$$confirm" = "y" ] || [ "$$confirm" = "Y" ]; then \
		echo "Nuking everything..."; \
		PROFILE=default docker compose -f ./docker-compose.yml --profile default down -v --rmi all; \
		printf "\n\033[1;32mCleanup finished. All Docker resources removed.\033[0m\n"; \
	else \
		echo "Operation cancelled"; \
	fi

.PHONY: help phase0 demo chat cre eval eval-compare eval-scorecard eval-bootstrap eval-verify eval-approve case-set-view testbed-fingerprint testbed-snapshot testbed-check testbed-export testbed-restore start down restart restart-arranger status rebuild check-space reset nuke
