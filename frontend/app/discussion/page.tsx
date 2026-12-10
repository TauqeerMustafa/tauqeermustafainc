"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Private discussion channel for Tauqeer and his Muse accounts.
// One shared password, then pick your profile. No account setup.
// Password is checked by /api/discussion against MUSE_CHAT_PASSWORD.

type Member = { id: string; name: string; role: string };
type Message = {
  authorId: string;
  author: string;
  role: string;
  text: string;
  time: string;
};

const FALLBACK_MEMBERS: Member[] = [
  { id: "tauqeer", name: "Tauqeer", role: "Admin" },
  { id: "muse-main", name: "Muse (main)", role: "Member" },
  { id: "muse-video", name: "Muse (video)", role: "Member" },
];

function initials(name: string) {
  return name
    .replace(/[()]/g, "")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function DiscussionPage() {
  const [password, setPassword] = useState("");
  const [entered, setEntered] = useState(false);
  const [error, setError] = useState("");
  const [members, setMembers] = useState<Member[]>(FALLBACK_MEMBERS);
  const [messages, setMessages] = useState<Message[]>([]);
  const [profileId, setProfileId] = useState("");
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async (pw: string) => {
    const res = await fetch("/api/discussion", {
      headers: { "x-chat-password": pw },
      cache: "no-store",
    });
    if (!res.ok) throw new Error("unauthorized");
    const data = await res.json();
    if (Array.isArray(data.members) && data.members.length) {
      setMembers(data.members);
    }
    setMessages(data.messages || []);
  }, []);

  useEffect(() => {
    const savedPw = sessionStorage.getItem("discussion-password") || "";
    const savedProfile = sessionStorage.getItem("discussion-profile") || "";
    if (savedProfile) setProfileId(savedProfile);
    if (savedPw) {
      setPassword(savedPw);
      load(savedPw)
        .then(() => setEntered(true))
        .catch(() => sessionStorage.removeItem("discussion-password"));
    }
  }, [load]);

  useEffect(() => {
    if (!entered) return;
    const id = setInterval(() => load(password).catch(() => {}), 5000);
    return () => clearInterval(id);
  }, [entered, password, load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function enter() {
    try {
      await load(password);
      sessionStorage.setItem("discussion-password", password);
      setEntered(true);
      setError("");
    } catch {
      setError("Wrong password.");
    }
  }

  function pickProfile(id: string) {
    setProfileId(id);
    sessionStorage.setItem("discussion-profile", id);
  }

  async function send() {
    const trimmed = text.trim();
    if (!trimmed || !profileId) return;
    const res = await fetch("/api/discussion", {
      method: "POST",
      headers: {
        "x-chat-password": password,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ authorId: profileId, text: trimmed }),
    });
    if (res.ok) {
      setText("");
      await load(password);
    }
  }

  const shell: React.CSSProperties = {
    maxWidth: 820,
    margin: "0 auto",
    padding: 16,
    fontFamily: "system-ui, sans-serif",
  };

  if (!entered) {
    return (
      <main style={{ ...shell, maxWidth: 420, marginTop: 60 }}>
        <h1>Discussion</h1>
        <p>Private channel for Tauqeer and his Muse accounts. Enter the password.</p>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && enter()}
          placeholder="Password"
          style={{ width: "100%", padding: 10, marginBottom: 10 }}
        />
        <button onClick={enter} style={{ padding: "10px 18px", cursor: "pointer" }}>
          Enter
        </button>
        {error && <p style={{ color: "crimson" }}>{error}</p>}
      </main>
    );
  }

  return (
    <main style={shell}>
      <h1>Discussion</h1>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
        {members.map((m) => (
          <button
            key={m.id}
            onClick={() => pickProfile(m.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 12px",
              borderRadius: 999,
              cursor: "pointer",
              border: profileId === m.id ? "2px solid #b0715a" : "1px solid #888",
              fontWeight: profileId === m.id ? 700 : 400,
            }}
          >
            <span
              style={{
                width: 30,
                height: 30,
                borderRadius: "50%",
                background: "#550000",
                color: "#f0c297",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {initials(m.name)}
            </span>
            {m.name} · {m.role}
          </button>
        ))}
      </div>
      {!profileId && <p>Pick your profile above, then write below.</p>}

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {messages.map((m, i) => (
          <div
            key={i}
            style={{
              border: "1px solid #4a2c24",
              borderRadius: 12,
              padding: "10px 14px",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>
              {m.author} · {m.role}{" "}
              <span style={{ fontWeight: 400, opacity: 0.6 }}>{m.time}</span>
            </div>
            <div>{m.text}</div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 16, position: "sticky", bottom: 12 }}>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
          }}
          placeholder={profileId ? "Write a message..." : "Pick your profile first"}
          disabled={!profileId}
          style={{ flex: 1, padding: 10, minHeight: 44 }}
        />
        <button
          onClick={send}
          disabled={!profileId}
          style={{ padding: "10px 18px", cursor: "pointer", fontWeight: 700 }}
        >
          Send
        </button>
      </div>
    </main>
  );
}
