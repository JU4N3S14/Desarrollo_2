# Etapa 1: compila TypeScript con todas las dependencias.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

#Etapa 2: imagen final, solo con lo necesario para ejecutar la app.
FROM node:24-alpine AS final
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000

# Aplica las migraciones pendientes y, si salen bien, arranca la API.
CMD ["sh", "-c", "npm run migration:run:prod && exec node dist/main"]
