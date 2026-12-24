FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY src ./src
RUN npm run build

FROM python:3.12-slim AS runtime
WORKDIR /app
RUN useradd --system --create-home matchlens
COPY requirements-server.txt ./
RUN pip install --no-cache-dir -r requirements-server.txt
COPY server ./server
COPY --from=build /app/dist ./dist
USER matchlens
ENV PORT=8000
EXPOSE 8000
CMD ["sh","-c","exec uvicorn server.app:app --host 0.0.0.0 --port ${PORT}"]
