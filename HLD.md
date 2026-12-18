# High-Level Design (HLD) — AI Study Buddy

## 1. Architectural Overview
AI Study Buddy follows a **decoupled client-server architecture** with a React Single-Page Application (SPA) frontend hosted on Netlify and a Node.js/Express REST API backend hosted on Render. The backend orchestrates document ingestion, OCR, vector chunking, semantic retrieval (RAG), multi-provider LLM inference, caching, and scheduled Google Drive synchronization.

```mermaid
flowchart TD
    User["Student / Browser"] -->|"HTTPS"| Client["React 19 + Vite SPA (Netlify)"]
    Client -->|"REST JSON + JWT Bearer"| API["Express 5 API Server (Render)"]

    subgraph Security["Middleware & Security Layer"]
        Helmet["Helmet Headers + CORS"]
        RateLimit["Rate Limiters (Global / Auth / AI)"]
        JWT["JWT Auth Middleware"]
    end

    API --> Security
    Security --> Controllers["Controllers (User, Note, Chat, AI, Video, Session, Drive, Put)"]

    Controllers --> Cache["Cache Layer (Upstash Redis / In-Memory Fallback)"]
    Controllers --> DB[("MongoDB Atlas\nUsers, Notes, Chunks, Sessions, Videos, DriveSources, Feedback")]
    Controllers --> Cloudinary["Cloudinary (PDF & Image Storage)"]

    subgraph AI["AI & Retrieval Pipeline"]
        Jina["Jina AI Embeddings (jina-embeddings-v3, 1024-d)"]
        Groq["Groq SDK (Primary LLM)"]
        Gemini["Google Gemini + ApiKeyManager (Fallback LLM & Vision OCR)"]
    end

    Controllers --> AI
    Cron["node-cron Hourly Scheduler"] --> DriveSync["DriveSyncService"] --> GDrive["Google Drive API v3"]
    Controllers --> YT["YouTube Transcript Service"]
```

---

## 2. Core Subsystems

### 2.1 Frontend Presentation Layer (`client/`)
- **SPA Routing (`App.jsx`):** Manages public routes (`/`, `/login`, `/register`, `/auth`) and protected routes (`/chat`, `/study`, `/history`, `/drive`, `/quiz`) guarded by `ProtectedRoute`.
- **State Management:** React Contexts (`AuthContext`, `LoadingContext`, `ThemeContext`) manage authentication state, startup/loading transitions, and dark/light theme preferences.
- **API Client (`src/api/api.js`):** Axios instance configured with environment-aware base URL (`localhost:5000` in dev, `https://aistudybuddy.onrender.com` in prod), automatic `Authorization: Bearer <token>` injection, and centralized error handling.

### 2.2 API Gateway & Security Middleware (`backend/server.js`)
- **HTTP Hardening:** `helmet` with cross-origin resource policy and explicit CORS allowlist.
- **Tiered Rate Limiting:**
  - `globalLimiter`: 300 requests / 15 minutes per IP across all routes.
  - `authLimiter`: 20 requests / 15 minutes on `/api/users/login` and `/api/users/register`.
  - `aiLimiter`: 30 requests / 1 minute on `/api/chat` and `/api/ai`.
- **Authentication (`middleware/auth.js`):** Validates JWT signed with `JWT_SECRET` and attaches the authenticated `User` document to `req.user`.

### 2.3 Document Ingestion & Asynchronous Indexing Pipeline
```mermaid
sequenceDiagram
    participant C as Client
    participant U as Upload Route (/api/upload)
    participant CL as Cloudinary
    participant EX as Text Extractor (pdf-parse / Gemini OCR)
    participant DB as MongoDB (Note & Chunk)
    participant J as Jina AI

    C->>U: POST /api/upload (multipart file ≤ 5MB)
    U->>CL: Stream buffer to Cloudinary
    CL-->>U: secure_url + public_id
    U->>EX: Extract text (pdf-parse for PDF, Gemini Vision for images/fallback)
    EX-->>U: Normalized textContent
    alt textContent > 50 chars
        U->>DB: Create Note document
        U-->>C: 200 OK (file metadata + noteId + ragEnabled=true)
        Note over U,J: Asynchronous via setImmediate()
        U->>U: chunkText() (~500 words, 50 overlap)
        U->>J: embedText() -> 1024-dim float vector
        U->>DB: Insert Chunk documents
    else insufficient text
        U-->>C: 200 OK (file metadata, ragEnabled=false)
    end
```

