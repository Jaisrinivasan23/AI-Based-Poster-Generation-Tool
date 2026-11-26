# AI-Based Poster Generation Tool

[![FastAPI](https://img.shields.io/badge/FastAPI-0.109+-009688.svg?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js-16.0+-black.svg?logo=next.js&logoColor=white)](https://nextjs.org/)
[![Docker](https://img.shields.io/badge/Docker-Enabled-2496ED.svg?logo=docker&logoColor=white)](https://www.docker.com/)
[![RedPanda](https://img.shields.io/badge/RedPanda-v23.3+-EE3424.svg)](https://redpanda.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15+-4169E1.svg?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7+-DC382D.svg?logo=redis&logoColor=white)](https://redis.io/)
[![Playwright](https://img.shields.io/badge/Playwright-Rendering-2EAD33.svg?logo=playwright&logoColor=white)](https://playwright.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

An enterprise-ready, distributed, AI-powered poster and social media visual asset generation engine integrated with Topmate profiles. Create pixel-perfect posters, carousels, and banners using live profile data, AI prompt analysis, custom HTML/CSS templates, and massive parallel batch processing with real-time SSE progress streaming.

---

## 🌟 Key Features

- 🎨 **Single Poster & Carousel Generation**:
  - Automatically fetches creator profile metrics, testimonials, badges, and services from Topmate.
  - Multi-strategy generation via OpenRouter / Gemini models:
    - **Strategy A (Reference-Faithful)**: Replicates design aesthetics and token hierarchy precisely.
    - **Strategy B (Reference-Remix)**: Creative remix of layouts and typography.
    - **Strategy C (AI Creative Director)**: Content-aware styling tailored specifically to the creator's niche.
  - Multi-slide carousel creation with visual continuity across slides.

- ⚡ **High-Throughput Distributed Bulk Generation**:
  - Upload CSV spreadsheets containing hundreds of creator handles and custom placeholders.
  - Asynchronous distributed job queue backed by **TaskIQ** workers and **RedPanda** (Kafka-compatible event streaming).
  - Parallel background rendering powered by headless browser workers.

- 📡 **Real-Time SSE Streaming**:
  - Live progress tracking directly in the browser via Server-Sent Events (`/api/batch/jobs/{id}/stream`).
  - Receive instant updates on item completion percentage, remaining items, and detailed log messages without polling.

- 🛠️ **In-Browser Interactive Poster Editor (`/edit-poster`)**:
  - Visual element tweaking, color adjustment, and font styling.
  - Natural language AI revision chat to restyle or modify elements on the fly.
  - Seamless save and re-export flow.

- 📂 **Dynamic Template Management System (`/templates`)**:
  - Upload, inspect, and preview HTML/CSS templates with dynamic `{{placeholder}}` detection.
  - Version control for templates with one-click activation.
  - Live preview with customizable dummy values before running live jobs.

- 📊 **Batch Jobs & Campaigns Monitoring Hub (`/jobs`)**:
  - Centralized dashboard to view all past and running batch campaigns.
  - Real-time status indicators, item counts, success/failure metrics, and system health status (PostgreSQL, RedPanda, SSE connections).
  - Inspect generated posters, download outputs, open posters directly in the editor, or view detailed worker logs.

- 🖼️ **High-Fidelity Rendering & Multi-Format Export**:
  - Pixel-perfect HTML-to-image rendering using **Playwright**.
  - Export as high-resolution PNG (configurable 1x / 2x DPI scaling) or single / multi-page PDF.
  - Direct integration with AWS S3 for public asset hosting.

---

## 🏛️ Architecture Overview

```
                      ┌─────────────────────────────────────────┐
                      │          Next.js Frontend (App Router)  │
                      │  - Poster Creator  - Template Manager   │
                      │  - Visual Editor   - Campaigns Hub      │
                      └────────────────────┬────────────────────┘
                                           │ HTTP / SSE Stream
                                           ▼
                      ┌─────────────────────────────────────────┐
                      │          FastAPI Backend Service        │
                      │  - Prompt Analyzer - Topmate Client     │
                      │  - Template Engine - SSE Broadcast Hub  │
                      └─────────┬──────────────┬────────────────┘
                                │              │
                Async Tasks via │              │ Event Pub/Sub
                TaskIQ Broker   ▼              ▼
           ┌──────────────────────┐         ┌────────────────────────┐
           │     Redis Broker     │         │   RedPanda Streaming   │
           └──────────┬───────────┘         └───────────┬────────────┘
                      │                                 │
                      ▼                                 ▼
           ┌──────────────────────┐         ┌────────────────────────┐
           │ TaskIQ Worker Pool   │◄────────┤   Parallel Consumers   │
           │ (Playwright Renderers│         └────────────────────────┘
           │  & OpenRouter AI)    │
           └──────────┬───────────┘
                      │
         ┌────────────┴────────────┐
         ▼                         ▼
┌──────────────────┐      ┌──────────────────┐
│ PostgreSQL Store │      │  AWS S3 Storage  │
│ (Jobs, Templates,│      │ (Rendered PNGs & │
│  Logs, Metrics)  │      │  PDFs on CDN)    │
└──────────────────┘      └──────────────────┘
```

---

## 📁 Repository Structure

```
.
├── backend/                  # FastAPI Python backend
│   ├── app/
│   │   ├── models/           # Pydantic data schemas
│   │   ├── routers/          # API route definitions
│   │   ├── services/         # Core business logic (AI, DB, S3, Playwright)
│   │   ├── tasks/            # TaskIQ async background worker tasks
│   │   ├── config.py         # App configuration & environment settings
│   │   └── main.py           # FastAPI entry point & lifespan manager
│   ├── migrations/           # PostgreSQL schema migration scripts
│   ├── docker-compose.yml    # Full local multi-service orchestration
│   ├── Dockerfile            # Container definition with Playwright & Python 3.11
│   ├── requirements.txt      # Python dependencies
│   └── init-db.sql           # Database initialization schema
├── frontend/                 # Next.js 16 (React 19 & TypeScript) frontend
│   ├── app/
│   │   ├── components/       # UI components (Creator, Editor, Share, SSE)
│   │   ├── edit-poster/      # In-browser visual poster editor page
│   │   ├── jobs/             # Batch Jobs & Campaigns Monitoring Hub
│   │   ├── templates/        # Template management & versioning page
│   │   ├── hooks/            # Custom hooks (SSE streams, template generation)
│   │   ├── lib/              # API clients, helpers & Topmate integration
│   │   └── types/            # TypeScript interface definitions
│   └── package.json          # Frontend dependencies & scripts
├── docs/                     # Technical specifications & guides
│   ├── API_DOCUMENTATION.md
│   ├── DATABASE_SCHEMA.md
│   ├── SETUP_GUIDE.md
│   ├── TASKIQ_REDPANDA_ARCHITECTURE.md
│   └── TEMPLATE_GENERATION_API.md
├── scripts/                  # CLI test runners & utility scripts
│   ├── quick_test.py
│   ├── test_csv_job.py
│   ├── test_template_generation.py
│   ├── test_template_debug.py
│   ├── upload_sample_template.py
│   └── upload_and_test.py
└── samples/                  # Sample CSVs, test payloads, and HTML templates
    ├── sample_template_1080x1080.html
    ├── test_template.html
    ├── test_csv_with_userid.csv
    └── test_generate.json
```

---

## 🚀 Quick Start

### Prerequisites

- **Docker & Docker Compose** (recommended for running all backend services together)
- **Node.js 18+** & **npm** (for the frontend application)
- **OpenRouter API Key** (for LLM generation with Gemini models)

---

### Method A: Full Stack with Docker Compose (Recommended)

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Jaisrinivasan23/AI-Based-Poster-Generation-Tool.git
   cd AI-Based-Poster-Generation-Tool
   ```

2. **Configure Backend Environment:**
   Create a `.env` file in the `backend/` directory:
   ```bash
   cp backend/.env.example backend/.env
   ```
   Edit `backend/.env` with your API keys:
   ```env
   OPENROUTER_API_KEY=your_openrouter_api_key_here
   DJANGO_API_URL=https://gcp.galactus.run
   ```

3. **Start All Backend Services:**
   ```bash
   cd backend
   docker-compose up -d --build
   ```
   This automatically provisions:
   - **PostgreSQL 15** on port `5433` (internal `5432`)
   - **Redis 7** on port `6379`
   - **RedPanda** (Kafka streaming) on port `19092` & Web Console on port `8080`
   - **FastAPI Backend** on port `8000`
   - **TaskIQ Parallel Workers** (4 background workers)

4. **Start the Frontend:**
   ```bash
   cd ../frontend
   npm install
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

### Method B: Local Development (Without Docker)

#### 1. Backend Setup
```bash
cd backend
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
playwright install chromium

# Launch the server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

---

## ⚙️ Environment Variables Reference

### Backend (`backend/.env`)

| Variable | Required | Default | Description |
|----------|:--------:|---------|-------------|
| `OPENROUTER_API_KEY` | **Yes** | — | OpenRouter API Key for AI generation |
| `DJANGO_API_URL` | No | `https://gcp.galactus.run` | Topmate profile API base URL |
| `BASE_URL` | No | `http://localhost:8000` | Public backend base URL |
| `CORS_ORIGINS` | No | `http://localhost:3000,http://localhost:3001` | Allowed origins |
| `POSTGRES_HOST` | No | `localhost` (or `postgres`) | PostgreSQL database host |
| `POSTGRES_PORT` | No | `5433` (or `5432` in docker) | PostgreSQL database port |
| `POSTGRES_DB` | No | `poster_generation` | Database name |
| `POSTGRES_USER` | No | `poster_user` | Database user |
| `POSTGRES_PASSWORD` | No | `2005` | Database password |
| `REDIS_HOST` | No | `localhost` (or `redis`) | Redis host for TaskIQ broker |
| `REDPANDA_BROKER` | No | `localhost:19092` | Kafka/RedPanda broker address |
| `AWS_S3_BUCKET` | Optional | — | S3 bucket name for CDN uploads |
| `AWS_ACCESS_KEY_ID` | Optional | — | AWS IAM Access Key |
| `AWS_SECRET_ACCESS_KEY` | Optional | — | AWS IAM Secret Key |
| `AWS_REGION` | Optional | `ap-south-1` | AWS S3 region |

### Frontend (`frontend/.env.local`)

| Variable | Required | Default | Description |
|----------|:--------:|---------|-------------|
| `NEXT_PUBLIC_BACKEND_API_URL` | No | `http://localhost:8000` | Backend API URL for client calls |

---

## 📡 API Reference Summary

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Service health status (DB, RedPanda, S3) |
| `POST` | `/api/generate-poster` | Generate single poster or carousel from profile |
| `GET` | `/api/generate-poster/{id}/stream` | SSE stream for real-time single generation |
| `POST` | `/api/batch/jobs` | Submit a bulk generation job (CSV / usernames) |
| `GET` | `/api/batch/jobs` | List all batch jobs with status filters |
| `GET` | `/api/batch/jobs/{id}` | Get batch job status, progress & item counts |
| `GET` | `/api/batch/jobs/{id}/results` | Get all generated poster URLs for a batch job |
| `GET` | `/api/batch/jobs/{id}/stream` | SSE stream for real-time batch job progress |
| `GET` | `/api/batch/jobs/{id}/logs` | Retrieve detailed execution logs for a job |
| `POST` | `/api/batch/jobs/{id}/cancel` | Cancel an in-progress or queued batch job |
| `GET` | `/api/batch/health` | Health check for Redis, DB, and RedPanda |
| `GET` | `/api/templates` | List all saved templates with versions |
| `POST` | `/api/templates/upload` | Upload a new HTML/CSS template |
| `POST` | `/api/templates/generate` | Generate poster from template with custom data |
| `POST` | `/api/analyze-prompt` | Analyze natural language prompt to suggest fields |
| `POST` | `/api/analyze-design` | Extract design tokens from an uploaded reference image |
| `POST` | `/api/export-poster` | Render and export HTML poster as PNG or PDF |
| `POST` | `/api/upload-s3` | Upload image buffer directly to AWS S3 |

*For complete API schemas and request/response models, refer to [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md).*

---

## 📐 Supported Poster Presets

| Preset | Dimensions | Aspect Ratio | Primary Use Case |
|--------|:----------:|:------------:|------------------|
| `instagram-square` | 1080 × 1080 | 1:1 | Instagram Feed, Square Posts |
| `instagram-portrait` | 1080 × 1350 | 4:5 | Instagram Feed (Optimal Height) |
| `instagram-story` | 1080 × 1920 | 9:16 | Instagram Stories, Reels, TikTok |
| `linkedin-post` | 1200 × 1200 | 1:1 | LinkedIn Feed Carousels & Posts |
| `twitter-post` | 1200 × 675 | 16:9 | X / Twitter In-Stream Images |
| `facebook-post` | 1200 × 630 | 1.91:1 | Facebook Timeline Posts |
| `a4-portrait` | 2480 × 3508 | 1:√2 | Print-ready High-Resolution Posters |

---

## 🧪 Testing & Verification Scripts

Useful scripts are located in the `scripts/` directory:

```bash
# 1. Quick sanity test for template generation endpoint
python scripts/quick_test.py

# 2. Test batch CSV job execution
python scripts/test_csv_job.py

# 3. Seed sample templates into the database
python scripts/upload_sample_template.py

# 4. Debug template generation with detailed error traces
python scripts/test_template_debug.py
```

Sample test data (CSVs and JSON payloads) can be found in `samples/`.

---

## 🛠️ Verification & Build Checks

To verify both applications locally:

```bash
# Backend syntax & import validation
python3 -m compileall backend/app

# Frontend production compilation
cd frontend
npm run build
```

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
