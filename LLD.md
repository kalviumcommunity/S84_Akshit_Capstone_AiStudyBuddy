# Low-Level Design (LLD) — AI Study Buddy

## 1. Repository Structure

```text
S84_Akshit_Capstone_AiStudyBuddy/
├── backend/
│   ├── config/cloudinary.js
│   ├── controllers/
│   │   ├── aiController.js
│   │   ├── chatControllerLlamaIndex.js
│   │   ├── driveController.js
│   │   ├── noteControllerLlamaIndex.js
│   │   ├── putController.js
│   │   ├── sessionController.js
│   │   └── videoController.js
│   ├── middleware/auth.js
│   ├── models/
│   │   ├── Chunk.js
│   │   ├── DriveSource.js
│   │   ├── Feedback.js
│   │   ├── Note.js
│   │   ├── Session.js
│   │   ├── User.js
│   │   └── Video.js
│   ├── routes/
│   │   ├── aiRoutes.js
│   │   ├── chatRoutes.js
│   │   ├── driveRoutes.js
│   │   ├── noteRoutes.js
│   │   ├── putRoutes.js
│   │   ├── sessionRoutes.js
│   │   ├── upload.js
│   │   ├── userRoutes.js
│   │   └── videoRoutes.js
│   ├── services/driveSyncService.js
│   ├── utils/
│   │   ├── apiKeyManager.js
│   │   ├── cache.js
│   │   ├── chunkText.js
│   │   ├── groqClient.js
│   │   ├── googleDrive.js
│   │   ├── jinaEmbedding.js
│   │   ├── llamaIndexConfig.js
│   │   ├── ocr.js
│   │   └── similarity.js
│   └── server.js
└── client/
    ├── public/_redirects
    └── src/
        ├── api/api.js
        ├── context/ (AuthContext, LoadingContext, ThemeContext)
        ├── components/ (Auth, Chat, DriveManager, Navbar, ProtectedRoute, Quiz, Sidebar, StarBackground, ThemeToggle, Welcome)
        └── App.jsx
```

---

## 2. Database Entity-Relationship Diagram & Schemas

```mermaid
erDiagram
    USER ||--o{ NOTE : owns
    USER ||--o{ STUDY_SESSION : tracks
    USER ||--o{ VIDEO : saves
    USER ||--o{ DRIVE_SOURCE : connects
    USER ||--o{ FEEDBACK : submits
    NOTE ||--o{ CHUNK : splits_into
    NOTE ||--o{ FEEDBACK : referenced_by
    DRIVE_SOURCE ||--o{ NOTE : syncs_into

    USER {
        ObjectId _id
        string username
        string email
        string password
        string googleId
        string profilePicture
        date lastLogin
    }
    NOTE {
        ObjectId _id
        ObjectId user
        string title
        string content
        string fileType
        string fileUrl
        string originalFileName
        number fileSize
        string summary
        boolean isPublic
        date createdAt
    }
    CHUNK {
        ObjectId _id
        ObjectId noteId
        ObjectId userId
        string text
        number[] embedding
        object metadata
        date createdAt
    }
    STUDY_SESSION {
        ObjectId _id
        ObjectId user
        string title
        date startTime
        date endTime
        number duration
        string status
        array content
    }
    VIDEO {
        ObjectId _id
        ObjectId user
        string title
        string youtubeUrl
        string videoId
        string channelTitle
        string duration
        array notes
    }
    DRIVE_SOURCE {
        ObjectId _id
        ObjectId user
        string name
        string driveLink
        string folderId
        boolean isActive
        string syncStatus
        array syncedFiles
    }
    FEEDBACK {
        ObjectId _id
        ObjectId userId
        ObjectId noteId
        string query
        string response
        string rating
        boolean usedRAG
    }
```

### Schema Details & Indexing
1. **`User` (`models/User.js`)**
   - `username` (unique, minlength 3), `email` (unique, lowercase), `password` (required unless `googleId` is present, minlength 6, hashed in `pre('save')` via `bcrypt.hash(..., 10)`), `comparePassword()` instance method.
