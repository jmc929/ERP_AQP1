FROM node:22-alpine

WORKDIR /app

# Copiar package files e instalar dependencias (incluyendo devDeps para prisma generate)
COPY package*.json ./
RUN npm ci

# Copiar el código fuente (incluye prisma/schema.prisma)
COPY . .

# Generar el cliente Prisma dentro del contenedor
RUN npx prisma generate

# Nota: No ejecutamos npm prune --omit=dev para conservar el CLI de Prisma
# disponible en runtime y aplicar migraciones automaticamente al iniciar.

ENV NODE_ENV=production
EXPOSE 4000

CMD ["npm", "run", "start:docker"]
