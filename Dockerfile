FROM node:24-bookworm-slim

RUN corepack enable && corepack prepare pnpm@12.29.0 --activate
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile

EXPOSE 4020
CMD ["pnpm", "demo"]
