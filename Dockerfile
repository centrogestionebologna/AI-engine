# Free backend: Node + FFmpeg on Render (no card required for the free web service).
FROM node:20-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
ENV FFMPEG_PATH=/usr/bin/ffmpeg
ENV SERVER_RUNTIME=1
ENV RENDER_CONCURRENCY=1
ENV RENDER_WIDTH=720
ENV RENDER_PRESET=veryfast

COPY package.json package-lock.json ./
COPY functions/package.json functions/
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/

RUN npm ci --ignore-scripts

COPY . .
RUN npm run build -w @app/shared && npm run build:server -w @app/functions

EXPOSE 8080
CMD ["node", "functions/lib/server.js"]