2. **`Note` (`models/Note.js`)**
   - Fields: `user` (ref `User`), `title`, `content`, `fileType` (`'pdf' | 'text'`), `fileUrl`, `originalFileName`, `fileSize`, `summary`, `tags[]`, `isPublic` (default `false`).
   - Indexes: `{ user: 1, createdAt: -1 }`, `{ tags: 1 }`, `{ isPublic: 1 }`, `{ fileType: 1 }`, and TTL `{ createdAt: 1 }` (`expireAfterSeconds: 604800`).
3. **`Chunk` (`models/Chunk.js`)**
   - Fields: `text`, `embedding` (`[Number]`), `noteId` (ref `Note`), `userId` (ref `User`), `metadata` (`chunkIndex`, `totalChunks`, `wordCount`, `fileType`, `sourceFileName`, `keywords[]`).
   - Indexes: `{ noteId: 1 }`, `{ userId: 1 }`, `{ userId: 1, noteId: 1 }`, `{ 'metadata.keywords': 1 }`, `{ 'metadata.fileType': 1 }`, TTL `{ createdAt: 1 }` (`604800`s).
4. **`StudySession` (`models/Session.js`)**
   - Fields: `user`, `title`, `description`, `startTime`, `endTime`, `duration` (auto-computed in `pre('save')` in minutes), `content` (`[{ type: 'Note' | 'Video', contentId }]`), `summary`, `tags[]`, `status` (`'active' | 'completed' | 'paused'`).
   - Indexes: `{ user: 1, createdAt: -1 }`, `{ status: 1 }`, `{ tags: 1 }`, `{ startTime: 1 }`, `{ 'content.contentId': 1 }`, TTL `{ createdAt: 1 }` (`604800`s).
5. **`Video` (`models/Video.js`)**
   - Fields: `user`, `title`, `youtubeUrl` (regex validated), `videoId` (unique, 11 chars, extracted in `pre('save')`), `thumbnailUrl`, `channelTitle`, `duration` (`MM:SS`), `summary`, `notes` (`[{ timestamp: 'MM:SS', content }]`), `tags[]`, `isPublic`.
   - Indexes: `{ user: 1, createdAt: -1 }`, `{ tags: 1 }`, `{ isPublic: 1 }`, `{ 'notes.timestamp': 1 }`, TTL `{ createdAt: 1 }` (`604800`s).
6. **`DriveSource` (`models/DriveSource.js`)**
   - Fields: `user`, `name`, `driveLink`, `folderId`, `isActive`, `lastSyncedAt`, `syncStatus` (`'pending' | 'syncing' | 'completed' | 'failed'`), `syncError`, `filesProcessed`, `syncedFiles[]`.
   - Indexes: `{ user: 1, isActive: 1 }`, `{ folderId: 1 }`, `{ lastSyncedAt: 1 }`.
7. **`Feedback` (`models/Feedback.js`)**
   - Fields: `userId`, `noteId` (optional), `query`, `response`, `rating` (`'positive' | 'negative'`), `usedRAG`.
   - Indexes: `{ userId: 1, createdAt: -1 }`, `{ noteId: 1 }`, `{ rating: 1 }`.

---

## 3. REST API Specification

All protected routes require `Authorization: Bearer <jwt_token>` verified by `middleware/auth.js`.

### 3.1 Users (`/api/users`)
| Method | Endpoint | Auth | Rate Limiter | Description |
|---|---|---|---|---|
| `POST` | `/api/users/register` | Public | `authLimiter` | Creates user, hashes password |
| `POST` | `/api/users/login` | Public | `authLimiter` | Validates credentials, returns JWT (`7d`) & user |
| `GET` | `/api/users/` | JWT | `globalLimiter` | Lists users (omits `password`, `googleId`, `email`) |
| `GET` | `/api/users/me` | JWT | `globalLimiter` | Returns current authenticated user profile |
| `DELETE` | `/api/users/:id` | JWT | `globalLimiter` | Owner-only account deletion |

