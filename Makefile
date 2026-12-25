# @path Makefile
# @owner infra
# @responsibility Comandos de desenvolvimento — setup, build, test e operações do dia a dia
# @see docs/README.md#quickstart

.PHONY: dev dev-infra dev-frontend backend seed test build logs logs-svc \
        db redis-cli events clean health help

# ─── DESENVOLVIMENTO ─────────────────────────────────────────────────────────

dev: ## Sobe toda a stack (infra + backend + frontend)
	docker compose up --build

dev-infra: ## Sobe apenas infra (postgres, redis, mediamtx, mailhog)
	docker compose up postgres redis mediamtx mailhog

backend: ## Reconstrói e reinicia só o backend (use depois de mudar código Java)
	docker compose up -d --build backend

dev-frontend: ## Sobe apenas o frontend Next.js
	docker compose up frontend

# ─── BANCO DE DADOS ──────────────────────────────────────────────────────────

# As migrations Flyway de todos os módulos rodam quando o backend inicia.

seed: ## Insere dados de desenvolvimento
	docker compose exec postgres \
	  psql -U postgres -d platform -f /docker-entrypoint-initdb.d/99_dev_seed.sql

db: ## Abre psql interativo no container postgres
	docker compose exec postgres psql -U postgres -d platform

redis-cli: ## Abre redis-cli interativo
	docker compose exec redis redis-cli -a $${REDIS_PASSWORD:-changeme_redis}

events: ## Mostra eventos internos pendentes ou com falha
	docker compose exec postgres psql -U postgres -d platform -c \
	  "SELECT topic, event_type, attempts, created_at FROM events.outbox_events WHERE sent_at IS NULL ORDER BY created_at LIMIT 50"

# ─── TESTES ──────────────────────────────────────────────────────────────────

test: ## Roda os testes do backend (precisa do Docker rodando)
	cd backend && mvn test -B --no-transfer-progress

# ─── BUILD ───────────────────────────────────────────────────────────────────

build: ## Build de produção do backend e do frontend
	docker compose build --no-cache

# ─── LOGS ────────────────────────────────────────────────────────────────────

logs: ## Tail de todos os logs
	docker compose logs -f --tail=50

logs-svc: ## Tail de um serviço específico: make logs-svc SVC=backend
	docker compose logs -f --tail=100 $(SVC)

# ─── LIMPEZA ─────────────────────────────────────────────────────────────────

clean: ## Remove volumes e containers (DESTRÓI dados locais)
	@echo "ATENÇÃO: Este comando destrói todos os dados locais (PostgreSQL, Redis, gravações)."
	@echo "Pressione Ctrl+C para cancelar ou aguarde 5 segundos..."
	@sleep 5
	docker compose --profile storage down -v --remove-orphans

# ─── HEALTH CHECK ────────────────────────────────────────────────────────────

health: ## Verifica health de todos os serviços
	@echo "=== Health Check ==="
	@echo "  Backend: $$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/actuator/health 2>/dev/null || echo "DOWN")"
	@echo "  API (nginx): $$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/api/v1/organizations/config?slug=demo 2>/dev/null || echo "DOWN")"
	@echo "  MediaMTX: $$(curl -s -o /dev/null -w "%{http_code}" http://localhost:9997/v3/paths/list 2>/dev/null || echo "DOWN")"
	@echo "  Frontend: $$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000 2>/dev/null || echo "DOWN")"

# ─── AJUDA ───────────────────────────────────────────────────────────────────

help: ## Lista todos os targets disponíveis
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' Makefile | \
	  awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'
