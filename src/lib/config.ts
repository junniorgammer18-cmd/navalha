// Configurações do app.
//
// O endereço e a chave PÚBLICA do Supabase podem ficar no código: elas vão para o celular
// de todo cliente de qualquer jeito, e só conseguem chamar as funções liberadas no banco.
// Nunca coloque aqui a chave secreta (service_role / sb_secret_...).
//
// Se existirem as variáveis de ambiente (arquivo .env.local ou configurações da Vercel),
// elas têm prioridade. Assim dá para apontar para outro projeto sem mudar o código.

import { createClient } from "@supabase/supabase-js";

// Mesmo id fixo usado em supabase/schema.sql
export const BARBEARIA_ID = "00000000-0000-0000-0000-000000000001";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://uqwqurcpaclstmblxtgh.supabase.co";
const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_SJESLdkJR8ZjZDk9bNlSYQ_AVbBgOro";

export const supabaseConfigurado = Boolean(url && chave);

// A sessão fica guardada para o dono não precisar entrar toda vez.
// Clientes não fazem login: usam a chave guardada no aparelho.
export const supabase = createClient(url, chave, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "navalha-sessao-dono" },
});
