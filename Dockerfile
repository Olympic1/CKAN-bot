FROM node:24-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package.json yarn.lock ./
RUN yarn install --production --frozen-lockfile --ignore-scripts && yarn cache clean

COPY src ./src

# The database has to survive an update, so it is kept in a volume.
RUN mkdir data && chown node:node data
VOLUME /app/data

USER node
# Started without Yarn, so the bot itself receives the signal to stop.
CMD ["node", "src/index.ts"]
