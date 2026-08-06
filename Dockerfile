FROM node:20-alpine
WORKDIR /app
COPY nodeserver/package*.json ./
RUN npm install
COPY . .
EXPOSE 8000
CMD ["npm", "start", "--prefix", "nodeserver"]
