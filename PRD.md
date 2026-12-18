# Product Requirements Document (PRD) — AI Study Buddy

## 1. Product Overview
**AI Study Buddy** is a full-stack, AI-powered learning and study assistant designed to help students organize study materials, extract text from PDFs and images, sync study folders from Google Drive, summarize YouTube lectures, query their notes via Retrieval-Augmented Generation (RAG), and test their knowledge using AI-generated quizzes.

- **Live Frontend:** [https://aistudybuddy.netlify.app](https://aistudybuddy.netlify.app)
- **Live Backend:** [https://aistudybuddy.onrender.com](https://aistudybuddy.onrender.com)

---

## 2. Problem Statement
Students often manage fragmented study materials across PDFs, handwritten/photographed notes, Google Drive folders, and YouTube lectures. Reviewing large volumes of material before exams is time-consuming, and generic AI chatbots frequently hallucinate or lack context from a student's specific syllabus and notes.

**AI Study Buddy** solves this by indexing user-uploaded notes and media into vector chunks and grounding AI answers and practice quizzes directly in the student's own study materials.

---

## 3. Target Audience
- **College & University Students:** Managing lecture slides, PDFs, scanned notes, and video lectures across multiple courses.
- **Self-Learners & Exam Candidates:** Preparing for technical interviews, competitive exams, or certifications using active recall and RAG-assisted Q&A.

---

## 4. Goals & Success Criteria
1. **Grounded Study Answers:** Retrieve relevant note chunks via semantic vector similarity before generating answers, minimizing AI hallucinations.
2. **Multi-Format Ingestion:** Support PDFs, images (via OCR), raw text notes, Google Drive folders, and YouTube video links.
3. **High Availability & Resilience:** Maintain uninterrupted AI responses through multi-model fallback (Groq models to Google Gemini), Gemini API key rotation, and graceful Redis-to-memory cache fallback.
4. **Interactive Active Recall:** Enable students to generate multiple-choice quizzes on any study topic or note context with immediate feedback and explanations.
5. **Security & Data Privacy:** Scope all notes, chunks, videos, sessions, and Drive sources strictly to the authenticated user.

---

## 5. Functional Requirements

### FR-1: User Authentication & Account Management
- **FR-1.1:** Users can register with a unique `username`, `email`, and `password` (minimum 6 characters, hashed via `bcryptjs`).
- **FR-1.2:** Users can log in with email and password to receive a 7-day JWT Bearer token.
- **FR-1.3:** Authenticated users can fetch their profile (`GET /api/users/me`) and delete their own account (`DELETE /api/users/:id`).
- **FR-1.4:** Protected routes in the React client redirect unauthenticated users to the authentication flow.

### FR-2: Document Upload, Storage & Text Extraction
- **FR-2.1:** Authenticated users can upload PDFs and images up to **5 MB** (`POST /api/upload`).
- **FR-2.2:** Uploaded files are stored in Cloudinary (`aistudybuddy` folder).
- **FR-2.3:** Text extraction supports:
  - Digital PDFs via `pdf-parse`.
  - Images and scanned/unparseable PDFs via Gemini Vision OCR (`gemini-3-flash-preview`) and Tesseract.js fallback utilities.
- **FR-2.4:** When extracted text exceeds 50 characters, a `Note` record is automatically created and queued for asynchronous vector chunking and embedding.
- **FR-2.5:** Dedicated AI image endpoints (`/api/ai/analyze-image`, `/api/ai/analyze-multiple`, `/api/ai/extract-text`) provide on-demand image analysis and OCR.

### FR-3: RAG-Powered Q&A & Conversational AI Chat
- **FR-3.1:** Users can hold general multi-turn study conversations (`POST /api/chat`) with up to the last 10 messages of conversation history.
- **FR-3.2:** Users can query their indexed study notes (`POST /api/chat/context`), optionally scoped to a specific `noteId` or across all their notes.
- **FR-3.3:** The RAG pipeline embeds the query with Jina AI (`jina-embeddings-v3`, 1024 dimensions), retrieves top-5 chunks with cosine similarity ≥ 0.25, and generates a grounded answer via Groq (`openai/gpt-oss-20b` default) with automatic fallback to other Groq models and Google Gemini.
- **FR-3.4:** If a user has no indexed chunks or no chunks meet the similarity threshold, the system gracefully falls back to general conversational AI.
- **FR-3.5:** Repeated RAG queries are served from cache (Redis or in-memory, 5-minute TTL).
- **FR-3.6:** Users can submit `positive` or `negative` feedback ratings on responses (`POST /api/chat/feedback`).

### FR-4: Interactive Quiz Generator
- **FR-4.1:** Users can navigate to `/quiz` and generate structured multiple-choice quizzes (`POST /api/chat/quiz`) by specifying a topic, optional study context, and question count (default 5).
- **FR-4.2:** Each question includes 4 options, `correctIndex`, and a conceptual explanation.
- **FR-4.3:** If the LLM is unavailable or returns invalid JSON, a curated fallback question bank is returned so the quiz experience never breaks.

### FR-5: YouTube Lecture Integration
- **FR-5.1:** Users can save YouTube video links (`POST /api/videos`) with automatic 11-character `videoId` extraction and validation.
- **FR-5.2:** Users can fetch YouTube video transcripts (`POST /api/videos/transcript`) and maintain timestamped notes (`MM:SS`) and summaries on saved videos.
- **FR-5.3:** Users can view, update (`PUT /api/videos/:id`), and delete (`DELETE /api/videos/:id`) their saved videos.

### FR-6: Google Drive Folder Sync
- **FR-6.1:** Users can connect public/shared Google Drive folders via link or folder ID (`POST /api/drive`) and manage them in `/drive`.
- **FR-6.2:** Users can manually trigger sync (`POST /api/drive/:id/sync`), toggle active status (`PUT /api/drive/:id`), or remove a Drive source (`DELETE /api/drive/:id`).
- **FR-6.3:** A background `node-cron` scheduler runs hourly (`0 * * * *`) to sync all active Drive sources.

### FR-7: Notes & Study Session Management
- **FR-7.1:** Full CRUD operations for Notes (`/api/notes`, `/api/put/notes/:id`) and Study Sessions (`/api/sessions`, `/api/put/sessions/:id`).
- **FR-7.2:** Sessions track `startTime`, `endTime`, auto-calculated `duration` (minutes), linked `Note`/`Video` references, tags, and status (`active`, `completed`, `paused`).
- **FR-7.3:** Notes, Chunks, Videos, and Study Sessions have a 7-day MongoDB TTL (`604800` seconds) to manage storage automatically.

### FR-8: Responsive UI & Theme Customization
- **FR-8.1:** Modern React SPA with routes for Welcome (`/`), Auth (`/login`, `/register`, `/auth`), Chat (`/chat`, `/study`, `/history`), Drive Manager (`/drive`), and Quiz (`/quiz`).
- **FR-8.2:** Theme toggling (`ThemeContext` / `ThemeToggle`) and animated background (`StarBackground`).

---

## 6. Non-Functional Requirements

| Category | Requirement | Implementation |
|---|---|---|
| **Security** | HTTP security headers & strict CORS | `helmet` + explicit origin allowlist (`aistudybuddy.netlify.app`, `aistudybuddy.onrender.com`, localhost) |
| **Access Control** | Authenticated & owner-scoped resources | JWT middleware (`auth.js`) + `user`/`userId` ownership checks on all CRUD & RAG endpoints |
| **Abuse Prevention** | Multi-tier API rate limiting | Global: 300 req/15m; Auth: 20 req/15m; AI/Chat: 30 req/1m |
| **Reliability** | Zero-downtime AI & cache fallback | Groq multi-model fallback → Gemini (`ApiKeyManager` key rotation); Redis → in-memory `Map` cache |
| **Validation** | Input & payload validation | `express-validator` rules, Mongoose schema validators, 10MB JSON limit, 5MB upload limit |
| **Observability** | Safe production error handling | Sanitized error responses when `NODE_ENV === 'production'` |

---

## 7. Tech Stack Summary
- **Frontend:** React 19, Vite 6, React Router v7, Axios, Marked, React Icons
- **Backend:** Node.js, Express 5, Mongoose 8, Multer, Express Rate Limit, Helmet, Express Validator, `node-cron`
- **Databases & Cache:** MongoDB Atlas (Documents + Vector Chunks), Redis (Upstash TLS) with in-memory fallback
- **AI & Embeddings:** Groq SDK (`openai/gpt-oss-20b`, `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`), Google Gemini (`@google/generative-ai`), Jina AI (`jina-embeddings-v3`), LlamaIndex (`llamaindex`)
- **Media, OCR & External APIs:** Cloudinary, `pdf-parse`, `pdf2pic`, `tesseract.js`, `googleapis` (Drive v3), `youtube-transcript-plus`
- **Hosting:** Netlify (Frontend), Render (Backend)
