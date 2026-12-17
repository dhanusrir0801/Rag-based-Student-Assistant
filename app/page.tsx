"use client";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Message = { role: "You" | "Assistant"; text: string; sources?: string[] };

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [documents, setDocuments] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [mode, setMode] = useState("short");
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
        body: JSON.stringify({ question, mode }),
      });
      const data = await res.json();
      setMessages((m) => [
        ...m,
        { role: "Assistant", text: data.answer ?? data.error, sources: data.sources },
      ]);
    } catch {
      setMessages((m) => [...m, { role: "Assistant", text: "Network error. Try again." }]);
    }
    setLoading(false);
  }

  return (
    <div className="app">
      <aside>
        <h1>🎓 Student Assistant</h1>
        <label className="upload">
          + Upload PDF
          <input type="file" accept=".pdf" onChange={upload} hidden />
        </label>
        <p className="status">{status}</p>
        <h2>Documents</h2>
        <ul>
          {documents.map((d) => (
            <li key={d}>📄 {d}</li>
          ))}
        </ul>
      </aside>

      <main>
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
          {loading && <div className="row bot"><div className="bubble">Thinking...</div></div>}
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
          {editIndex !== null && (
            <button type="button" className="link" onClick={cancelEdit}>Cancel</button>
          )}
          <button className="send" disabled={loading}>
            {editIndex === null ? "Send" : "Update"}
          </button>
        </form>
      </main>
    </div>
  );
}