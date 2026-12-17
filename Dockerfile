# Coolify Dockerfile for KING👑-BOT WhatsApp Automation
FROM node:18-alpine

# Install build tools + ffmpeg + system libs needed by sharp / baileys
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    ffmpeg \
    vips-dev \
    fftw-dev \
    cairo-dev \
    pango-dev \
    libjpeg-turbo-dev \
    giflib-dev

WORKDIR /app

# Copy package files first (better layer caching)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

# Rebuild sharp for the linux alpine target (optional, skip if prebuilt available)
RUN npm rebuild sharp --build-from-source 2>/dev/null || true

# Copy the rest of the bot code
COPY . .

# Expose port if you add a web server later (currently bot only)
EXPOSE 20664

# Environment variables (set these in Coolify)
ENV NODE_ENV=production

# Start the bot
CMD ["npm", "start"]
