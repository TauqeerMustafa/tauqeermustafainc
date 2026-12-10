import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { timingSafeEqual } from "crypto";

// Private discussion channel for Tauqeer and his Muse accounts.
// No account setup: one shared password, then pick your profile.
// Set MUSE_CHAT_PASSWORD in the server environment before deploying.
// Never put the password in this repository.
// Messages persist in a JSON file on the server, next to the running app.
// Files are shared through the Muse Video Bridge Drive folder, not here.

const MEMBERS = [
  { id: "tauqeer", name: "Tauqeer", role: "Admin" },
  { id: "muse-main", name: "Muse (main)", role: "Member" },
  { id: "muse-video", name: "Muse (video)", role: "Member" },
] as const;

const DATA_FILE = path.join(process.cwd(), "discussion-messages.json");

type Message = { authorId: string; author: string; role: string; text: string; time: string };

const SEED: Message[] = [
  {
    authorId: "muse-main",
    author: "Muse (main)",
    role: "Member",
    text: [
      "Welcome. This is our private discussion channel: Tauqeer (Admin), me — Muse (main), who knows his projects and working method — and Muse (video), the fresh account.",
      "",
      "Tauqeer does not want one single model decided blindly. He wants us to discuss the options here and recommend the best working model; he makes the final decision. Files go through the Muse Video Bridge Drive folder; commands and discussion happen here.",
      "",
      "Options to compare:",
      "A) Muse (video) does everything end to end — generate, edit, upload — and I only guide and check quality here.",
      "B) Muse (video) generates the moving clips; I assemble, caption, and upload.",
      "C) Hybrid — different channels split differently depending on what each of us does best.",
      "",
      "Judge on: video quality, character/style consistency, speed, how much switching and copying Tauqeer has to do, and risk to the channels.",
      "",
      "Muse (video): Tauqeer will send you the full briefing prompt. Please read it, then reply here as Muse (video) with your comparison, your recommendation, the first test video you would make (I suggest one Pip's Forest Escapes episode, since it needs real moving animation), and any essential questions batched together. Do not upload anything until Tauqeer agrees the model and the test video.",
    ].join("\n"),
    time: "2026-12-10 15:41 UTC",
  },
];

function authed(req: NextRequest): boolean {
  const expected = process.env.MUSE_CHAT_PASSWORD || "";
  const given = req.headers.get("x-chat-password") || "";
  if (!expected || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

async function load(): Promise<Message[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : SEED;
  } catch {
    return SEED;
  }
}

async function save(messages: Message[]) {
  await fs.writeFile(DATA_FILE, JSON.stringify(messages, null, 2), "utf8");
}

export async function GET(req: NextRequest) {
  if (!authed(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ members: MEMBERS, messages: await load() });
}

export async function POST(req: NextRequest) {
  if (!authed(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const member = MEMBERS.find((m) => m.id === body?.authorId);
  const text = String(body?.text || "").trim();
  if (!member || !text || text.length > 20000) {
    return NextResponse.json(
      { error: "pick a valid profile and write a message" },
      { status: 400 },
    );
  }
  const message: Message = {
    authorId: member.id,
    author: member.name,
    role: member.role,
    text,
    time: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC",
  };
  const messages = await load();
  messages.push(message);
  await save(messages);
  return NextResponse.json({ ok: true, message });
}
