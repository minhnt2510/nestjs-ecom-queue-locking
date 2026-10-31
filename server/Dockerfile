# Backend Vendaria (NestJS + Prisma). Build và chạy trên cùng image để có Prisma CLI cho `migrate deploy`.
FROM node:24-bookworm-slim

WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Chỉ dùng lúc build (prisma generate cần biến này tồn tại); lúc chạy compose truyền DATABASE_URL thật.
ARG BUILD_DATABASE_URL=postgresql://build:build@localhost:5432/build

COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN DATABASE_URL=$BUILD_DATABASE_URL npm ci

COPY . .
# Prisma client sinh ra rất lớn: tsc cần hơn 2 GB heap mặc định của Node.
RUN DATABASE_URL=$BUILD_DATABASE_URL npx prisma generate \
  && DATABASE_URL=$BUILD_DATABASE_URL NODE_OPTIONS=--max-old-space-size=4096 npm run build \
  && mkdir -p uploads private-storage

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# Áp migration còn thiếu rồi mới mở server.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/main.js"]
