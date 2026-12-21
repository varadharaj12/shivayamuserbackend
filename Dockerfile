FROM node:20-alpine

ENV NODE_ENV=production
ENV PORT=5000
WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY --chown=node:node server.js ./server.js
USER node

EXPOSE 5000
CMD ["node", "server.js"]
