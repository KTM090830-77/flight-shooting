# Stage 1: Build frontend (dist/) and bundle Node server (server.mjs)
FROM node:22-slim AS builder

WORKDIR /app

# Keep NODE_ENV=development during install so devDependencies (e.g. esbuild)
# are installed, and NEVER pass --omit=optional because Vite 8 (rolldown),
# Tailwind v4 (@tailwindcss/oxide), lightningcss, and esbuild rely on
# optionalDependencies for their Linux native binaries.
ENV NODE_ENV=development
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1

COPY package.json ./
RUN node -e "const fs=require('fs'),p=JSON.parse(fs.readFileSync('package.json','utf8'));if(p.devDependencies){delete p.devDependencies.electron;delete p.devDependencies['electron-builder'];}fs.writeFileSync('package.json',JSON.stringify(p,null,2));" \
  && npm install --no-audit --no-fund

COPY . .
RUN NODE_ENV=production npm run build \
  && npx esbuild server.ts --bundle --platform=node --format=esm --packages=external --outfile=server.mjs

# Stage 2: Minimal production runtime image (fits comfortably in Render Free 512MB RAM)
FROM node:22-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

COPY --from=builder /app/package.json ./
RUN node -e "const fs=require('fs'),p=JSON.parse(fs.readFileSync('package.json','utf8'));delete p.devDependencies;const buildOnly=['@tailwindcss/vite','@types/ws','@vitejs/plugin-react','lucide-react','motion','react','react-dom','tailwindcss','tsx','vite','vite-plugin-pwa'];if(p.dependencies){for(const k of buildOnly)delete p.dependencies[k];}fs.writeFileSync('package.json',JSON.stringify(p,null,2));" \
  && npm install --omit=dev --no-audit --no-fund

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.mjs ./server.mjs
COPY --from=builder /app/electron/mp-server.cjs ./electron/mp-server.cjs

EXPOSE 3000

CMD ["node", "server.mjs"]
