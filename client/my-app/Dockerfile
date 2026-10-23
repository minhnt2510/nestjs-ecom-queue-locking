# Frontend Vendaria: build Vite rồi phục vụ bằng Caddy (Caddy đồng thời làm HTTPS + reverse proxy cho API).
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Địa chỉ API được nhúng vào bản build, ví dụ https://api.1-2-3-4.sslip.io
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM caddy:2-alpine
COPY --from=build /app/dist /srv
