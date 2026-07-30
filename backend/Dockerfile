FROM node:20-alpine

RUN apk add --no-cache openssl1.1-compat

WORKDIR /app

COPY package*.json ./

RUN npm install --no-audit --no-fund

COPY prisma ./prisma/
RUN npx prisma generate

COPY . .

RUN npm run build

EXPOSE 5000

CMD ["npm", "start"]
