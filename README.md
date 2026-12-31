# Navalha

App de agendamento para barbearia. Funciona no navegador e pode ser instalado na tela inicial do celular.

## No ar

- App: https://navalha-jade.vercel.app
- Código: GitHub, repositório `navalha`
- Banco: Supabase, projeto `navalha` (região São Paulo)

Toda vez que um código novo chega ao GitHub na branch `main`, a Vercel monta e publica sozinha.

## O que o app faz

**Cliente (sem senha):** início com fotos, faixa de promoções e atalhos; agendamento em 4 passos com preço
de promoção; meus horários (confirmar, remarcar, cancelar); catálogo de serviços e fotos dos cortes de cada
barbeiro; produtos com reserva e chave Pix; promoções; clube de fidelidade (selos, níveis e prêmios);
chat com a barbearia; tema claro, escuro ou automático; apagar os próprios dados.

**Dono (com login):** painel do dia (a atender, concluir, faltou, lembrete pelo WhatsApp, faturamento,
atendimento sem agendamento e histórico); clientes (selos, prêmios, alerta de quem sumiu, excluir);
catálogo (serviços, barbeiros e fotos dos cortes); produtos e reservas; promoções; chat; WhatsApp e Pix
da barbearia; alerta com som de novo agendamento e de mensagem nova.

## Acesso do dono

Só o e-mail convidado no banco (tabela `donos_convites`) vira dono. No primeiro acesso, use
"Criar acesso de dono" em /dono, confirme pelo link que chega no e-mail e depois toque em Entrar.

## Como o cliente acessa os próprios horários, sem senha

Cada horário marcado tem uma "chave" secreta, que fica guardada só no celular de quem marcou.
Com ela, o cliente vê, confirma, remarca e cancela. Sem ela, ninguém mexe no horário de outra pessoa.

## Como o código está organizado

```
src/
  lib/
    tipos.ts      O formato de cada informação (serviço, barbeiro, agendamento)
    regras.ts     As regras do negócio: horário de funcionamento, almoço, conflito de horários
    config.ts     O endereço e a chave pública do Supabase
    dados.ts      Todas as conversas com o banco de dados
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
  schema.sql            O banco de dados, parte 1: agendamento
  02_app_completo.sql   Parte 3: produtos, promoções, fidelidade, chat, fotos e área do dono
testes/
  banco.test.mjs  Testa as regras do agendamento (npm run test:banco)
  app.test.mjs    Testa cliente, fidelidade, produtos, chat e área do dono (npm run test:app)
```

## Para rodar no seu computador

Precisa do Node.js 20 ou mais novo (nodejs.org).

```
npm install
```

Copie o arquivo `.env.example` para `.env.local` e preencha com o endereço (Project URL) e a chave pública
(publishable key, a que começa com `sb_publishable_`) do seu projeto no Supabase. Depois:

```
npm run dev
```

Depois abra http://localhost:3000 no navegador.

## Regras de agendamento

- Funcionamento das 9h às 19h, almoço das 12h às 13h, horários de 30 em 30 minutos.
- O serviço precisa caber inteiro antes do almoço ou do fechamento.
- O mesmo barbeiro nunca fica com dois atendimentos que se cruzam.
- "Qualquer um" escolhe o primeiro barbeiro livre.

Esses valores ficam no começo de `src/lib/regras.ts` (para a tela) e da função `agendar` em `supabase/schema.sql` (para o servidor). Se mudar um, mude o outro.
- No máximo 3 horários futuros por telefone, contra abuso.
