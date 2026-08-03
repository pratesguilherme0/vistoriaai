import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

// Configuração para permitir que o seu site converse com essa função (CORS)
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// CORREÇÃO 1: Avisamos ao TypeScript que 'req' é do tipo 'Request'
serve(async (req: Request) => {
  // Responde rapidamente se for apenas uma checagem de segurança do navegador
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // 1. Recebe os documentos (em Base64) que o seu Front-end vai enviar
    const { inlineParts } = await req.json()

    // 2. Pega a chave secreta guardada a sete chaves no servidor do Supabase
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')

    if (!GEMINI_API_KEY) {
      throw new Error("Chave da IA não configurada no servidor.")
    }

    // 3. Monta o prompt
    const prompt = `Você é um Perito Avaliador Sênior. Foram anexados 3 documentos (Laudo de Entrada, Laudo de Saída e PDF de Divergências/Fotos).
    Sua missão é cruzar os dados, identificar o que mudou e classificar:
    1. RESUMO DAS DIVERGÊNCIAS
    2. Desgaste Natural (Ação do tempo)
    3. Mau Uso / Avaria (Repasse financeiro)
    Gere um Laudo Final detalhado.`;

    // 4. Faz a requisição segura para o Google
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${GEMINI_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, ...inlineParts] }] })
    });

    const data = await response.json();
    
    if (data.error) throw new Error(data.error.message);
    
    const laudoGerado = data.candidates[0].content.parts[0].text;

    // 5. Devolve o texto pronto para o seu site
    return new Response(
      JSON.stringify({ laudo: laudoGerado }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    // CORREÇÃO 2: Verificamos se o erro é uma instância de Error antes de pegar a message
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})