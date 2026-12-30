# Portfólio de Enrique Fernandes Rolim

Site pessoal com projetos, premiações, trajetória e contato.

Feito com Next.js, React, TypeScript, Tailwind CSS, Motion e Matter.js.

## Rodar

```bash
npm install
npm run dev
```

Abra http://localhost:3000.

## Onde mudar cada coisa

- `lib/texts/`: textos em inglês e português
- `lib/content.ts`: links, currículos, projetos e ferramentas
- `components/`: uma seção por arquivo
- `public/cv/`: currículos para baixar (versões sem telefone)
- `scripts/`: recorte do fundo das ilustrações em `assets/` (Python com OpenCV, SciPy e Pillow)

## Idiomas

`/` é em inglês e `/pt` em português. O seletor do topo troca os textos na hora, sem recarregar, e o botão de currículo baixa o arquivo do idioma escolhido.

- `lib/texts/en.ts` e `lib/texts/pt.ts`: todos os textos do site. O TypeScript acusa se faltar algum em um dos dois
- `components/language.tsx`: o seletor e a troca

## Clone por voz

A seção "Converse com o meu clone" responde perguntas faladas, em português ou inglês, com a voz clonada do Enrique. Não há campo de texto: além da voz, o servidor só aceita as perguntas prontas dos balões. A OpenAI transcreve e escreve a resposta; a Cartesia faz a voz. As chaves ficam só no servidor (`app/api/clone/route.ts`).

- `lib/clone/limits.ts`: perguntas por visitante, letras por pergunta e segundos de gravação
- `lib/clone/server/quota.ts`: tetos por aparelho (rede e navegador, que continuam iguais ao limpar os cookies), por rede, por dia e por mês, e de tentativas, que contam também o silêncio
- `lib/clone/server/knowledge.ts`: o que o clone sabe e como ele fala. O repositório é público: só fatos que podem ser ditos a qualquer pessoa
- `scripts/clone-lines.mjs`: regrava as três falas fixas (saudação, silêncio e despedida) de cada idioma
- `scripts/recortar_clone.py`: recorta o boneco e faz o peito se dissolver no azul

Variáveis, em `.env.local` ou na Vercel: `OPENAI_API_KEY`, `CARTESIA_API_KEY`, `CARTESIA_VOICE_PT`, `CARTESIA_VOICE_EN` e `CLONE_SECRET`. `node scripts/clone-env.mjs import <outro .env>` monta o arquivo local e `npm run clone:publish` envia para a Vercel, sem mostrar valores.

Em produção a contagem precisa de um Redis da Upstash (`KV_REST_API_URL` e `KV_REST_API_TOKEN`). Sem ele, ou com `CLONE_PAUSED=1`, a seção mostra que o clone está descansando e nada é gasto.
