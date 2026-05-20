import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize server-side Gemini client
function getAiClient(clientApiKey?: string) {
  const apiKey = clientApiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Chave Gemini API não encontrada. Por favor, adicione sua chave de API nos Segredos (Secrets) do painel lateral ou configure nas configurações (⚙️ API)."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// API Route for automatic review analysis (strenghths & focus points)
app.post("/api/analyze", async (req, res) => {
  try {
    const { reviewText, customApiKey } = req.body;
    if (!reviewText || !reviewText.trim()) {
      return res.status(400).json({ error: { message: "O texto da avaliação é obrigatório." } });
    }

    const ai = getAiClient(customApiKey);
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Analise de forma precisa a avaliação de um hóspede do Hotel Blumenau. Identifique e extraia pontos fortes ou elogios (strengths), e pontos de atenção ou reclamações (concerns). Resuma cada elemento em expressões curtíssimas de 1 a 3 palavras para virarem tags visuais e fáceis de bater o olho (ex: "Café da manhã", "Garagem", "Barulho", "Wi-Fi oscilando").

Também classifique:
1) Sentiment: declare 'positive' (quase tudo ótimo), 'negative' (reclamações severas) ou 'mixed' (elogios e críticas juntos).
2) RecommendedTone: recomende 'empathetic' se houver alguma crítica séria ou ponto desagradável; 'warm' ou 'friendly' se for elogio alegre; 'luxury' ou 'formal' se o feedback for muito requintado ou longo; 'professional' como padrão ideal neutro.
3) RecommendedStructure: defina blocos ideais sugeridos da resposta, sendo 'gratitude_first' (agradecer), 'address_point' (tratar os pontos citados se houver), 'invite_return' (convidar a voltar) e 'offer_contact' (se houver descontentamento ou temas problemáticos).
4) RecommendedLength: decida se a resposta deve ser curta ('short'), média ('medium') ou longa/detalhada ('long').

      Avaliação:
      ---
      ${reviewText}
      ---`,
      config: {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            strengths: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Lista de pontos positivos curtíssimos, ex: 'Café da manhã', 'Localização', 'Cama confortável'"
            },
            concerns: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Lista de pontos de atenção/reclamações curtíssimos, ex: 'Barulho externo', 'Chuveiro fraco', 'Ar condicionado'"
            },
            sentiment: {
              type: Type.STRING,
              description: "Sentimento predominante: 'positive', 'mixed' ou 'negative'"
            },
            recommendedTone: {
              type: Type.STRING,
              description: "Tom ideal recomendado: 'professional' (padrão neutro), 'warm' (elogios amigáveis), 'formal' (elogio polido), 'friendly' (elogio descontraído), 'empathetic' (reclamações sérias/descontentamento), ou 'luxury' (elogios refinados ou longos)"
            },
            recommendedStructure: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "A estrutura de blocos ideal para a resposta: escolha entre 'gratitude_first' (sempre desejável), 'address_point' (obrigatório se houver elogios ou preocupações específicos), 'invite_return' (desejável), 'offer_contact' (altamente recomendado se houver qualquer reclamação em concerns)"
            },
            recommendedLength: {
              type: Type.STRING,
              description: "Extensão recomendada para o parágrafo: 'short' (comentário muito breve), 'medium' (comum balanceado), ou 'long' (detalhado/crítica severa)"
            }
          },
          required: ["strengths", "concerns", "sentiment", "recommendedTone", "recommendedStructure", "recommendedLength"]
        }
      }
    });

    const resultText = response.text || "{\"strengths\":[],\"concerns\":[]}";
    res.json(JSON.parse(resultText));
  } catch (error: any) {
    console.error("Gemini Analyze Error:", error);
    res.status(500).json({
      error: {
        message: error.message || "Ocorreu um erro ao analisar a avaliação.",
      },
    });
  }
});

// API Route for content generation
app.post("/api/generate", async (req, res) => {
  try {
    const { prompt, customApiKey } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: { message: "O prompt é obrigatório." } });
    }

    const ai = getAiClient(customApiKey);
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        temperature: 0.75,
      },
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    res.status(500).json({
      error: {
        message: error.message || "Ocorreu um erro ao gerar a resposta.",
      },
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