### 3.2 File Upload (`/api/upload`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/upload` | JWT | Accepts `multipart/form-data` (`file`, max 5MB, PDF/image). Uploads to Cloudinary, extracts text (`pdf-parse` or Gemini OCR), creates `Note` if text > 50 chars, triggers async `processNoteWithLlamaIndex`. |
| `GET` | `/api/upload/files` | JWT | Lists user's uploaded note files |
| `DELETE` | `/api/upload/:publicId` | JWT | Verifies ownership via `Note` and destroys Cloudinary asset |

### 3.3 Notes (`/api/notes`) & Updates (`/api/put`)
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/notes` | JWT | Get all notes owned by `req.user._id` |
| `GET` | `/api/notes/user/:userId` | JWT | Get user's notes (returns `403` if `userId !== req.user._id`) |
| `GET` | `/api/notes/:id` | JWT | Get note if owner or `isPublic: true` |
| `POST` | `/api/notes` | JWT | Validated note creation; returns `201` immediately and indexes asynchronously |
| `DELETE` | `/api/notes/:id` | JWT | Owner-scoped note deletion |
| `PUT` | `/api/put/notes/:id` | JWT | Update note fields |
| `PUT` | `/api/put/sessions/:id` | JWT | Update session fields |
| `PUT` | `/api/put/videos/:id` | JWT | Update video fields |

### 3.4 Chat, RAG & Quiz (`/api/chat`, guarded by `aiLimiter`)
| Method | Endpoint | Auth | Request Body | Response / Behavior |
|---|---|---|---|---|
| `POST` | `/api/chat` | JWT | `{ message, history? }` | General chat via Groq (`generateResponse` / `generateWithHistory`, last 10 messages) with Gemini fallback |
| `POST` | `/api/chat/context` | JWT | `{ message, noteId?, history? }` | Checks note ownership, queries `cache.ragKey`, runs `queryIndex(message, filter, 5)`, caches result for 300s, or falls back to `chatWithAI` |
| `POST` | `/api/chat/feedback` | JWT | `{ noteId?, query, response, rating, usedRAG }` | Stores `Feedback` (`positive` / `negative`) |
| `POST` | `/api/chat/quiz` | JWT | `{ topic?, context?, count? }` | Generates strict JSON array of MCQs (`id`, `question`, `options[4]`, `correctIndex`, `explanation`) with fallback bank |

### 3.5 AI Image Analysis (`/api/ai`, guarded by `aiLimiter`)
| Method | Endpoint | Auth | Validation |
|---|---|---|---|
| `POST` | `/api/ai/analyze-image` | JWT | `imageUrl` (URL), optional `publicId` |
| `POST` | `/api/ai/analyze-multiple` | JWT | `images[]` (min 1, each with `imageUrl`) |
| `POST` | `/api/ai/extract-text` | JWT | `imageUrl` (URL), optional `publicId` |
| `GET` | `/api/ai/health` | JWT | Reports `gemini` and `cloudinary` configuration status |

### 3.6 Videos (`/api/videos`), Sessions (`/api/sessions`), Drive (`/api/drive`)
- **Videos:** `GET /`, `GET /user/:userId`, `GET /latest`, `GET /:id`, `POST /`, `POST /transcript`, `PUT /:id`, `DELETE /:id`.
- **Sessions:** `GET /`, `GET /user/:userId`, `POST /`, `GET /:id`, `DELETE /:id`.
- **Drive:** `POST /`, `GET /`, `GET /:id`, `POST /:id/sync`, `PUT /:id`, `DELETE /:id`.

---

## 4. Core Module Internals

### 4.1 RAG Indexing & Retrieval (`utils/llamaIndexConfig.js`, `chunkText.js`, `jinaEmbedding.js`, `similarity.js`)
- **`chunkText(text, chunkSize = 400, overlap = 50)`:** Normalizes whitespace, splits text on sentence boundaries (`/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g`), and builds overlapping word-bounded chunks (`createIndexFromText` invokes `chunkText(text, 500, 50)`).
- **`getJinaEmbedding(texts)`:** Calls `https://api.jina.ai/v1/embeddings` with `model: 'jina-embeddings-v3'` and `encoding_type: 'float'`, returning 1024-dimensional float vectors.
- **`findTopSimilar(queryVector, items, topK = 5, minSimilarity = 0.3)`:** Computes cosine similarity $\frac{A \cdot B}{\|A\|\|B\|}$ across candidate chunks; `queryIndex` calls it with `topK = 5` and `minSimilarity = 0.25`.

