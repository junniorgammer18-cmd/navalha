// Configurações do app.
// O endereço e a chave pública do Supabase vêm das "variáveis de ambiente":
// no computador, do arquivo .env.local; na Vercel, das configurações do projeto.
// A chave pública pode ficar no app: ela só consegue chamar as funções liberadas no banco.

import { createClient } from "@supabase/supabase-js";

// Mesmo id fixo usado em supabase/schema.sql
export const BARBEARIA_ID = "00000000-0000-0000-0000-000000000001";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfigurado = Boolean(url && chave);

export const supabase = createClient(url ?? "http://localhost", chave ?? "sem-chave", {
  auth: { persistSession: false },
});
