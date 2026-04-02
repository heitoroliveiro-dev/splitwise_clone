FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

EXPOSE 19006
EXPOSE 8081

CMD ["npm", "run", "web", "--", "--clear", "--localhost"]