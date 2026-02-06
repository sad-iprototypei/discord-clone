Kimi: Here's a comprehensive, production-grade prompt for building a Discord-like application with advanced features including screen sharing:

---

## **Prompt: Production-Grade Real-Time Communication Platform**

Build an enterprise-ready, scalable communication platform with server and client components supporting real-time messaging, voice/video calls, and screen sharing. Design for high availability, security, and horizontal scalability.

### **1. System Architecture & Infrastructure**

**Microservices Structure:**
- **API Gateway**: Kong/AWS API Gateway/Nginx with rate limiting, authentication, request routing
- **Real-time Service**: WebSocket cluster with Redis Pub/Sub for horizontal scaling
- **Media Service**: SFU (Selective Forwarding Unit) for voice/video/screen sharing using mediasoup or Janus
- **Chat Service**: Message processing, history, search (Elasticsearch)
- **User Service**: Authentication, profiles, presence, relationships
- **File Service**: S3-compatible storage with CDN integration
- **Notification Service**: Push notifications, email, webhooks
- **Analytics Service**: Logging, metrics, monitoring

**Infrastructure:**
- Docker containerization with Kubernetes orchestration
- CI/CD pipelines (GitHub Actions/GitLab CI)
- Terraform/CloudFormation for infrastructure as code
- Monitoring: Prometheus, Grafana, ELK stack
- Tracing: Jaeger/Zipkin for distributed tracing

---

### **2. Backend Services**

#### **A. API Gateway & Load Balancing**
- JWT validation at gateway level
- Rate limiting: 100 req/min per user, burst handling
- Circuit breaker pattern for downstream services
- WebSocket upgrade handling with sticky sessions

#### **B. Real-time Communication Service (WebSocket)**
- **Socket.io Cluster** with Redis adapter
- Connection management: heartbeat (30s), reconnection (exponential backoff)
- Room-based architecture:
  - User-specific rooms (`user:${userId}`)
  - Guild rooms (`guild:${guildId}`)
  - Channel rooms (`channel:${channelId}`)
- Event types:
  - `MESSAGE_CREATE`, `MESSAGE_UPDATE`, `MESSAGE_DELETE`
  - `TYPING_START`, `TYPING_STOP`
  - `PRESENCE_UPDATE`, `GUILD_MEMBER_UPDATE`
  - `VOICE_STATE_UPDATE`, `SCREEN_SHARE_START/STOP`

#### **C. Media Service (SFU - Selective Forwarding Unit)**
- **Core**: mediasoup (Node.js/Rust/C++) or Pion (Go)
- **Features**:
  - VP8/VP9/H.264 codec support with simulcast
  - Adaptive bitrate (ABR) based on network conditions
  - **Screen Sharing**: 
    - High-quality screen capture (1080p/30fps minimum)
    - Application window vs full screen selection
    - Audio sharing option (system audio + mic mixing)
    - Pause/resume functionality
    - Participant annotation tools (optional)
  - Voice Activity Detection (VAD)
  - Noise suppression, echo cancellation
- **Architecture**:
  - Worker processes for media handling
  - PipeToRouter for inter-worker communication
  - Recording capabilities (optional)

#### **D. Chat Service**
- **Database**: PostgreSQL (primary) + Redis (caching hot channels)
- **Message Schema**:
  ```sql
  messages (
    id BIGSERIAL PRIMARY KEY,
    channel_id BIGINT REFERENCES channels(id),
    author_id BIGINT REFERENCES users(id),
    content TEXT,
    embeds JSONB,
    attachments JSONB,
    message_reference BIGINT REFERENCES messages(id), -- replies
    edited_at TIMESTAMP,
    deleted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
  );
  -- Indexes: channel_id + created_at (DESC), author_id, full-text search
  ```
- **Features**:
  - Message editing history (audit log)
  - Soft delete with retention policy
  - Rich embeds (OpenGraph parsing)
  - Markdown rendering with sanitization (DOMPurify)
  - Bulk message fetch with cursor pagination
  - Message search with Elasticsearch (fuzzy matching, filters)

