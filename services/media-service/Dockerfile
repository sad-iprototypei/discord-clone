FROM node:20-alpine

# Install Python and build tools for mediasoup
RUN apk add --no-cache python3 py3-pip make g++ linux-headers

WORKDIR /app

# Install dependencies first (for better caching)
COPY package*.json ./
RUN npm install

# Copy source code
COPY . .

# Build TypeScript
RUN npm run build

# Expose port
EXPOSE 3003

# Start the service
CMD ["npm", "start"]
