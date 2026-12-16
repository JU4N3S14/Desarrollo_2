# Etapa 1: compila Angular.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build -- --configuration production,docker

# Etapa 2: nginx entrega los archivos compilados.
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build app/dist/frontend/browser /usr/share/nginx/html
EXPOSE 80