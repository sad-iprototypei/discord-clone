# Installation and Testing Guide

## Prerequisites

1. **Install Node.js (v18 or higher)**
   - Download from: https://nodejs.org/en/download/
   - Or use nvm: `nvm install 20`

2. **Install Docker & Docker Compose**
   - Download from: https://docs.docker.com/get-docker/

## Step 1: Install Dependencies

Open terminal and run:

```bash
# Navigate to the project directory
cd /opt/discord

# Install root dependencies (concurrently)
npm install

# Install all service dependencies
npm run install:all
```

Or install individually:
```bash
# Install User Service dependencies
cd services/user-service
npm install

# Install Chat Service dependencies
cd ../chat-service
npm install

# Install Real-time Service dependencies
cd ../realtime-service
npm install

# Install Media Service dependencies
cd ../media-service
npm install

# Install Gateway dependencies
cd ../gateway
npm install

# Install Client dependencies
cd ../../client
npm install

# Go back to root
cd ..
```

## Step 2: Start Infrastructure (Docker)

```bash
# Start PostgreSQL, Redis, MinIO, Elasticsearch
docker-compose up -d postgres redis minio elasticsearch

# Wait for services to be ready (about 30 seconds)
docker-compose ps
```

## Step 3: Run with Docker Compose (Full Stack)

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down
```

## Step 4: Run Unit Tests

### Run all tests:
```bash
npm test
```

### Run tests for specific services:
```bash
# User Service tests only
npm run test:user

# Chat Service tests only
npm run test:chat

# With coverage report
npm run test:coverage
```

### Or use the bash script:
```bash
bash run-tests.sh
```

## Expected Test Results

### User Service Tests (52 tests)
```
✓ Auth Routes
  ✓ POST /api/v1/auth/register - should register a new user successfully
  ✓ POST /api/v1/auth/register - should return 409 if user already exists
  ✓ POST /api/v1/auth/register - should return 400 for invalid email
  ✓ POST /api/v1/auth/register - should return 400 for weak password
  ✓ POST /api/v1/auth/register - should return 400 for short username
  ✓ POST /api/v1/auth/login - should login successfully with valid credentials
  ✓ POST /api/v1/auth/login - should return 401 for invalid email
  ✓ POST /api/v1/auth/login - should return 401 for invalid password
  ✓ POST /api/v1/auth/login - should return 200 with requires2FA for 2FA enabled user
  ✓ POST /api/v1/auth/refresh - should refresh tokens successfully
  ✓ POST /api/v1/auth/refresh - should return 401 without refresh token
  ✓ POST /api/v1/auth/refresh - should return 401 for invalid refresh token
  ✓ POST /api/v1/auth/logout - should logout successfully
  ✓ POST /api/v1/auth/logout - should handle logout without token
  ✓ GET /api/v1/auth/me - should return current user with valid token
  ✓ GET /api/v1/auth/me - should return 401 without authorization header

✓ Users Routes
  ✓ GET /api/v1/users/me - should return current user profile
  ✓ GET /api/v1/users/me - should return 404 if user not found
  ✓ PATCH /api/v1/users/me - should update user profile
  ✓ PATCH /api/v1/users/me - should update user status
  ✓ PATCH /api/v1/users/me - should return 400 for no fields to update
  ✓ PATCH /api/v1/users/me - should return 400 for invalid status
  ✓ GET /api/v1/users/:userId - should return user by ID
  ✓ GET /api/v1/users/:userId - should return 404 for non-existent user
  ✓ GET /api/v1/users - should search users
  ✓ GET /api/v1/users - should return all users except current when no query
  ✓ GET /api/v1/users - should support pagination
  ✓ DELETE /api/v1/users/me - should delete user account