### 4.2 Groq Client & Multi-Model Fallback (`utils/groqClient.js`)
- **Model Mapping:** Maps legacy Llama names (`llama-3.1-70b-versatile`, `llama-3.3-70b-versatile`, etc.) to `openai/gpt-oss-20b`.
- **Fallback Sequence:**
  1. Configured `DEFAULT_MODEL` (`process.env.GROQ_MODEL || 'openai/gpt-oss-20b'`)
  2. `openai/gpt-oss-20b` (if not already tried, `_retryCount < 2`)
  3. `qwen/qwen3.8-27b`
  4. `generateWithGemini()` using `gemini-3.5-flash-lite`, then `gemini-3.5-flash` on secondary failure.

### 4.3 `ApiKeyManager` (`utils/apiKeyManager.js`)
- Singleton managing `GEMINI_API_KEY` through `GEMINI_API_KEY_4`.
- `getNextKey()` rotates round-robin, skips keys marked `failed`, resets per-key counters every 24 hours, and resets all flags if every key is exhausted.

### 4.4 `Cache` (`utils/cache.js`)
- Singleton supporting Upstash TLS Redis (`REDIS_URL`) and in-memory `Map` + `ttls` fallback.
- Exposes `get(key)`, `set(key, value, ttl = 3600)`, `delete(key)`, `clear()`, `embeddingKey(text)`, and `ragKey(query, noteId)`.

### 4.5 OCR & PDF Processing (`utils/ocr.js`)
- `checkPDFText(pdfBuffer)`: Runs `pdf-parse` and reformats multi-space table columns (`/\s{3,}/` → `' | '`).
- `extractTextFromImage(imageBuffer, language = 'eng')`: Runs `tesseract.js` recognition.
- `extractTextFromScannedPDF(pdfBuffer)`: Uses `pdf2pic` (`fromBuffer`) to rasterize scanned PDFs for OCR when direct text extraction yields insufficient text.

### 4.6 Drive Sync (`services/driveSyncService.js`, `utils/googleDrive.js`)
- `GoogleDriveService.extractFolderId(driveLink)` parses `/folders/:id` URLs or raw folder IDs.
- `DriveSyncService.syncDriveSource(driveSourceId)` updates `syncStatus` (`pending` → `syncing` → `completed` | `failed`), lists non-trashed files via Drive v3 API, and updates sync timestamps.

---

## 5. Frontend Module Design (`client/src/`)
- **`api/api.js`:** Dynamically selects `VITE_API_URL_DEV` (`http://localhost:5000`) when `window.location.hostname === 'localhost'`, otherwise `VITE_API_URL_PROD` (`https://aistudybuddy.onrender.com`). Attaches JWT from `localStorage.getItem('token')`.
- **`Quiz.jsx`:** Reads optional `location.state.topic` and `location.state.context`, calls `POST /api/chat/quiz`, manages question navigation (`currentQuestionIndex`), `userAnswers`, submission grading, explanations, and local `FALLBACK_QUESTION_BANKS`.
- **`DriveManager.jsx`:** Interfaces with `/api/drive` to add, sync, toggle active state, and delete Drive sources.
- **`App.jsx`:** Wraps routes in `AuthProvider`, `LoadingProvider`, and `ThemeProvider`, rendering `DashboardLayout` (collapsible `Sidebar` + `Chat`) and `StandardLayout` (back-button `Navbar` + page content).
