"use client";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Message = { role: "You" | "Assistant"; text: string; sources?: string[] };
type Quiz = { question: string; options: string[]; answer: number; explanation: string };

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [documents, setDocuments] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [mode, setMode] = useState("short");
  const [showDocs, setShowDocs] = useState(false);
  const [listening, setListening] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);
  const [selectedDoc, setSelectedDoc] = useState("");
  const [view, setView] = useState<"chat" | "quiz">("chat");
  const [quiz, setQuiz] = useState<Quiz[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  async function loadDocuments() {
    try {
      const res = await fetch("/api/documents");
      const data = await res.json();
      setDocuments(data.documents ?? []);
    } catch {
      setStatus("Could not load documents.");
    }
  }

  useEffect(() => {
    loadDocuments();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const picker = e.target;
    const file = picker.files?.[0];
    if (!file) return;
    setStatus("Analysing document...");
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body });
      const data = await res.json();
      setStatus(res.ok ? `Ready: ${data.name}` : data.error);
      await loadDocuments();
    } catch {
      setStatus("Upload failed. Try again.");
    }
    picker.value = "";
  }

  async function removeDocument(name: string) {
    if (!confirm(`Delete ${name}?`)) return;
    const res = await fetch(`/api/documents?name=${encodeURIComponent(name)}`, {
      method: "DELETE",
    });
    setStatus(res.ok ? `Deleted: ${name}` : "Delete failed.");
    if (selectedDoc === name) setSelectedDoc("");
    await loadDocuments();
  }

  async function makeQuiz() {
    if (!selectedDoc) {
      setStatus("Select a document first.");
      return;
    }
    setQuizLoading(true);
    setStatus("Creating quiz...");
    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ doc: selectedDoc }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.error);
      } else {
        setQuiz(data.questions);
        setPicked(new Array(data.questions.length).fill(-1));
        setSubmitted(false);
        setView("quiz");
        setStatus("");
      }
    } catch {
      setStatus("Could not create quiz.");
    }
    setQuizLoading(false);
  }

  const score = quiz.filter((q, i) => picked[i] === q.answer).length;

  function startVoice() {
    const w = window as any;
    const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Recognition) {
      alert("Voice input is not supported. Use Chrome or Edge.");
      return;
    }
    const rec = new Recognition();
    rec.lang = "en-IN";
    rec.onresult = (e: any) => setInput(e.results[0][0].transcript);
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  }

  async function copyAnswer(text: string, i: number) {
    await navigator.clipboard.writeText(text);
    setCopied(i);
    setTimeout(() => setCopied(null), 1500);
  }

  function downloadAnswer(text: string) {
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "answer.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  function startEdit(i: number) {
    setEditIndex(i);
    setInput(messages[i].text);
  }

  function cancelEdit() {
    setEditIndex(null);
    setInput("");
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || loading) return;
    const history = editIndex === null ? messages : messages.slice(0, editIndex);
    setMessages([...history, { role: "You", text: question }]);
    setInput("");
    setEditIndex(null);
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, mode, doc: selectedDoc }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        setMessages((m) => [
          ...m,
          { role: "Assistant", text: data.error ?? "Something went wrong" },
        ]);
      } else {
        const sources: string[] = JSON.parse(
          decodeURIComponent(res.headers.get("X-Sources") ?? "[]")
        );
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let text = "";
        let added = false;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          text += decoder.decode(value, { stream: true });
          const current = text;
          if (!added) {
            added = true;
            setMessages((m) => [...m, { role: "Assistant", text: current, sources }]);
          } else {
            setMessages((m) =>
              m.map((x, i) => (i === m.length - 1 ? { ...x, text: current } : x))
            );
          }
        }
        if (!added) {
          setMessages((m) => [...m, { role: "Assistant", text: "No answer generated.", sources }]);
        }
      }
    } catch {
      setMessages((m) => [...m, { role: "Assistant", text: "Network error. Try again." }]);
    }
    setLoading(false);
  }

  const waiting = loading && messages[messages.length - 1]?.role === "You";

  return (
    <div className="app">
      <aside>
        <h1>🎓 Student Assistant</h1>
        <label className="upload">
          + Upload PDF
          <input type="file" accept=".pdf" onChange={upload} hidden />
        </label>
        <p className="status">{status}</p>

        <p className="label">Ask / Quiz from</p>
        <select
          className="doc-select"
          value={selectedDoc}
          onChange={(e) => setSelectedDoc(e.target.value)}
        >
          <option value="">All documents</option>
          {documents.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <button type="button" className="quiz-btn" onClick={makeQuiz} disabled={quizLoading}>
          {quizLoading ? "Creating..." : "📝 Generate Quiz"}
        </button>

        <button type="button" className="doc-head" onClick={() => setShowDocs(!showDocs)}>
          <span>Documents ({documents.length})</span>
          <span>{showDocs ? "▲" : "▼"}</span>
        </button>
        {showDocs && (
          <ul>
            {documents.map((d) => (
              <li key={d} className="doc">
                <span>📄 {d}</span>
                <button type="button" className="link" onClick={() => removeDocument(d)}>
                  🗑️
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <main>
        {view === "quiz" ? (
          <div className="quiz">
            <div className="quiz-top">
              <h2>Quiz: {selectedDoc}</h2>
              <button type="button" className="link" onClick={() => setView("chat")}>
                ← Back to chat
              </button>
            </div>
            {quiz.map((q, qi) => (
              <div key={qi} className="q">
                <strong>{qi + 1}. {q.question}</strong>
                {q.options.map((o, oi) => {
                  let cls = "opt";
                  if (submitted && oi === q.answer) cls += " correct";
                  else if (submitted && picked[qi] === oi) cls += " wrong";
                  else if (!submitted && picked[qi] === oi) cls += " picked";
                  return (
                    <button
                      key={oi}
                      type="button"
                      className={cls}
                      onClick={() => {
                        if (submitted) return;
                        setPicked((p) => p.map((v, k) => (k === qi ? oi : v)));
                      }}
                    >
                      {o}
                    </button>
                  );
                })}
                {submitted && <small>💡 {q.explanation}</small>}
              </div>
            ))}
            {!submitted ? (
              <button
                type="button"
                className="send big"
                disabled={picked.includes(-1)}
                onClick={() => setSubmitted(true)}
              >
                Submit
              </button>
            ) : (
              <div className="score">
                <h2>Score: {score} / {quiz.length}</h2>
                <button type="button" className="send big" onClick={makeQuiz}>
                  New Quiz
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="chat">
              {messages.length === 0 && (
                <div className="welcome">
                  <h2>How can I help you study?</h2>
                  <p>Upload a PDF and ask a question.</p>
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={m.role === "You" ? "row user" : "row bot"}>
                  <div className={m.role === "You" ? "bubble" : "bubble md"}>
                    {m.role === "Assistant" && (
                      <div className="actions">
                        <button type="button" title="Copy" onClick={() => copyAnswer(m.text, i)}>
                          {copied === i ? "✅" : "📋"}
                        </button>
                        <button type="button" title="Download" onClick={() => downloadAnswer(m.text)}>
                          ⬇️
                        </button>
                      </div>
                    )}
                    {m.role === "You" ? (
                      m.text
                    ) : (
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.text}</ReactMarkdown>
                    )}
                  </div>
                  {m.sources && <small>{m.sources.join(", ")}</small>}
                  {m.role === "You" && !loading && (
                    <button type="button" className="link" onClick={() => startEdit(i)}>
                      ✏️ Edit
                    </button>
                  )}
                </div>
              ))}
              {waiting && <div className="row bot"><div className="bubble">Thinking...</div></div>}
              <div ref={endRef} />
            </div>

            <form onSubmit={send}>
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="short">Short</option>
                <option value="two">2 Marks</option>
                <option value="sixteen">16 Marks</option>
              </select>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question..."
              />
              <button type="button" className="link" onClick={startVoice}>
                {listening ? "🔴" : "🎤"}
              </button>
              {editIndex !== null && (
                <button type="button" className="link" onClick={cancelEdit}>Cancel</button>
              )}
              <button className="send" disabled={loading}>
                {editIndex === null ? "Send" : "Update"}
              </button>
            </form>
          </>
        )}
      </main>
    </div>
  );
}