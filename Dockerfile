# syntax=docker/dockerfile:1
# Official multi-architecture image digests verified on 2026-11-26.
FROM node:24.18.0-bookworm-slim@sha256:6f7b03f7c2c8e2e784dcf9295400527b9b1270fd37b7e9a7285cf83b6951452d AS node-base

FROM node-base AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 TRADEX_STANDALONE=true
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN mkdir -p public && npm run build -- --webpack

FROM python:3.14.6-slim-bookworm@sha256:4c92ffcde4dd6f1ff72a24518f49fd4990b27134987dfa31a733badde66df9f8 AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates libstdc++6 libatomic1 tini \
    && rm -rf /var/lib/apt/lists/*
COPY --from=node-base /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY requirements.txt /tmp/requirements.txt
RUN python -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir -r /tmp/requirements.txt \
    && rm /tmp/requirements.txt \
    && groupadd --gid 10001 tradex \
    && useradd --uid 10001 --gid tradex --no-create-home --home-dir /app tradex
COPY --from=builder --chown=10001:10001 /app/.next/standalone ./
COPY --from=builder --chown=10001:10001 /app/.next/static ./.next/static
COPY --from=builder --chown=10001:10001 /app/public ./public
COPY --chown=10001:10001 python/runner.py ./python/runner.py
COPY --chown=10001:10001 python/backtesting ./python/backtesting
COPY --chown=10001:10001 python/strategies ./python/strategies
COPY --chown=10001:10001 deployment/container-entrypoint.mjs ./deployment/container-entrypoint.mjs
RUN mkdir -p .cache/tradex-agent-lab .cache/tradex-market .cache/python-lab .next/cache && chown -R 10001:10001 .cache .next/cache
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=10000 \
    TRADEX_PYTHON_EXECUTABLE=/opt/venv/bin/python \
    PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
USER 10001:10001
EXPOSE 10000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health',{signal:AbortSignal.timeout(4000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "deployment/container-entrypoint.mjs"]
