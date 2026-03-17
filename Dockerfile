# ─── Stage 1: Build ──────────────────────────────────────────
FROM node:20-alpine AS build
WORKDIR /app

# Declare build-time args (Vite bakes VITE_* vars at build, not runtime)
ARG VITE_API_URL=http://localhost:8000
ARG VITE_CLAUDE_API_KEY=""

# Make them available to the Vite build process as environment variables
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_CLAUDE_API_KEY=$VITE_CLAUDE_API_KEY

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
