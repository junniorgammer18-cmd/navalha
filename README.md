# Navalha

App de agendamento para barbearia. Funciona no navegador e pode ser instalado na tela inicial do celular.

## Situação

**Parte 1 (pronta):** agendamento em 4 passos, Meus horários (confirmar, remarcar, cancelar), visual preto, instalação no celular. Os dados ainda ficam só no aparelho.

**Parte 2 (próxima):** ligar no Supabase para os dados ficarem num servidor, e colocar no ar pela Vercel.

## Como o código está organizado

```
src/
  lib/
    tipos.ts      O formato de cada informação (serviço, barbeiro, agendamento)
    regras.ts     As regras do negócio: horário de funcionamento, almoço, conflito de horários
    dados.ts      Onde os dados ficam guardados. Na Parte 2, só este arquivo muda
  components/
    Menu.tsx      O menu fixo embaixo
  app/
    layout.tsx    A "moldura" de todas as telas
    globals.css   As cores e o visual
    page.tsx      Tela Início
    agendar/      Tela de agendamento em 4 passos
    meus-horarios/ Tela onde o cliente vê, confirma, remarca e cancela
    manifest.ts   O que faz o site virar app no celular
supabase/
  schema.sql      O banco de dados, pronto para colar no Supabase
```

## Para rodar no seu computador

Precisa do Node.js 20 ou mais novo (nodejs.org).

```
npm install
npm run dev
```

Depois abra http://localhost:3000 no navegador.

## Regras de agendamento

- Funcionamento das 9h às 19h, almoço das 12h às 13h, horários de 30 em 30 minutos.
- O serviço precisa caber inteiro antes do almoço ou do fechamento.
- O mesmo barbeiro nunca fica com dois atendimentos que se cruzam.
- "Qualquer um" escolhe o primeiro barbeiro livre.

Esses valores ficam no começo de `src/lib/regras.ts`.
