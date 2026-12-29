FROM node:22-alpine

ENV NODE_ENV=production

WORKDIR /usr/src/app

# Install dependencies first so this layer is cached between code changes
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src

# Run as the non-root user provided by the base image
USER node

EXPOSE 5000

CMD ["node", "src/server.js"]