#### **E. User & Guild Service**
- **Authentication**:
  - OAuth2 (Google, GitHub, Discord)
  - MFA/2FA (TOTP via authenticator apps)
  - Password hashing: Argon2id
  - Session management with Redis (TTL 7 days)
  - Refresh token rotation
- **Guild Management**:
  - Roles with permission bitfields (Discord-style)
  - Channel permission overwrites
  - Audit logs for all admin actions
  - Invite system with expirations and max uses
  - Bans/kicks with reason logging

#### **F. File Service**
- Upload presigned URLs (direct-to-S3)
- File validation: type, size (max 100MB for free tier, 500MB for premium)
- Virus scanning (ClamAV integration)
- Thumbnail generation for images/videos
- CDN integration (CloudFront/Cloudflare)

#### **G. Presence & Notification Service**
- Presence states: `online`, `idle`, `dnd`, `offline`, `invisible`
- Status messages (custom activity)
- Push notifications via Firebase/APNs
- Email notifications for mentions (configurable)
- Notification preferences per channel/guild

---

### **3. Frontend Client**

#### **A. Tech Stack**
- **Framework**: React 18+ with TypeScript
- **State Management**: Zustand (client) + React Query (server state)
- **Styling**: Tailwind CSS + CSS Modules
- **Build**: Vite with SWC for fast compilation
- **Desktop**: Electron (optional) or Tauri for native wrapper

#### **B. Architecture Patterns**
- **Component Structure**:
  ```
  src/
  ├── components/          # Reusable UI components
  │   ├── ui/             # Shadcn/Radix primitives
  │   └── domain/         # Chat-specific components
  ├── features/           # Feature-based modules (auth, guilds, chat)
  ├── hooks/              # Custom React hooks
  ├── lib/                # Utilities, API clients
  ├── stores/             # Zustand state slices
  └── workers/            # Web Workers for heavy tasks
  ```
- **Performance**:
  - Virtual scrolling for message lists (react-window)
  - Image lazy loading with blur placeholders
  - Code splitting by route
  - Service Worker for offline support (background sync)

#### **C. UI/UX Design**
- **Layout** (Discord-inspired but distinct):
  - **Left Sidebar**: Server list with unread indicators, folder organization
  - **Second Sidebar**: Channel list with categories, voice channel participants
  - **Main Content**: Chat area with rich text input, member list sidebar
  - **Floating Elements**: User settings, modals, tooltips, context menus
- **Theming**: 
  - CSS variables for dynamic themes
  - Dark/Light/OLED modes
  - Custom accent colors per guild
- **Accessibility**: 
  - WCAG 2.1 AA compliance
  - Keyboard navigation, screen reader support
  - Reduced motion preferences

#### **D. Real-time Features**
- **Optimistic UI**: Instant message sending with rollback on error
- **Infinite Scroll**: Bidirectional virtual scrolling for message history
- **Live Indicators**: Typing users, read receipts, online status
- **Connection State**: Visual indicators for WebSocket status, reconnection UI

#### **E. Media & Screen Sharing**
- **Voice/Video UI**:
  - Grid layout (up to 49 participants with pagination)
  - Spotlight/pinning functionality
  - Screen share priority (large tile when active)
  - Picture-in-picture mode
- **Screen Sharing Controls**:
  - Source selection (entire screen, window, browser tab)
  - Audio sharing toggle
  - Quality settings (resolution/fps)
  - Pause/Resume buttons
  - Drawing/annotation overlay (optional)
- **WebRTC Handling**:
  - Device selection (camera/mic)
  - Permission management
  - Echo test before joining
  - Network quality indicator

---

### **4. Advanced Features**

#### **A. Security**
- End-to-end encryption for DMs (Signal Protocol or similar)
- Content Security Policy (CSP) headers
- SQL injection prevention (ORM parameterized queries)
- XSS protection (input sanitization, output encoding)
- DDoS protection (Cloudflare/AWS Shield)
- GDPR/CCPA compliance (data export, deletion)

#### **B. Scalability**
- Database read replicas for query distribution
- Message sharding by guild_id for write scaling
- CDN for static assets and user uploads
- Horizontal scaling of media servers based on load
- Caching strategy: Redis for hot data, CDN for static

