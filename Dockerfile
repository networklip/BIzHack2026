# ─── Stage 1: Build ──────────────────────────────────────────
FROM node:24-alpine AS build
WORKDIR /app

# Optional: a live meter WebSocket. Vite bakes VITE_* vars in at build time.
# Without it the on-device simulator is the data source (the default).
ARG VITE_WS_URL=
ENV VITE_WS_URL=$VITE_WS_URL

# The AI assistant's Claude proxy (api/claude.js) is a Vercel function and is not part of
# this static image; the app detects that and answers on-device. Deploy to Vercel with a
# server-side CLAUDE_API_KEY (never VITE_-prefixed) for Claude answers.

COPY package*.json ./
RUN npm ci --prefer-offline

COPY . .
RUN npm run build

# ─── Stage 2: Serve ──────────────────────────────────────────
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 3000
CMD ["nginx", "-g", "daemon off;"]
