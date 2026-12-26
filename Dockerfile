FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && npm prune --omit=dev && rm -rf .next/cache

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/scripts/check-production.mjs /app/scripts/store-worker.mjs /app/scripts/ops-check.mjs ./scripts/
COPY --from=build /app/src/lib/cloudinary.mjs /app/src/lib/store-alerts.mjs /app/src/lib/store-worker.mjs ./src/lib/
RUN mkdir -p uploads .next/cache && chown node:node uploads .next/cache
VOLUME ["/app/uploads"]
USER node
EXPOSE 3000
CMD ["npm", "run", "start"]
