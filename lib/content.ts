export const EMAIL = "recruitenrique@gmail.com";
export const LINKEDIN =
  "https://www.linkedin.com/in/enrique-fernandes-b21754217";
export const GITHUB = "https://github.com/enrique-fcnr";
// the same files as the general résumés, without the phone number
export const CV_PT = "/cv/Enrique-Fernandes-Rolim-CV-PT.pdf";
export const CV_EN = "/cv/Enrique-Fernandes-Rolim-CV-EN.pdf";

export type Project = {
  id: string;
  name: string;
  url: string;
  role: string;
  text: string;
  fact: { value: string; label: string };
  stack: string;
};

export const PROJECTS: Project[] = [
  {
    id: "talk2urself",
    name: "talk2urself",
    url: "https://talk2urself.com",
    role: "Projeto pessoal, feito sozinho",
    text: "Uma IA de voz que lembra do que você conta e, aos poucos, passa a responder com a sua própria voz.",
    fact: {
      value: "3 dias",
      label: "do primeiro commit do avatar 3D até ele no ar",
    },
    stack: "TypeScript, Fastify, React, Three.js, pgvector, AWS",
  },
  {
    id: "cortex",
    name: "Cortex",
    url: "https://cortex.je",
    role: "ShiftLabs, backend e IA",
    text: "Atendimento ao cliente com agentes de IA, que passam a conversa para uma pessoa quando o caso pede.",
    fact: {
      value: "~5 s",
      label: "para o agente responder. Antes eram de 27 a 30",
    },
    stack: "TypeScript, Supabase, PostgreSQL, pgvector",
  },
  {
    id: "contto",
    name: "Contto",
    url: "https://www.contto.sh",
    role: "ShiftLabs, backend e pipeline de IA",
    text: "Histórias de dormir criadas por IA e narradas na voz de alguém da família.",
    fact: {
      value: "< 1 min",
      label: "para gerar uma história narrada. Antes levava cerca de 1 hora",
    },
    stack: "TypeScript, React Native, Supabase, Cartesia",
  },
  {
    id: "ongsave",
    name: "ONGSave",
    url: "https://ongsave.vercel.app",
    role: "FIAP NEXT 2026, desenvolvimento solo",
    text: "Uma foto do excedente do supermercado vira doação: a IA analisa, a ONG reserva e o motorista entrega.",
    fact: { value: "3º lugar", label: "no FIAP NEXT 2026" },
    stack: "Next.js, Supabase, PostgreSQL, OpenAI, MapLibre",
  },
  {
    id: "menux",
    name: "Menux",
    url: "https://menux.co",
    role: "ShiftLabs, produto, backend e growth",
    text: "Um cardápio digital que conversa com a mesa: explica pratos e respeita restrições.",
    fact: {
      value: "1º cliente",
      label: "veio das landing pages e da estratégia de growth que criei",
    },
    stack: "TypeScript, React, Supabase, PostgreSQL",
  },
  {
    id: "alertae",
    name: "Alertaê",
    url: "https://alertae.vercel.app",
    role: "FIAP NEXT 2025, front-end, UX e chatbot",
    text: "Alertas de clima extremo com rotas seguras e um chatbot que orienta o que fazer.",
    fact: { value: "2º lugar", label: "no FIAP NEXT 2025" },
    stack: "React, Leaflet, n8n, OpenWeatherMap",
  },
];

export const AWARDS = [
  {
    place: "2º",
    title: "FIAP NEXT 2025",
    text: "Com o Alertaê. Liderei o front‑end e a UX e criei o chatbot de IA.",
  },
  {
    place: "3º",
    title: "FIAP NEXT 2026",
    text: "Com o ONGSave. Todo o desenvolvimento foi meu.",
  },
  {
    place: "3º",
    title: "Bolsa de mérito FIAP",
    text: "Terceiro maior desempenho da turma no 4º semestre, com bolsa de 25%.",
  },
];

export const PATH = [
  {
    name: "ShiftLabs",
    role: "Product Engineer, IA e backend",
    dates: "2026 até hoje",
    text: "Construo produtos com IA da definição ao deploy. Cortex, Contto e Menux passam por aqui.",
  },
  {
    name: "Anúncios para Arquitetos",
    role: "Analista de Performance & Growth",
    dates: "2025 a 2026",
    text: "Cuidei da aquisição paga de várias contas e fui top performer da operação, contribuindo para mais de R$ 160 mil em faturamento em um único mês.",
  },
  {
    name: "FIAP",
    role: "Engenharia de Software",
    dates: "2024 a 2028",
    text: "Bacharelado em andamento, com dois pódios no FIAP NEXT e bolsa de mérito no caminho.",
  },
  {
    name: "Up Forces",
    role: "Fundador e desenvolvedor",
    dates: "2022 a 2024",
    text: "Meu e-commerce: temas, integração com os Correios, tracking e testes A/B, tudo feito por mim.",
  },
];

export const TOOLS = [
  "TypeScript", "JavaScript", "Python", "SQL", "Node.js", "Fastify", "FastAPI",
  "React", "Next.js", "Three.js", "Tailwind", "PostgreSQL", "Supabase",
  "pgvector", "WebSocket", "OpenAI", "RAG", "Agentes de IA", "LangGraph", "MCP",
  "Engenharia de prompts", "Voz em tempo real", "Clonagem de voz", "Cartesia",
  "n8n", "AWS", "Docker", "Linux", "Vercel", "Railway", "GitHub Actions",
  "Playwright", "Vitest", "Claude Code", "Codex", "Meta Ads",
];

// shown around the jiu-jitsu character in the footer: three on each side
export const PERSONAL = {
  left: [
    { title: "Jiu-jitsu", text: "faixa azul" },
    { title: "Musculação", text: "e corrida" },
    { title: "Filosofia", text: "e música de todos os gêneros" },
  ],
  right: [
    { title: "Trabalho em equipe", text: "e explico o técnico de um jeito simples" },
    { title: "Inglês fluente", text: "e espanhol intermediário" },
    { title: "Cabeça de dono", text: "abri um negócio aos 16" },
  ],
};
