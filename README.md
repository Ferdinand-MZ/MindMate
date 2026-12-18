<p align="left">
  <img src="./frontend/public/favicon.svg" alt="MindMate Logo" width="44" height="44" />
</p>

# MindMate

**Ruang aman & teman AI kesehatan mental berbasis Machine Learning untuk remaja dan mahasiswa Indonesia.**

[![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js)](https://nextjs.org)
[![Express](https://img.shields.io/badge/Express-4-2D6A4F?logo=express)](https://expressjs.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql)](https://postgresql.org)
[![Gemini](https://img.shields.io/badge/AI-Gemini_2.5_Flash-4285F4?logo=google)](https://deepmind.google/gemini)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)](https://typescriptlang.org)

---

## Tentang MindMate

MindMate adalah aplikasi web pendamping kesehatan mental yang menggabungkan **desain tenang bergaya Airbnb (White & Calming Green)**, **pipeline Machine Learning yang dapat dijelaskan**, pendekatan **Cognitive Behavioral Therapy (CBT)**, dan **Google Gemini 2.5 Flash**.

**Prinsip utama:**
- **Privasi sebagai standar**: Data percakapan dan jurnal bersifat pribadi; bahkan Admin pun tidak pernah bisa membaca isi chat atau jurnal pengguna.
- **Lebih dari sekadar wrapper LLM**: Klasifikasi emosi real-time, triase krisis multi-sinyal, rekomendasi coping adaptif, prediksi mood, dan memori percakapan (RAG) berjalan deterministik berdampingan dengan Gemini.
- **Pendamping, bukan pengganti profesional**: Sinyal risiko tinggi ditangani secara tenang melalui **Safety Support Card** dengan akses langsung ke hotline terverifikasi (119 ext 8, 112) dan panduan grounding.

---

## Fitur Utama

| Fitur | Deskripsi |
|---|---|
| **Obrolan Empatik + RAG Memory** | Percakapan bersama Gemini 2.5 Flash yang diperkaya spektrum emosi ML real-time & memori sesi sebelumnya (teknik yang pernah membantu). Membuka tab `Obrolan` tidak otomatis membuat sesi baru. |
| **Deteksi Risiko & Safety Support Card** | Triase krisis multi-sinyal (leksikon bertingkat + kemiripan semantik TF-IDF + fusi emosi) yang menampilkan kartu dukungan tenang dengan hotline 24 jam & latihan napas/grounding. |
| **Rekomendasi Coping Adaptif** | Memilih latihan (Box Breathing, 5-4-3-2-1 Grounding, Reframing CBT, Ombak Laut, dll.) berdasarkan vektor emosi 7D, waktu hari, dan umpan balik *mood lift* pribadi pengguna. |
| **Wawasan & Prediksi Mood (`/insights`)** | Grafik tren harian + rata-rata bergerak 7 hari (EMA), prediksi mood 3 hari ke depan, deteksi penurunan mendadak (Z-score), ritme hari/jam, dan ekstraksi pemicu TF-IDF dari jurnal. |
| **Jurnal Harian Terpandu (`/journal`)** | Prompt reflektif harian, kalender riwayat, klasifikasi emosi ML real-time, dan refleksi empatik AI opt-in (ter-cache di database). |
| **Papan Komunitas Anonim (`/community`)** | Berbagi cerita 100% anonim (HMAC-SHA256), tanpa kolom komentar (hanya 5 reaksi dukungan), dan skrining keselamatan otomatis. |
| **Check-in Mood, Streak & Laporan PDF** | Check-in mood singkat langsung di Beranda, pelacak kebiasaan harian, latihan relaksasi interaktif, refleksi CBT, dan ekspor laporan bulanan PDF untuk konselor. |
| **Konsol Admin & RBAC (`/admin`)** | Manajemen peran (`user`, `moderator`, `counselor`, `admin`), moderasi komunitas, audit log, dan monitor sinyal keselamatan teranonimkan. |

---

## Arsitektur Sistem

![MindMate System Architecture](./docs/architecture.svg)

### Alur Pipeline Chat ML + Gemini

```mermaid
flowchart LR
    U["Pesan Pengguna"] --> E["Emotion Classifier<br/>(7 Emosi + Polaritas)"]
    U --> C["Crisis Detector<br/>(Multi-Signal Triage)"]
    E --> C
    E --> R["Coping Recommender<br/>(7D Vector + Feedback Lift)"]
    E --> M["Semantic RAG Memory<br/>(Cosine + Recency Decay)"]
    C --> P["Dynamic Prompt Builder"]
    R --> P
    M --> P
    P --> G["Gemini 2.5 Flash<br/>(Fallback ML jika sibuk)"]
    G --> UI["Chat UI + Safety Support Card<br/>(jika riskLevel >= 6)"]
    E --> DB[("PostgreSQL 16<br/>emotion_logs & memories")]
```

---

## Pipeline Machine Learning (`backend/src/ml/`)

Seluruh pipeline berjalan cepat (<5ms) di runtime Node.js/TypeScript, mendukung **Bahasa Indonesia & Inggris**, dan teruji melalui Jest (`backend/src/ml/__tests__/mlPipelines.test.ts`):

1. **`emotionClassifier.ts`** — Klasifikasi 7 emosi (*Joy, Calm, Sadness, Anxiety, Anger, Exhaustion, Neutral*) dengan probabilitas softmax terkalibrasi, polaritas sentimen (`-1.0` s.d. `+1.0`), penanganan negasi/intensifier, dan deteksi tema akademik/sosial.
2. **`crisisDetector.ts`** — Klasifier risiko multi-sinyal yang menggabungkan pola krisis bertingkat, peredam konteks aman/negasi, kemiripan kosinus terhadap prototipe distress (TF-IDF word + char n-gram), dan fusi emosi.
3. **`copingRecommender.ts`** — Sistem rekomendasi berbasis konten & *reinforcement feedback* dari tabel `coping_feedback` (mencatat rating membantu dan perubahan skor mood pengguna).
4. **`moodAnalytics.ts`** — Analitik deret waktu: SMA/EMA 7 hari, regresi linear berbobot + musiman hari dalam seminggu untuk prediksi 3 hari, deteksi anomali penurunan mendadak (Z-score), dan ekstraksi topik pemicu TF-IDF.
5. **`conversationMemory.ts`** — Ringkasan ekstraktif otomatis untuk momen/teknik coping yang berhasil dan pengambilan memori lintas sesi menggunakan vektor hybrid TF-IDF + tema + emosi.

---

## Desain Sistem & Branding

- **Palet Warna (White & Calming Green)**:
  - **Surface / Background:** Pure White (`#FFFFFF`) & Warm Alabaster (`#F7F9F7`)
  - **Brand Green:** Forest Emerald (`#1B4332`) & Deep Calm Sage (`#2D6A4F`)
  - **Soft Accents:** Muted Sage (`#74C69D`, `#D8F3DC`, `#E9F5EC`)
  - **Neutrals:** Charcoal Slate (`#222222` / `#1F2937`), Muted Gray (`#6B7280`), Hairline Borders (`#E5E7EB`)
  - **Semantic Safety:** Soft Amber untuk perubahan mood mendadak; Warm Rose/Terracotta (`#9F1239` / `#C1121F` muted) *khusus* untuk eskalasi krisis.
- **Logo (`MindMateLogo`)**: Mark SVG organik minimal (siluet pelukan/hati yang memeluk daun bertumbuh) dengan transisi otomatis Light & Dark mode serta favicon SVG adaptif (`app/icon.svg` & `public/favicon.svg`).
- **Tipografi & Aksesibilitas**: `Plus Jakarta Sans` + `Inter`, topbar Airbnb-minimal bebas ikon berlebih, dukungan `prefers-reduced-motion`, ErrorBoundary, dan loading skeleton.

---

## Tech Stack

### Frontend (`/frontend`)
- **Framework:** Next.js 14 (App Router)
- **Language:** TypeScript 5
- **Styling:** Tailwind CSS + shadcn/ui + Radix UI
- **Animasi:** Framer Motion (`<MotionConfig reducedMotion="user">`)
- **State & Guard:** React Context (`SessionContext` + RBAC flags) & Next.js Edge Middleware

### Backend (`/backend`)
- **Runtime:** Node.js + Express 4 + TypeScript
- **Database:** PostgreSQL 16 (`pg` Pool, parameterized SQL, tanpa ORM)
- **AI & ML:** Google Gemini 2.5 Flash (`@google/genai`) + Engine ML bilingual (`src/ml/`)
- **Testing:** Jest + ts-jest
- **Background & Logging:** Inngest, Winston, Helmet, bcryptjs, JWT + DB Session Store

---

## Struktur Proyek

```text
MindMate/
├── docs/
│   └── architecture.svg              # Diagram arsitektur sistem
├── frontend/                         # Next.js 14 App Router
│   ├── app/
│   │   ├── page.tsx                  # Landing page
│   │   ├── dashboard/page.tsx        # Beranda utama (Mood Check-in, Coping, Patterns)
│   │   ├── therapy/
│   │   │   ├── page.tsx              # Index Obrolan (tidak auto-create sesi)
│   │   │   └── [sessionId]/page.tsx  # Sesi obrolan aktif
│   │   ├── journal/page.tsx          # Jurnal harian terpandu + ML spektrum emosi
│   │   ├── insights/page.tsx         # Wawasan, grafik prediksi 3 hari, pemicu & memori
│   │   ├── community/page.tsx        # Papan komunitas anonim
│   │   ├── admin/page.tsx            # Konsol Admin & RBAC
│   │   ├── login/  signup/  forgot-password/  reset-password/
│   │   ├── features/  about/
│   │   ├── icon.svg                  # SVG favicon (Light/Dark aware)
│   │   └── api/                      # Next.js BFF API proxy routes
│   │       ├── auth/  chat/  journal/  community/  mood/  mood-patterns/
│   │       ├── ml/                   # insights, recommendations, feedback, memories
│   │       └── admin/                # overview, users, moderation, safety-alerts
│   ├── components/
│   │   ├── ui/                       # MindMateLogo, TactileIcon, Button, Card, dll.
│   │   ├── ml/                       # MoodCheckinCard, CopingRecommenderCard, MoodForecastChart
│   │   ├── safety/                   # SafetySupportCard (inline crisis card)
│   │   ├── therapy/                  # TherapyWorkspace
│   │   ├── crisis/  games/  insights/  mood/  streak/  wellness/
│   │   ├── header.tsx  mobile-nav.tsx  footer.tsx  error-boundary.tsx
│   ├── lib/
│   │   ├── api/                      # auth, chat, features (ML), admin, mood, insight
│   │   └── contexts/session-context.tsx
│   ├── public/favicon.svg
│   └── middleware.ts                 # Edge auth guard (/dashboard, /therapy, /journal, /insights, /community, /admin)
│
└── backend/                          # Express 4 API + ML Engine
    ├── db/
    │   └── schema.sql                # Skema PostgreSQL (core + ML + RBAC + audit logs)
    ├── docker-compose.yml            # PostgreSQL 16 lokal
    └── src/
        ├── ml/                       # Engine Machine Learning bilingual
        │   ├── emotionClassifier.ts
        │   ├── crisisDetector.ts
        │   ├── copingRecommender.ts
        │   ├── moodAnalytics.ts
        │   ├── conversationMemory.ts
        │   ├── textUtils.ts
        │   └── __tests__/mlPipelines.test.ts
        ├── controllers/              # auth, chat, journal, mood, moodPattern, community, progress, streak, ml, admin
        ├── models/                   # User (RBAC), ChatSession, Journal, Mood, CommunityPost, MlStore, dll.
        ├── routes/                   # Express routers (/auth, /chat, /api/*, /api/ml, /api/admin)
        ├── middleware/               # auth.ts (JWT + requireRole), errorHandler.ts
        ├── db/                       # migrate.ts & seed.ts (Admin bootstrap)
        └── config/env.ts             # Validasi env fail-closed
```

---

## Memulai Secara Lokal

### Prasyarat
- **Node.js** ≥ 18 (`npm` atau `pnpm`)
- **Docker** (untuk PostgreSQL 16 lokal) atau instance PostgreSQL (Supabase / Neon / RDS)
- **Google AI Studio API Key** (Gemini)

### 1. Clone & Siapkan Environment

```bash
git clone https://github.com/Ferdinand-MZ/MindMate.git
cd MindMate

# Backend env
cd backend
cp .env.example .env
# Isi GEMINI_API_KEY, JWT_SECRET, ANON_SECRET di backend/.env

# Frontend env
cd ../frontend
cp .env.example .env.local
```

### 2. Jalankan PostgreSQL, Migrasi & Seed Admin

```bash
cd backend
npm install
docker compose up -d     # Menjalankan PostgreSQL 16 di port 5432
npm run db:migrate       # Menerapkan backend/db/schema.sql secara idempoten
npm run db:seed          # Membuat akun Admin awal (admin@mindmate.app / Admin1234!)
```

### 3. Jalankan Backend & Frontend

```bash
# Terminal 1 — Backend API (http://localhost:3001)
cd backend
npm run dev

# Terminal 2 — Next.js Frontend (http://localhost:3000)
cd frontend
npm install
npm run dev
```

### 4. Cara Login
- **Akun Admin (hasil `npm run db:seed`)**: buka `http://localhost:3000/login` lalu masuk dengan `admin@mindmate.app` / `Admin1234!` (bisa diubah melalui `SEED_ADMIN_*` di `backend/.env`). Menu **Admin** otomatis muncul di navbar.
- **Akun Pengguna Biasa**: daftar di `http://localhost:3000/signup` (password minimal 8 karakter), lalu masuk melalui `/login`.

### Menjalankan Unit Test & Build Verification

```bash
# Backend ML unit tests & TypeScript build
cd backend
npx jest --preset ts-jest src/ml/__tests__/mlPipelines.test.ts
npm run build

# Frontend TypeScript, ESLint & Next.js build
cd ../frontend
npx tsc --noEmit && npm run lint && npm run build
```

---

## Environment Variables

Lihat template lengkap di [`backend/.env.example`](./backend/.env.example) dan [`frontend/.env.example`](./frontend/.env.example).

### Backend (`backend/.env`)

| Variable | Wajib | Deskripsi |
|---|---|---|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `JWT_SECRET` | ✅ | Secret untuk signing JWT |
| `GEMINI_API_KEY` | ✅ | Google AI Studio API key |
| `ANON_SECRET` | ✅ | Secret HMAC untuk hashing ID anonim komunitas |
| `ALLOWED_ORIGINS` | ❌ | CORS whitelist dipisah koma (default: `http://localhost:3000`) |
| `PORT` | ❌ | Port server Express (default: `3001`) |
| `INNGEST_EVENT_KEY` | ❌ | Opsional untuk event background Inngest |
| `OPENWEATHERMAP_API_KEY` | ❌ | Opsional untuk konteks cuaca ambient |
| `SEED_ADMIN_NAME` / `EMAIL` / `PASSWORD` | ❌ | Opsional override akun admin untuk `npm run db:seed` |

### Frontend (`frontend/.env.local`)

| Variable | Wajib | Deskripsi |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | ✅ | URL Express API untuk panggilan client (default: `http://localhost:3001`) |
| `BACKEND_API_URL` | ✅ | URL Express API untuk Next.js `/api/*` server proxy routes |

---

## Keamanan & Kontrol Akses (RBAC)

- **Role yang Didukung:**
  - `user` — Akses penuh ke ruang pribadi (Obrolan, Jurnal, Mood, Wawasan, Komunitas).
  - `moderator` — Moderasi Papan Komunitas (sembunyikan/pulihkan postingan anonim) tanpa akses manajemen user atau data klinis.
  - `counselor` — Melihat ringkasan platform & monitor sinyal keselamatan teranonimkan (`risk_level >= 6`).
  - `admin` — Manajemen pengguna & role, suspensi akun (mencabut sesi JWT aktif secara instan), moderasi komunitas, dan audit log.
- **Batasan Privasi Klinis:** Konsol `/admin` tidak pernah memiliki endpoint untuk membaca isi obrolan terapi atau tulisan jurnal pribadi pengguna.
- **Proteksi Rute 2 Lapis:** Edge Middleware (`frontend/middleware.ts`) + `useSession()` client guard + verifikasi session store di database (`sessions`) pada setiap request backend.

---

## Ringkasan API Endpoints

### Auth
```text
POST   /auth/register
POST   /auth/login
POST   /auth/logout
GET    /auth/me
```

### Chat, Journal & Community
```text
GET    /chat/sessions
POST   /chat/sessions
GET    /chat/sessions/:sessionId/history
POST   /chat/sessions/:sessionId/messages     # ML emotion + crisis + RAG + Gemini
DELETE /chat/sessions/:sessionId

GET    /api/journal/prompt
POST   /api/journal/entry                     # Real-time ML emotion & risk scoring
GET    /api/journal/history
POST   /api/journal/analyze                   # Opt-in AI reflection + ML distribution

GET    /api/community/posts
POST   /api/community/posts                   # ML multi-signal crisis screening
POST   /api/community/posts/:postId/react
DELETE /api/community/posts/:postId
```

### Mood, Wellness & ML Pipelines
```text
POST   /api/mood
GET    /api/mood-patterns/weekly
GET    /api/streak  |  POST /api/streak/checkin
GET    /api/progress
GET    /api/insight |  POST /api/insight

GET    /api/ml/insights                       # Rolling EMA, 3d forecast, anomalies, triggers
GET    /api/ml/recommendations                # Adaptive CBT/coping ranking
POST   /api/ml/recommendations/feedback       # Mood-lift feedback loop
GET    /api/ml/memories                       # Summarized RAG conversation memories
POST   /api/ml/analyze-text                   # Real-time emotion & crisis classifier
```

### Admin & Governance (RBAC)
```text
GET    /api/admin/overview                    # admin, counselor, moderator
GET    /api/admin/users                       # admin
PATCH  /api/admin/users/:userId/role          # admin
PATCH  /api/admin/users/:userId/status        # admin
GET    /api/admin/community/posts             # admin, moderator
PATCH  /api/admin/community/posts/:postId     # admin, moderator
GET    /api/admin/safety-alerts               # admin, counselor (de-identified)
```

---

## Lisensi

MIT License — lihat [LICENSE](./LICENSE) untuk detail.
