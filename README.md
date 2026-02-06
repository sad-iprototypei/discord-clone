# Discord Clone - Full-Stack Chat Application

A Discord-like real-time chat application built with microservices architecture, featuring a web client and native Windows desktop application.

## 📋 Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Quick Start](#quick-start)
- [Installation](#installation)
- [Windows Desktop Client](#windows-desktop-client)
- [API Documentation](#api-documentation)
- [Development](#development)
- [Testing](#testing)
- [Contributing](#contributing)

## ✨ Features

### Core Features
- 🔐 **Authentication** - JWT-based auth with refresh tokens
- 💬 **Real-time Messaging** - WebSocket-powered instant messaging
- 🏢 **Servers/Guilds** - Create and join communities
- 📺 **Channels** - Text channels organized by guilds
- 🔍 **Message Search** - Elasticsearch-powered full-text search
- 📎 **File Sharing** - MinIO S3-compatible object storage
- 🎙️ **Voice Ready** - WebRTC infrastructure for voice/video (media-service)
- 🔔 **Notifications** - Real-time push notifications
- 👥 **Friends System** - Add friends, manage relationships

### Technical Features
- 🐳 **Dockerized** - All services containerized
- 🔧 **Microservices** - Scalable service architecture
- 🔄 **API Gateway** - Single entry point with proxy routing
- 💾 **Multiple Databases** - PostgreSQL + Redis + Elasticsearch
- 🌐 **Cross-Platform** - Web + Windows Desktop App

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Clients                               │
├──────────────┬──────────────────┬───────────────────────────┤
│  Web Client  │  Windows Desktop │      (Future: Mobile)     │
│   (React)    │    (Electron)    │                           │
└──────┬───────┴────────┬─────────┴───────────┬───────────────┘
       │                │                     │
       └────────────────┴──────────┬──────────┘
                                   │
                    ┌──────────────▼──────────────┐
                    │      API Gateway (3000)      │
                    │      Express + Proxy         │
                    └──────────────┬──────────────┘
                                   │
        ┌──────────────────────────┼──────────────────────────┐
        │                          │                          │
┌───────▼────────┐    ┌────────────▼─────────┐   ┌────────────▼──────┐
│ User Service   │    │   Chat Service       │   │ Realtime Service  │
│ Port: 3001     │    │   Port: 3002         │   │ Port: 3004        │
│ - Auth         │    │ - Messages           │   │ - WebSockets      │
│ - Users        │    │ - Channels           │   │ - Presence        │
│ - Guilds       │    │ - Search             │   │ - Notifications   │
└────────────────┘    └──────────────────────┘   └───────────────────┘
        │                          │
        └──────────┬───────────────┘
                   │
    ┌──────────────┼──────────────┬────────────────┐
    │              │              │                │
┌───▼────┐   ┌────▼────┐   ┌─────▼─────┐   ┌──────▼──────┐
│PostgreSQL│   │  Redis  │   │Elasticsearch│   │    MinIO    │
│ 5432    │   │  6379   │   │   9200     │   │ 9000/9001   │
└─────────┘   └─────────┘   └─────────────┘   └─────────────┘
```

### Services Overview

| Service | Port | Description | Dependencies |
|---------|------|-------------|--------------|
| Gateway | 3000 | API Gateway & Proxy | Redis |
| User Service | 3001 | Auth, Users, Guilds, Friends | PostgreSQL, Redis |
| Chat Service | 3002 | Messages, Channels, Search | PostgreSQL, Redis, Elasticsearch |
| Realtime Service | 3004 | WebSockets, Presence | Redis |
| Media Service | 3003 | File uploads, WebRTC | MinIO, Redis |

## 🚀 Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 18+ (for local development)
- Git

### Start All Services

```bash
# Clone and enter directory
cd /opt/discord

# Start all backend services
docker compose up -d

# Verify services are running
docker compose ps
```

### Access Points

| Service | URL | Description |
|---------|-----|-------------|
| API Gateway | http://localhost:3000 | Main API endpoint |
| Web Client | http://localhost:5173 | React web application |
| PostgreSQL | localhost:5432 | Database |
| Redis | localhost:6379 | Cache & Pub/Sub |
| Elasticsearch | http://localhost:9200 | Search engine |
| MinIO Console | http://localhost:9001 | Object storage UI |

## 📦 Installation

### Backend Services (Docker)

```bash
# Start infrastructure and services
docker compose up -d

# View logs
docker compose logs -f

# Stop all services
docker compose down
```

### Web Client (Development)

```bash
cd client
npm install
npm run dev
```

### Production Build

```bash
# Build all services
docker compose -f docker-compose.yml build

# Or build specific service
docker compose build user-service
```

## 🪟 Windows Desktop Client

A native Windows 10/11 desktop application built with Electron.

### Build Windows Client

**Option 1: One-Click Build (Windows)**
```cmd
cd electron-client
build-windows.bat
```

**Option 2: Manual Build**
```bash
cd electron-client
npm install
npm run dist
```

### Output Files

After building, find the executables in `electron-client/dist/`:

| File | Size | Description |
|------|------|-------------|
| `Discord Clone Setup.exe` | ~80MB | Full installer with shortcuts |
| `Discord Clone.exe` | ~80MB | Portable executable |
| `Discord Clone-1.0.0-win-x64.zip` | ~80MB | Portable zip archive |

### System Requirements
- Windows 10 (64-bit) or Windows 11
- 4GB RAM minimum
- 200MB free disk space

## 📚 API Documentation

### Authentication

```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "username": "username",
  "password": "password123"
}
```

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

### WebSocket Connection

```javascript
const socket = io('ws://localhost:3004', {
  auth: { token: 'your-jwt-token' }
});

// Join a guild
socket.emit('JOIN_GUILD', 'guild-id');

// Join a channel
socket.emit('JOIN_CHANNEL', 'channel-id');

// Send typing indicator
socket.emit('TYPING_START', { channelId: 'channel-id' });

// Listen for messages
socket.on('MESSAGE_CREATE', (message) => {
  console.log('New message:', message);
});
```

## 🛠️ Development

### Project Structure

```
discord/
├── client/                 # React web application
│   ├── src/
│   │   ├── components/    # UI components
│   │   ├── pages/         # Page components
│   │   ├── stores/        # Zustand state management
│   │   └── lib/           # API utilities
│   └── package.json
├── electron-client/       # Windows desktop app
│   ├── main.js           # Electron main process
│   ├── preload.js        # Preload script
│   └── build-windows.bat # Build script
├── services/              # Backend microservices
│   ├── gateway/          # API Gateway
│   ├── user-service/     # User management
│   ├── chat-service/     # Messaging
│   ├── realtime-service/ # WebSockets
│   └── media-service/    # Files & WebRTC
├── init-scripts/         # Database initialization
└── docker-compose.yml    # Service orchestration
```

### Environment Variables

Create `.env` files in each service directory:

```env
# Common
NODE_ENV=development
JWT_SECRET=your-secret-key

# Database
DATABASE_URL=postgresql://discord:discord_secret@postgres:5432/discord
REDIS_URL=redis://redis:6379

# Elasticsearch
ELASTICSEARCH_URL=http://elasticsearch:9200

# MinIO
MINIO_ENDPOINT=minio
MINIO_PORT=9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
```

## 🧪 Testing

```bash
# Run tests for a specific service
cd services/user-service
npm test

# Run all tests
./run-tests.sh
```

## 🔧 Troubleshooting

### Services Won't Start

```bash
# Check logs
docker compose logs [service-name]

# Restart specific service
docker compose restart user-service

# Reset everything
docker compose down -v
docker compose up -d
```

### Database Connection Issues

```bash
# Check PostgreSQL health
docker exec discord_postgres pg_isready -U discord

# Run init scripts manually
docker exec -i discord_postgres psql -U discord < init-scripts/01-init.sql
```

### WebSocket Connection Failed

- Ensure realtime-service is running: `docker ps | grep realtime`
- Check Redis connection: `docker exec discord_redis redis-cli ping`

## 📄 License

MIT License - see LICENSE file for details

## 🙏 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📞 Support

For issues and questions:
- Check [BUILD_README.md](electron-client/BUILD_README.md) for Windows build issues
- Check [INSTALL_AND_TEST.md](INSTALL_AND_TEST.md) for installation guide
- Open an issue on GitHub

---

Built with ❤️ using Node.js, React, PostgreSQL, Redis, and Electron
