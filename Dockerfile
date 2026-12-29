# The application: the Node server, which also serves the built Angular app.
FROM node:24-slim AS build
WORKDIR /app
# The translator only uses the processor.
ENV ONNXRUNTIME_NODE_INSTALL_CUDA=skip
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci
COPY server server
COPY web web
COPY scripts/sentry-maps.mjs scripts/
RUN npm run build
# Without these three nothing is uploaded. A failed upload does not stop the publication.
ARG SENTRY_AUTH_TOKEN SENTRY_ORG SENTRY_PROJECT_WEB
RUN node scripts/sentry-maps.mjs || echo "AVISO: no se han subido los mapas del código a Sentry"
RUN find web/dist -name '*.map' -delete && npm prune --omit=dev --workspace server --include-workspace-root
# Packages whose version differs from the web's are kept apart, in the server's own folder.
RUN mkdir -p server/node_modules

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 AUDIO_DIR=/data/audio MODELS_DIR=/data/models DICTIONARY_DIR=/data/dictionaries
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/server/package.json server/
COPY --from=build /app/server/node_modules server/node_modules
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/server/content server/content
COPY --from=build /app/server/database server/database
COPY --from=build /app/web/dist/web/browser web/dist/web/browser
RUN mkdir /data && chown node /data
USER node
# Loads Sentry before the app when .env has its key. An option of Node and not of the command, so that the
# process that reads Excel files does not inherit it.
ENV NODE_OPTIONS="--import /app/server/dist/instrument.js"
EXPOSE 3000
CMD ["node", "server/dist/main.js"]
