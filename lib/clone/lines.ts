// Written by scripts/clone-lines.mjs: change the texts there.
export type Line = { src: string; text: string; times: [number, number][] };

export const LINES: Record<"en" | "pt", Record<"hello" | "silence" | "bye", Line>> = {
  en: {
    hello: {"src":"/clone/hello-en.mp3","text":"Hey! I'm Enrique's AI clone. Go ahead, ask me!","times":[[0.12,0.6],[0.72,0.92],[0.92,1.48],[1.48,1.8],[1.8,2.12],[2.39,2.52],[2.52,2.84],[3,3.24],[3.24,3.56]]},
    silence: {"src":"/clone/silence-en.mp3","text":"Oops, I didn't catch that. Try again?","times":[[0.12,0.6],[0.75,0.84],[0.84,1],[1,1.32],[1.32,1.64],[1.95,2.28],[2.28,2.6]]},
    bye: {"src":"/clone/bye-en.mp3","text":"You're out of questions! Now go talk to the real Enrique.","times":[[0.12,0.36],[0.36,0.44],[0.44,0.52],[0.52,1.24],[1.44,1.88],[1.88,2.04],[2.04,2.36],[2.36,2.44],[2.44,2.6],[2.6,2.92],[2.92,3.56]]},
  },
  pt: {
    hello: {"src":"/clone/hello-pt.mp3","text":"Oi! Aqui é o clone do Enrique. Pode perguntar!","times":[[0.11,0.44],[0.62,0.92],[0.92,1],[1,1.08],[1.08,1.32],[1.32,1.4],[1.4,1.88],[2.05,2.2],[2.2,2.76]]},
    silence: {"src":"/clone/silence-pt.mp3","text":"Opa, não te ouvi. Tenta de novo?","times":[[0.09,0.44],[0.6,0.76],[0.76,0.84],[0.84,1.24],[1.52,1.72],[1.72,1.88],[1.88,2.2]]},
    bye: {"src":"/clone/bye-pt.mp3","text":"Acabaram as perguntas! Agora fala com o Enrique de verdade.","times":[[0.13,0.76],[0.76,0.84],[0.84,1.56],[1.65,1.96],[1.96,2.2],[2.2,2.36],[2.36,2.44],[2.44,2.68],[2.68,2.76],[2.76,3.56]]},
  },
};
