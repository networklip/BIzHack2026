# ─── Stage 1: Build ──────────────────────────────────────────
FROM node:20-alpine AS build
WORKDIR /app

# Declare build-time args (Vite bakes VITE_* vars at build, not runtime)
ARG VITE_API_URL=http://localhost:8000

# Make them available to the Vite build process as environment variables
ENV VITE_API_URL=$VITE_API_URL

# Note: AI features (chat, insights, PDF summaries) call /api/claude, a serverless
# function that isn't present in this static nginx image — they fall back to
# simulated responses here. Deploy to Vercel with a server-side CLAUDE_API_KEY
# (never VITE_-prefixed) to enable live Claude responses.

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
