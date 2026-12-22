"use client";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  GraduationCap,
  Lightbulb,
  ListChecks,
  LogOut,
  MessageSquare,
  Mic,
  Pencil,
  Plus,
  Trash2,
  Upload,
  User,
} from "lucide-react";

type Message = { role: "You" | "Assistant"; text: string; sources?: string[] };
type Quiz = { question: string; options: string[]; answer: number; explanation: string };
type ChatItem = { id: string; title: string };

export default function Chat({
  name,
  signOutAction,
}: {
  name: string;
  signOutAction: () => Promise<void>;
}) {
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
  const [quizDoc, setQuizDoc] = useState("");
  const [view, setView] = useState<"chat" | "quiz">("chat");
  const [quiz, setQuiz] = useState<Quiz[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const [chatId, setChatId] = useState("");
  const [chats, setChats] = useState<ChatItem[]>([]);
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

  async function loadChats() {
    try {
      const res = await fetch("/api/chats");
      const data = await res.json();
      setChats(data.chats ?? []);
    } catch {
      /* history is optional, ignore errors */
    }
  }

  useEffect(() => {
    loadDocuments();
    loadChats();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function saveChat(id: string, msgs: Message[]) {
    try {
      await fetch("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, title: msgs[0]?.text ?? "New chat", messages: msgs }),
      });
      await loadChats();
    } catch {
      /* ignore save errors */
    }
  }

  async function openChat(id: string) {
    try {
      const res = await fetch(`/api/chats?id=${encodeURIComponent(id)}`);
      const data = await res.json();
      if (data.chat) {
        setMessages(data.chat.messages);
        setChatId(id);
        setView("chat");
        setEditIndex(null);
        setInput("");
      }
    } catch {
      setStatus("Could not open chat.");
    }
  }

  function newChat() {
    setMessages([]);
    setChatId("");
    setInput("");
    setEditIndex(null);
    setView("chat");
  }

  async function removeChat(id: string) {
    if (!confirm("Delete this chat?")) return;
    await fetch(`/api/chats?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (id === chatId) newChat();
    await loadChats();
  }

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

  async function removeDocument(docName: string) {
    if (!confirm(`Delete ${docName}?`)) return;
    const res = await fetch(`/api/documents?name=${encodeURIComponent(docName)}`, {
      method: "DELETE",
    });
    setStatus(res.ok ? `Deleted: ${docName}` : "Delete failed.");
    if (selectedDoc === docName) setSelectedDoc("");
    if (quizDoc === docName) setQuizDoc("");
    await loadDocuments();
  }

  async function makeQuiz() {
    if (!quizDoc) {
      setStatus("Choose a quiz document first.");
      return;
    }
    setQuizLoading(true);
    setStatus("Creating quiz...");
    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ doc: quizDoc }),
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

    let id = chatId;
    if (!id) {
      id = crypto.randomUUID();
      setChatId(id);
    }

    const history = editIndex === null ? messages : messages.slice(0, editIndex);
    const base: Message[] = [...history, { role: "You", text: question }];
    setMessages(base);
    setInput("");
    setEditIndex(null);
    setLoading(true);

    let final: Message[] | null = null;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, mode, doc: selectedDoc }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        setMessages([...base, { role: "Assistant", text: data.error ?? "Something went wrong" }]);
      } else {
        const sources: string[] = JSON.parse(
          decodeURIComponent(res.headers.get("X-Sources") ?? "[]")
        );
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let text = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          text += decoder.decode(value, { stream: true });
          setMessages([...base, { role: "Assistant", text, sources }]);
        }
        final = [
          ...base,
          { role: "Assistant", text: text || "No answer generated.", sources },
        ];
        setMessages(final);
      }
    } catch {
      setMessages([...base, { role: "Assistant", text: "Network error. Try again." }]);
    }
    setLoading(false);
    if (final) await saveChat(id, final);
  }

  const waiting = loading && messages[messages.length - 1]?.role === "You";

  return (
    <div className="app">
      <aside>
        <h1 className="brand">
          <GraduationCap size={24} />
          Student Assistant
        </h1>

        <div className="user-box">
          <span className="user-name">
            <User size={15} />
            <span>{name}</span>
          </span>
          <form action={signOutAction}>
            <button type="submit" className="icon-btn danger" title="Sign out">
              <LogOut size={16} />
            </button>
          </form>
        </div>

        <label className="upload">
          <Upload size={18} />
          Upload PDF
          <input type="file" accept=".pdf" onChange={upload} hidden />
        </label>
        <p className="status">{status}</p>

        <button type="button" className="new-chat" onClick={newChat}>
          <Plus size={16} />
          New Chat
        </button>
        <p className="label">Chats</p>
        <div className="chat-list">
          {chats.length === 0 && <small>No saved chats yet.</small>}
          {chats.map((c) => (
            <div key={c.id} className={c.id === chatId ? "chat-item active" : "chat-item"}>
              <button type="button" className="chat-title" onClick={() => openChat(c.id)}>
                <MessageSquare size={15} />
                <span>{c.title}</span>
              </button>
              <button
                type="button"
                className="icon-btn danger"
                title="Delete chat"
                onClick={() => removeChat(c.id)}
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>

                <p className="label">Ask questions from</p>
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

        <p className="label">Quiz from</p>
        <select
          className="doc-select"
          value={quizDoc}
          onChange={(e) => setQuizDoc(e.target.value)}
        >
          <option value="">Choose a document</option>
          {documents.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <button type="button" className="quiz-btn" onClick={makeQuiz} disabled={quizLoading}>
          <ListChecks size={18} />
          {quizLoading ? "Creating..." : "Generate Quiz"}
        </button>

        <button type="button" className="doc-head" onClick={() => setShowDocs(!showDocs)}>
          <span>Documents ({documents.length})</span>
          {showDocs ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>
        {showDocs && (
          <ul>
            {documents.map((d) => (
              <li key={d} className="doc">
                <span className="doc-name">
                  <FileText size={15} />
                  <span>{d}</span>
                </span>
                <button
                  type="button"
                  className="icon-btn danger"
                  title="Delete document"
                  onClick={() => removeDocument(d)}
                >
                  <Trash2 size={15} />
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
              <h2>Quiz: {quizDoc}</h2>
              <button type="button" className="icon-btn" onClick={() => setView("chat")}>
                <ArrowLeft size={16} />
                Back to chat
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
                {submitted && (
                  <small className="hint">
                    <Lightbulb size={14} />
                    {q.explanation}
                  </small>
                )}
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
                          {copied === i ? <Check size={15} /> : <Copy size={15} />}
                        </button>
                        <button type="button" title="Download" onClick={() => downloadAnswer(m.text)}>
                          <Download size={15} />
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
                    <button type="button" className="icon-btn" onClick={() => startEdit(i)}>
                      <Pencil size={14} />
                      Edit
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
              <button
                type="button"
                className={listening ? "icon-btn mic recording" : "icon-btn mic"}
                title="Speak your question"
                onClick={startVoice}
              >
                <Mic size={20} />
              </button>
              {editIndex !== null && (
                <button type="button" className="icon-btn" onClick={cancelEdit}>Cancel</button>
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