✓ Guilds Routes
  ✓ POST /api/v1/guilds - should create a new guild
  ✓ POST /api/v1/guilds - should return 400 for invalid guild name
  ✓ GET /api/v1/guilds - should return user guilds
  ✓ GET /api/v1/guilds/:guildId - should return guild by ID
  ✓ GET /api/v1/guilds/:guildId - should return 403 if not a member
  ✓ GET /api/v1/guilds/:guildId - should return 404 for non-existent guild
  ✓ PATCH /api/v1/guilds/:guildId - should update guild as owner
  ✓ PATCH /api/v1/guilds/:guildId - should return 403 if not owner
  ✓ DELETE /api/v1/guilds/:guildId - should delete guild as owner
  ✓ GET /api/v1/guilds/:guildId/members - should return guild members
  ✓ POST /api/v1/guilds/:guildId/invites - should create invite
  ✓ POST /api/v1/guilds/invites/:code - should join guild with valid invite
  ✓ POST /api/v1/guilds/invites/:code - should return 404 for invalid invite
```

### Chat Service Tests (18 tests)
```
✓ Messages Routes
  ✓ GET /api/v1/messages/:channelId - should return messages from channel
  ✓ GET /api/v1/messages/:channelId - should support pagination with before parameter
  ✓ GET /api/v1/messages/:channelId - should return 403 without channel access
  ✓ POST /api/v1/messages/:channelId - should create a new message
  ✓ POST /api/v1/messages/:channelId - should return 400 for empty content
  ✓ POST /api/v1/messages/:channelId - should return 400 for content too long
  ✓ POST /api/v1/messages/:channelId - should return 429 when rate limited
  ✓ PATCH /api/v1/messages/:channelId/:messageId - should edit own message
  ✓ PATCH /api/v1/messages/:channelId/:messageId - should return 403 when editing other user message
  ✓ PATCH /api/v1/messages/:channelId/:messageId - should return 404 for non-existent message
  ✓ DELETE /api/v1/messages/:channelId/:messageId - should delete own message
  ✓ DELETE /api/v1/messages/:channelId/:messageId - should return 404 for non-existent message
  ✓ POST /api/v1/messages/:channelId/:messageId/reactions - should add reaction to message
  ✓ POST /api/v1/messages/:channelId/:messageId/reactions - should return 400 without emoji
  ✓ DELETE /api/v1/messages/:channelId/:messageId/reactions/:emoji - should remove reaction from message
  ✓ DELETE /api/v1/messages/:channelId/:messageId/reactions/:emoji - should return 404 for non-existent reaction
```

## Test Coverage

The tests cover:
- **Authentication**: Registration, login, logout, token refresh, 2FA
- **Authorization**: Permission checks, ownership validation
- **Validation**: Input validation, email format, password strength
- **Error Handling**: 400, 401, 403, 404, 409, 429 responses
- **CRUD Operations**: Create, read, update, delete for all entities
- **Rate Limiting**: Message rate limiting
- **Transactions**: Database transaction handling

## Troubleshooting

### If tests fail with "Cannot find module":
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

### If tests fail with database errors:
```bash
# Reset Docker containers
docker-compose down -v
docker-compose up -d postgres redis minio elasticsearch
```

### If you see "jest: command not found":
```bash
# Install jest globally
npm install -g jest

# Or run through npx
npx jest
```

## Running Individual Test Files

```bash
# User Service
cd services/user-service
npx jest src/__tests__/auth.test.ts
npx jest src/__tests__/users.test.ts
npx jest src/__tests__/guilds.test.ts

# Chat Service
cd services/chat-service
npx jest src/__tests__/messages.test.ts
```

## Coverage Report

After running tests with coverage:
```bash
npm run test:coverage
```

View coverage reports:
- User Service: `services/user-service/coverage/lcov-report/index.html`
- Chat Service: `services/chat-service/coverage/lcov-report/index.html`

Open in browser to see detailed coverage breakdown.

## Development Mode

Run services in development mode (with hot reload):
```bash
# Terminal 1: Start infrastructure
docker-compose up -d postgres redis minio elasticsearch

# Terminal 2: Run all services
npm run dev:services
```

Or run individually:
```bash
# User Service
cd services/user-service && npm run dev

# Chat Service
cd services/chat-service && npm run dev

# Real-time Service
cd services/realtime-service && npm run dev

# Gateway
cd services/gateway && npm run dev

# Client
cd client && npm run dev
```

## Accessing the Application

- **Client**: http://localhost:5173
- **API Gateway**: http://localhost:3000
- **MinIO Console**: http://localhost:9001 (minioadmin/minioadmin)
