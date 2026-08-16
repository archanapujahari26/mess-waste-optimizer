FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
COPY . .
EXPOSE 3000
CMD ["node", "dashboard/server.js"]
