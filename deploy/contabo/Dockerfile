# TalentHub ilovasi (Contabo, 2026-12-11). Kontekst — repo ildizi (app/), bu fayl tashqarida turadi.
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev --no-audit --no-fund || npm install --omit=dev --no-audit --no-fund
COPY --chown=node:node . .
RUN chown node:node /app
EXPOSE 3000
USER node
CMD ["node", "server.js"]