#### **C. Analytics & Moderation**
- **Automated Moderation**:
  - AI-based toxicity detection (Perspective API)
  - Spam/flood protection
  - Regex-based automod rules
  - Slow mode, verification levels
- **Admin Dashboard**:
  - Real-time analytics (DAU, message volume)
  - Moderation queue for reports
  - Server insights (growth, engagement)

#### **D. Extensibility**
- **Bot API**: Webhook-based bots with slash commands
- **OAuth2 Apps**: Third-party integrations
- **Plugin System**: Client-side extension API (if Electron)

---

### **5. API Specifications**

**Authentication Endpoints:**
```
POST   /api/v1/auth/register
POST   /api/v1/auth/login
POST   /api/v1/auth/refresh
POST   /api/v1/auth/logout
POST   /api/v1/auth/mfa/enable
GET    /api/v1/auth/me
```

**Guild Endpoints:**
```
GET    /api/v1/guilds
POST   /api/v1/guilds
GET    /api/v1/guilds/:id
PATCH  /api/v1/guilds/:id
DELETE /api/v1/guilds/:id
POST   /api/v1/guilds/:id/channels
POST   /api/v1/guilds/:id/invites
GET    /api/v1/guilds/:id/members
PATCH  /api/v1/guilds/:id/members/:userId
PUT    /api/v1/guilds/:id/bans/:userId
```

**Channel Endpoints:**
```
GET    /api/v1/channels/:id
PATCH  /api/v1/channels/:id
DELETE /api/v1/channels/:id
GET    /api/v1/channels/:id/messages?before=...&limit=50
POST   /api/v1/channels/:id/messages
PATCH  /api/v1/channels/:id/messages/:messageId
DELETE /api/v1/channels/:id/messages/:messageId
POST   /api/v1/channels/:id/typing
```

**Media Signaling:**
```
POST   /api/v1/channels/:id/rtc/token  // Get TURN/STUN credentials
WS     /ws/v1/media                    // WebSocket for SDP exchange
```

---

### **6. Development & Deployment**

**Environment Setup:**
```bash
# Docker Compose for local development
docker-compose up -d postgres redis elasticsearch minio

# Services
npm run dev:gateway
npm run dev:chat
npm run dev:media
npm run dev:client
```

**Production Deployment:**
- Kubernetes manifests with Helm charts
- Horizontal Pod Autoscaling (HPA) based on CPU/memory
- Rolling updates with zero downtime
- Database migrations with Flyway/Liquibase
- Backup strategies: WAL archiving, S3 snapshots

**Monitoring:**
- Application metrics: message rate, WebSocket connections, media latency
- Business metrics: DAU, retention, guild growth
- Alerting: PagerDuty/Slack integration for critical errors

---

### **7. Testing Strategy**

- **Unit Tests**: Jest/Vitest for utilities, hooks (80% coverage target)
- **Integration Tests**: Supertest for API endpoints
- **E2E Tests**: Playwright for critical user flows
- **Load Testing**: k6 for WebSocket connection limits, media server capacity
- **Chaos Engineering**: Gremlin for resilience testing

---

### **8. Documentation Deliverables**

1. **API Documentation**: OpenAPI 3.0 spec with Swagger UI
2. **Architecture Decision Records (ADRs)**: Key technical choices
3. **Runbooks**: Incident response, scaling procedures
4. **Client SDK**: TypeScript types, example implementations
5. **Deployment Guide**: Infrastructure setup, environment variables

---

**Implementation Priority:**
1. **MVP**: Auth, basic guilds/channels, text chat, WebSocket presence
2. **V1.1**: File uploads, message search, DM support
3. **V1.2**: Voice channels, screen sharing (medusaoup integration)
4. **V2.0**: Mobile apps (React Native/Flutter), performance optimizations

Choose your preferred backend language (Node.js/TypeScript recommended for ecosystem, Go for performance, or Rust for media service). Include comprehensive error handling, structured logging (Winston/Pino), and OpenTelemetry instrumentation throughout.

---

Want me to specify particular cloud providers (AWS vs GCP), add mobile app requirements, or detail the media server configuration further?
