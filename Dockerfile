# Stage 1: Build Vite static bundle
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Lightweight Node production server (serves dist/ + /api/chat Groq proxy)
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=10000
ENV GROQ_MODEL=openai/gpt-oss-120b

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server ./server

EXPOSE 10000

CMD ["node", "server/prodServer.js"]
