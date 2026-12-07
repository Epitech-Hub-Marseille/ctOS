# Console image: Vite build served by nginx, which also proxies /api and /ws to the server.
# The contract repo is passed as the named context "contract" (see docker-compose.yml).
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=contract . ctos-api-contract
RUN cd ctos-api-contract && rm -rf node_modules dist && npm ci && npm run build
COPY package.json package-lock.json ctos-console/
RUN cd ctos-console && npm ci
COPY . ctos-console/
RUN cd ctos-console && npm run build

FROM nginx:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/site.conf /etc/nginx/ctos-site.conf
COPY --from=build /app/ctos-console/dist /usr/share/nginx/html
EXPOSE 80