### 2.4 RAG Query & Multi-Provider LLM Fallback Pipeline
```mermaid
sequenceDiagram
    participant C as Client
    participant R as Chat Controller (/api/chat/context)
    participant CA as Cache (Redis / Memory)
    participant DB as MongoDB Chunks
    participant J as Jina AI
    participant LLM as Groq -> Gemini Fallback

    C->>R: POST /api/chat/context { message, noteId? }
    R->>CA: Check cache.ragKey(message, noteId || userId)
    alt Cache Hit
        CA-->>R: Cached response
        R-->>C: 200 OK (cached: true)
    else Cache Miss
        R->>DB: Count Chunk documents for user/note
        alt No chunks exist
            R->>LLM: Fallback to general chatWithAI()
        else Chunks exist
            R->>J: Embed query (1024-d)
            R->>DB: Load candidate Chunks
            R->>R: Cosine similarity (topK=5, min=0.25)
            alt Matching chunks found
                R->>LLM: generateWithContext(query, context)
                LLM-->>R: Grounded answer
                R->>CA: Store response (TTL 300s)
                R-->>C: 200 OK (usedRAG: true, sourceCount)
            else No chunk >= 0.25
                R->>LLM: Fallback to general chatWithAI()
            end
        end
    end
```

### 2.5 LLM Resilience & Key Rotation Strategy
- **Primary Inference:** Groq SDK (`openai/gpt-oss-20b` default) with automatic model fallback (`openai/gpt-oss-20b` → `qwen/qwen3.8-27b`).
- **Secondary Safety Net:** Automatic failover to Google Gemini (`gemini-3.5-flash-lite` → `gemini-3.5-flash`) if Groq encounters rate limits, timeouts, or outages.
- **API Key Rotation (`ApiKeyManager`):** Round-robin rotation across up to 4 configured Gemini keys (`GEMINI_API_KEY` through `GEMINI_API_KEY_4`) with 24-hour usage resets and failed-key tracking.

### 2.6 Caching Architecture (`backend/utils/cache.js`)
- Attempts TLS connection to Redis (`REDIS_URL`, e.g., Upstash) with a bounded reconnect strategy (stops after 2 retries).
- Automatically falls back to an in-process `Map` store with expiration timestamps if Redis is unreachable or unconfigured, ensuring the API remains functional without external cache dependencies.

### 2.7 Google Drive Sync & YouTube Subsystems
- **Drive Sync:** `node-cron` triggers `driveSyncService.syncAllDriveSources()` at minute `0` of every hour, alongside manual sync endpoints (`/api/drive/:id/sync`).
- **YouTube Integration:** Extracts video IDs, fetches transcripts via `youtube-transcript-plus`, and stores timestamped study notes in `Video` documents.

---

## 3. Data & Storage Design
- **MongoDB Atlas:** Primary relational-document store for `User`, `Note`, `Chunk`, `StudySession`, `Video`, `DriveSource`, and `Feedback`.
- **Automatic Data Lifecycle:** `Note`, `Chunk`, `StudySession`, and `Video` collections enforce a **7-day TTL index** (`expireAfterSeconds: 604800`) on `createdAt` to bound database growth.
- **Cloudinary:** Object storage for uploaded PDFs (`raw`) and study images (`image`).

---

## 4. Deployment & Environment Architecture
- **Frontend (Netlify):** Built with Vite (`npm run build`), routed via `client/public/_redirects` for SPA client-side navigation.
- **Backend (Render):** Single Node.js Express service (`npm start` → `node server.js`) configured via environment variables (`MONGODB_URI`, `JWT_SECRET`, `GROQ_API_KEY`, `GEMINI_API_KEY*`, `JINA_API_KEY`, `CLOUDINARY_*`, `REDIS_URL`, `GOOGLE_DRIVE_API_KEY`).
