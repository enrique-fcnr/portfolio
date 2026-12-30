import type { Texts } from "@/lib/texts/pt";

export const EMAIL = "recruitenrique@gmail.com";
export const LINKEDIN =
  "https://www.linkedin.com/in/enrique-fernandes-b21754217";
export const GITHUB = "https://github.com/enrique-fcnr";
// the same files as the general résumés, without the phone number
export const CV = {
  en: "/cv/Enrique-Fernandes-Rolim-CV-EN.pdf",
  pt: "/cv/Enrique-Fernandes-Rolim-CV-PT.pdf",
};

// The texts of each project are in lib/texts, under the same id. What is written there also wins
// over the name, address and picture below, for a project that has its own in each language.
export const PROJECTS = [
  {
    id: "studio",
    name: "Motion catalog",
    url: "https://studio.enriquefernandes.com",
    stack: "JavaScript, CSS, WebGL, WebGPU, Node.js, Playwright",
  },
  {
    id: "talk2urself",
    name: "talk2urself",
    url: "https://talk2urself.com",
    stack: "TypeScript, Fastify, React, Three.js, pgvector, AWS",
  },
  {
    id: "cortex",
    name: "Cortex",
    url: "https://cortex.je",
    stack: "TypeScript, Supabase, PostgreSQL, pgvector",
  },
  {
    id: "contto",
    name: "Contto",
    url: "https://www.contto.sh",
    stack: "TypeScript, React Native, Supabase, Cartesia",
  },
  {
    id: "ongsave",
    name: "ONGSave",
    url: "https://ongsave.vercel.app",
    stack: "Next.js, Supabase, PostgreSQL, OpenAI, MapLibre",
  },
  {
    id: "menux",
    name: "Menux",
    url: "https://menux.co",
    stack: "TypeScript, React, Supabase, PostgreSQL",
  },
  {
    id: "alertae",
    name: "Alertaê",
    url: "https://alertae.vercel.app",
    stack: "React, Leaflet, n8n, OpenWeatherMap",
  },
] as const;

export const projectsIn = (t: Texts) =>
  PROJECTS.map((project) => ({
    ...project,
    image: `/projetos/${project.id}.webp`,
    ...t.projects.list[project.id],
  }));

export const toolsOf = ({ tools }: Texts) => [
  "TypeScript", "JavaScript", "Python", "SQL", "Node.js", "Fastify", "FastAPI",
  "React", "Next.js", "Three.js", "Tailwind", "PostgreSQL", "Supabase",
  "pgvector", "WebSocket", "OpenAI", "RAG", tools.agents, "LangGraph", "MCP",
  tools.prompts, tools.voice, tools.cloning, "Cartesia",
  "n8n", "AWS", "Docker", "Linux", "Vercel", "Railway", "GitHub Actions",
  "Playwright", "Vitest", "Claude Code", "Codex", "Meta Ads",
];
