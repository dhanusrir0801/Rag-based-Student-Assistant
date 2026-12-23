# RAG Based Student Assistant

An AI study assistant that answers questions **only from your own PDF notes**. Sign in with Google, upload your course material, ask questions in Short, 2-mark or 16-mark style, and generate quizzes from any document. Every student sees only their own documents and chats.

![Next.js](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![MongoDB Atlas](https://img.shields.io/badge/MongoDB-Atlas%20Vector%20Search-green)
![Gemini](https://img.shields.io/badge/Google-Gemini%20API-orange)
![Auth.js](https://img.shields.io/badge/Auth.js-Google%20Login-purple)
![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black)

**Live demo:** [RAG Based Student Assistant](https://rag-based-student-assistant.vercel.app/)

## Overview

General chatbots can give answers that are not in your syllabus. This project uses **Retrieval-Augmented Generation (RAG)**: it finds the most relevant parts of your uploaded notes and gives only those to the language model. If the answer is not in your documents, the assistant says it does not know instead of guessing.

## Features

| Feature | Description |
|---|---|
| Google login | Sign in with a Google account using Auth.js |
| Private workspace | Documents and chats are saved per user, so students never see each other's data |
| PDF upload dashboard | Upload notes from the browser and see them listed in the sidebar |
| Grounded answers | Answers come only from your documents, with source file and page shown |
| Streaming responses | Answers appear word by word instead of after a long wait |
| Answer modes | Short, 2 Marks and 16 Marks formats |
| Formatted responses | Headings, bold key terms, bullet points and comparison tables |
| Ask one document | Restrict answers to a single PDF, or search all your documents |
| Quiz generator | Five multiple-choice questions from a chosen document, with explanations and score |
| Chat history | Chats are saved in MongoDB, so they survive a refresh and can be reopened or deleted |
| Copy and download | Icons at the top right of every answer to copy it or save it as a Markdown note |
| Voice question | Ask by speaking, using browser speech recognition |
| Edit question | Change a previous question and get a fresh answer |
| Document management | Delete documents and show or hide the document list |
| Reliable answers | Retries and falls back to a second model when the first is busy |

## Architecture

```mermaid
flowchart LR
    U[User] -->|Google login| AU[Auth.js]
    U --> UI[Next.js Frontend]
    UI -->|Upload PDF| UP[/api/upload/]
    UP --> EX[Extract text and split into chunks]
    EX --> EM[Gemini embeddings]
    EM --> DB[(MongoDB Atlas)]
    UI -->|Question| CH[/api/chat/]
    CH --> QE[Embed question]
    QE --> VS[Vector Search filtered by owner]
    DB --> VS
    VS --> LLM[Gemini streams answer from context]
    LLM --> UI
    UI -->|Save and load| HI[/api/chats/]
    HI --> DB
```

**Indexing:** each page is split into overlapping chunks of about 1,500 characters. Each chunk is converted to a 768-dimension embedding and saved with its source file, page number and owner.

**Answering:** the question is embedded, the closest chunks belonging to the signed-in user are retrieved with Atlas Vector Search, and Gemini answers using only those chunks. The answer is streamed to the browser as it is generated.

**Privacy:** every API route checks the signed-in user's email. Documents are stored with an `owner` field and chats with the owner's email, and all queries filter on it.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend and API | Next.js (App Router), React, TypeScript |
| Authentication | Auth.js (next-auth v5) with Google OAuth |
| Database and vector search | MongoDB Atlas Vector Search |
| Embeddings | Gemini `gemini-embedding-2` (768 dimensions) |
| Language models | Gemini `gemini-3.5-flash-lite` with `gemini-3.6-flash` as fallback |
| PDF parsing | unpdf |
| Markdown rendering | react-markdown, remark-gfm |
| Icons | lucide-react |
| Hosting | Vercel (Mumbai region) |

## Project Structure

```
rag-based-student-assistant/
├─ app/
│  ├─ api/
│  │  ├─ auth/[...nextauth]/route.ts   Auth.js route handler
│  │  ├─ chat/route.ts                 streaming question answering
│  │  ├─ chats/route.ts                save, list and delete chat history
│  │  ├─ documents/route.ts            list and delete documents
│  │  ├─ quiz/route.ts                 quiz generation
│  │  └─ upload/route.ts               PDF upload and indexing
│  ├─ Chat.tsx                         chat interface (client component)
│  ├─ globals.css
│  ├─ layout.tsx
│  └─ page.tsx                         login screen or chat, depending on session
├─ lib/
│  ├─ gemini.ts                        embeddings, streaming answers and quiz generation
│  └─ mongodb.ts                       database connection
├─ auth.ts                             Auth.js configuration
├─ package.json
├─ tsconfig.json
└─ vercel.json                         deployment region
```

## API Reference

All routes require a signed-in user and return `401` otherwise.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/upload` | Upload a PDF (form data field `file`) |
| GET | `/api/documents` | List your documents |
| DELETE | `/api/documents?name=<file>` | Delete one of your documents |
| POST | `/api/chat` | Ask a question: `{ question, mode, doc }`. Returns a text stream; sources are in the `X-Sources` header |
| POST | `/api/quiz` | Generate a quiz: `{ doc }` |
| GET | `/api/chats` | List your chats, or fetch one with `?id=<chatId>` |
| POST | `/api/chats` | Save a chat: `{ id, title, messages }` |
| DELETE | `/api/chats?id=<chatId>` | Delete a chat |

## Getting Started

### Prerequisites

- Node.js (LTS) and Git
- A [MongoDB Atlas](https://www.mongodb.com/atlas) account (free cluster)
- A [Gemini API key](https://aistudio.google.com) from Google AI Studio
- A Google Cloud project with an OAuth client (for login)

### 1. Clone and install

```bash
git clone https://github.com/dhanusrir0801/Rag-based-Student-Assistant.git
cd Rag-based-Student-Assistant
npm install
```

### 2. Set up Google login

1. In [Google Cloud Console](https://console.cloud.google.com), create a project and configure the OAuth consent screen (External).
2. Create an **OAuth client ID** of type **Web application**.
3. Add these **Authorized JavaScript origins**:
   - `http://localhost:3000`
   - your deployed URL, for example `https://rag-based-student-assistant.vercel.app`
4. Add these **Authorized redirect URIs**:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://your-deployed-url/api/auth/callback/google`
5. Publish the app so that any Google account can sign in.

### 3. Configure environment variables

Create `.env.local` in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key
MONGODB_URI=your_mongodb_connection_string
AUTH_SECRET=a_long_random_string
AUTH_GOOGLE_ID=your_google_client_id
AUTH_GOOGLE_SECRET=your_google_client_secret
```

Generate `AUTH_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Never commit `.env.local`; it is listed in `.gitignore`.

### 4. Set up MongoDB Atlas

1. Create a free cluster and a database user.
2. Under **Network Access**, allow your IP address (use `0.0.0.0/0` for Vercel).
3. Under **Search & Vector Search**, create a **Vector Search** index named `vector_index` on `student_assistant.chunks`:

```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "cosine" },
    { "type": "filter", "path": "source" },
    { "type": "filter", "path": "owner" }
  ]
}
```

Wait until the index status is **Ready**. The `chats` collection is created automatically.

### 5. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), sign in with Google, upload a PDF and start asking questions.

## Deployment

1. Push the repository to GitHub.
2. Import it in [Vercel](https://vercel.com).
3. Add `GEMINI_API_KEY`, `MONGODB_URI`, `AUTH_SECRET`, `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` under **Environment Variables** for Production and Preview.
4. Deploy. Every push to `main` redeploys automatically.

If a variable is added after a deployment, redeploy so that it takes effect.

## Example Questions

| Mode | Question |
|---|---|
| Short | What is a primary key? |
| 2 Marks | What is normalization? |
| 16 Marks | Explain the ACID properties. |
| Comparison | Difference between SQL and NoSQL |
| Not in notes | What is BCNF? (should answer that it does not know) |

## Limitations

- PDFs must contain selectable text; scanned PDFs are not supported
- Maximum file size is 4 MB, and very long documents should be uploaded one unit at a time
- The Gemini free tier has rate limits and can be busy at peak times
- Only Google sign-in is supported
- Documents uploaded before login was added have no owner and are not shown

## Roadmap

- [ ] Support for DOCX and PPTX files
- [ ] OCR for scanned PDFs
- [ ] Share a document with other students
- [ ] Usage limits per user

## Author

**Dhanusri**
B.Tech Information Technology, VSB Engineering College, Karur
GitHub: [@dhanusrir0801](https://github.com/dhanusrir0801)