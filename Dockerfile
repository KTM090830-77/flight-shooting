FROM node:22-slim

WORKDIR /app

ENV NODE_ENV=production
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1
ENV PORT=3000

COPY package*.json ./
RUN npm ci --omit=optional || npm install --omit=optional

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["npx", "tsx", "server.ts"]
