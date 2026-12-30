// Keys of the voice clone. No value is ever printed.
//   node scripts/clone-env.mjs import <other .env>   copies the two API keys into .env.local
//   node scripts/clone-env.mjs publish               sends what is in .env.local to Vercel (production)
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const FILE = ".env.local";
const KEYS = ["OPENAI_API_KEY", "CARTESIA_API_KEY"];
const PUBLISHED = [...KEYS, "CARTESIA_VOICE_PT", "CARTESIA_VOICE_EN", "CLONE_SECRET", "CLONE_FACTS"];
const VOICES = {
  CARTESIA_VOICE_PT: "Talk2urself - teste portugues",
  CARTESIA_VOICE_EN: "Talk2urself — minha voz (inglês)",
};

const parse = (path) =>
  new Map(
    readFileSync(path, "utf8")
      .split(/\r?\n/)
      .map((line) => /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line))
      .filter(Boolean)
      .map(([, name, value]) => [name, value.trim().replace(/^(["'])(.*)\1$/, "$2")]),
  );
const here = () => (existsSync(FILE) ? parse(FILE) : new Map());

function save(values) {
  // keeps every line that is already there and only replaces or adds the given names
  const lines = existsSync(FILE) ? readFileSync(FILE, "utf8").replace(/\s+$/, "").split(/\r?\n/) : [];
  for (const [name, value] of values) {
    const at = lines.findIndex((line) => line.startsWith(`${name}=`));
    if (at < 0) lines.push(`${name}=${value}`);
    else lines[at] = `${name}=${value}`;
  }
  writeFileSync(FILE, `${lines.filter((line, i) => line || i).join("\n")}\n`, { mode: 0o600 });
  console.log(`${FILE}: ${[...values.keys()].join(", ")}`);
}

const [command, source] = process.argv.slice(2);

if (command === "import") {
  const other = source ? parse(source) : new Map();
  const mine = here();
  const values = new Map();
  for (const name of KEYS) if (other.get(name)) values.set(name, other.get(name));
  const cartesia = values.get("CARTESIA_API_KEY") ?? mine.get("CARTESIA_API_KEY");
  if (!mine.get("CLONE_SECRET")) values.set("CLONE_SECRET", randomBytes(32).toString("base64url"));
  const missing = Object.entries(VOICES).filter(([name]) => !mine.get(name));
  if (cartesia && missing.length) {
    const response = await fetch("https://api.cartesia.ai/voices?is_owner=true&limit=100", {
      headers: { Authorization: `Bearer ${cartesia}`, "Cartesia-Version": "2026-08-14" },
    });
    if (!response.ok) throw new Error(`Cartesia: ${response.status}`);
    const body = await response.json();
    const voices = Array.isArray(body) ? body : body.data;
    for (const [name, title] of missing) {
      const voice = voices.find((item) => item.name === title);
      if (voice) values.set(name, voice.id);
      else console.warn(`Voz não encontrada na Cartesia: ${title}`);
    }
  }
  save(values);
} else if (command === "publish") {
  const mine = here();
  const absent = PUBLISHED.filter((name) => name !== "CLONE_FACTS" && !mine.get(name));
  if (absent.length) throw new Error(`Falta em ${FILE}: ${absent.join(", ")}`);
  for (const name of PUBLISHED.filter((item) => mine.get(item))) {
    const value = mine.get(name);
    // the value goes through the input, so it never shows up in the list of running programs
    const { status, stderr } = spawnSync(`npx -y vercel@latest env add ${name} --environment production --sensitive --force --confirm-name ${name} --yes`, {
      shell: true,
      input: value,
      encoding: "utf8",
      stdio: ["pipe", "ignore", "pipe"],
    });
    console.log(`${status === 0 ? "enviada" : "FALHOU "}  ${name}`);
    if (status !== 0) console.error((stderr ?? "").replaceAll(value, "…").trim().slice(-600));
    if (status !== 0) process.exitCode = 1;
  }
} else {
  console.error("Use: import <arquivo .env> ou publish");
  process.exitCode = 1;
}
