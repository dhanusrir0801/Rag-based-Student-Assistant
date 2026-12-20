# RAG Based Student Assistant

An AI study assistant that answers questions **only from your own PDF notes**. Upload course material, ask questions in Short, 2-mark or 16-mark style, and generate quizzes from any document.

![Next.js](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![MongoDB Atlas](https://img.shields.io/badge/MongoDB-Atlas%20Vector%20Search-green)
![Gemini](https://img.shields.io/badge/Google-Gemini%20API-orange)
![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black)

**Live demo:** [RAG Based Student Assistant](https://rag-based-student-assistant.vercel.app/)

## Overview

General chatbots can give answers that are not in your syllabus. This project uses **Retrieval-Augmented Generation (RAG)**: it finds the most relevant parts of your uploaded notes and gives only those to the language model. If the answer is not in your documents, the assistant says it does not know instead of guessing.

## Features

| Feature | Description |
|---|---|
| PDF upload dashboard | Upload notes from the browser and see them listed in the sidebar |
| Grounded answers | Answers come only from your documents, with source file and page shown |
| Streaming responses | Answers appear word by word instead of after a long wait |
| Answer modes | Short, 2 Marks and 16 Marks formats |
| Formatted responses | Headings, bold key terms, bullet points and comparison tables |
| Ask one document | Restrict answers and quizzes to a single PDF |
| Quiz generator | Five multiple-choice questions per document, with explanations and score |
| Copy and download | Icons at the top right of every answer to copy it or save it as a Markdown note |
| Voice question | Ask by speaking, using browser speech recognition |
| Edit question | Change a previous question and get a fresh answer |
| Document management | Delete documents and show or hide the document list |
| Reliable answers | Retries and falls back to a second model when the first is busy |

## Architecture

```mermaid
flowchart LR
    U[User] --> UI[Next.js Frontend]
    UI -->|Upload PDF| UP[/api/upload/]
    UP --> EX[Extract text and split into chunks]
    EX --> EM[Gemini embeddings]
    EM --> DB[(MongoDB Atlas)]
    UI -->|Question| CH[/api/chat/]
    CH --> QE[Embed question]
    QE --> VS[Vector Search: top 5 chunks]
    DB --> VS
    VS --> LLM[Gemini streams answer from context]
    LLM --> UI
```

**Indexing:** each page is split into overlapping chunks of about 1,500 characters. Each chunk is converted to a 768-dimension embedding and saved with its source file and page number.

**Answering:** the question is embedded, the closest chunks are retrieved with Atlas Vector Search, and Gemini answers using only those chunks. The answer is streamed to the browser as it is generated.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend and API | Next.js (App Router), React, TypeScript |
| Database and vector search | MongoDB Atlas Vector Search |
| Embeddings | Gemini `gemini-embedding-2` (768 dimensions) |
| Language models | Gemini `gemini-3.5-flash-lite` with `gemini-3.6-flash` as fallback |
| PDF parsing | unpdf |
| Markdown rendering | react-markdown, remark-gfm |
| Hosting | Vercel (Mumbai region) |

## Project Structure

```
rag-based-student-assistant/
├─ app/
│  ├─ api/
│  │  ├─ chat/route.ts        streaming question answering
│  │  ├─ documents/route.ts   list and delete documents
│  │  ├─ quiz/route.ts        quiz generation
│  │  └─ upload/route.ts      PDF upload and indexing
│  ├─ globals.css
│  ├─ layout.tsx
│  └─ page.tsx                user interface
├─ lib/
│  ├─ gemini.ts               embeddings, streaming answers and quiz generation
│  └─ mongodb.ts              database connection
├─ package.json
├─ tsconfig.json
└─ vercel.json                deployment region
```

## API Reference

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/upload` | Upload a PDF (form data field `file`) |
| GET | `/api/documents` | List uploaded documents |
| DELETE | `/api/documents?name=<file>` | Delete a document |
| POST | `/api/chat` | Ask a question: `{ question, mode, doc }`. Returns a text stream; sources are in the `X-Sources` header |
| POST | `/api/quiz` | Generate a quiz: `{ doc }` |

## Getting Started

### Prerequisites

- Node.js (LTS) and Git
- A [MongoDB Atlas](https://www.mongodb.com/atlas) account (free cluster)
- A [Gemini API key](https://aistudio.google.com) from Google AI Studio

### 1. Clone and install

```bash
git clone https://github.com/dhanusrir0801/Rag-based-Student-Assistant.git
cd Rag-based-Student-Assistant
npm install
```

### 2. Configure environment variables

Create `.env.local` in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key
MONGODB_URI=your_mongodb_connection_string
```

### 3. Set up MongoDB Atlas

1. Create a free cluster and a database user.
2. Under **Network Access**, allow your IP address (`0.0.0.0/0` for Vercel).
3. Under **Search & Vector Search**, create a **Vector Search** index named `vector_index` on `student_assistant.chunks`:

```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "cosine" },
    { "type": "filter", "path": "source" }
  ]
}
```

Wait until the index status is **Ready**.

### 4. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), upload a PDF and start asking questions.

## Deployment

1. Push the repository to GitHub.
2. Import it in [Vercel](https://vercel.com).
3. Add `GEMINI_API_KEY` and `MONGODB_URI` under **Environment Variables**.
4. Deploy. Every push to `main` redeploys automatically.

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
- Chat history is not saved; it clears when the page is refreshed
- There is no authentication yet, so anyone with the link can upload and delete documents

## Roadmap

- [ ] Chat history saved in MongoDB
- [ ] User login with private documents
- [ ] Support for DOCX and PPTX files
- [ ] OCR for scanned PDFs

## Author

**Dhanusri**
B.Tech Information Technology, VSB Engineering College, Karur
GitHub: [@dhanusrir0801](https://github.com/dhanusrir0801)
