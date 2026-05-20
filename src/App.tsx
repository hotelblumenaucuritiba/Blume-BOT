/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import {
  Settings,
  Bot,
  Clipboard,
  Check,
  RotateCw,
  AlertTriangle,
  Lightbulb,
  X,
  Plus,
  Sparkles,
  Trash2,
  Key,
  Compass,
  CheckCircle2,
  Heart,
  FileText,
  User,
  Sliders,
  ChevronRight,
  Database
} from "lucide-react";

export default function App() {
  // Config state
  const [attendantName, setAttendantName] = useState(() => {
    return localStorage.getItem("blume_attendant_name") || "";
  });
  const [showConfig, setShowConfig] = useState(false);
  const [customKey, setCustomKey] = useState(() => {
    return localStorage.getItem("blume_gemini_key") || "";
  });

  // Editor states
  const [reviewText, setReviewText] = useState("");
  const [sentiment, setSentiment] = useState<"positive" | "mixed" | "negative">("positive");
  const [personality, setPersonality] = useState("professional");
  const [formats, setFormats] = useState<string[]>(["gratitude_first"]);
  const [length, setLength] = useState("medium");

  // Track if user explicitly selected/clicked the option manually
  const [userHasSelectedSentiment, setUserHasSelectedSentiment] = useState(false);
  const [userHasSelectedTone, setUserHasSelectedTone] = useState(false);
  const [userHasSelectedStructure, setUserHasSelectedStructure] = useState(false);
  const [userHasSelectedLength, setUserHasSelectedLength] = useState(false);

  // Store the actual detected values from the AI to allow instant "redefine" restore
  const [detectedSentiment, setDetectedSentiment] = useState<"positive" | "mixed" | "negative" | null>(null);
  const [detectedTone, setDetectedTone] = useState<string | null>(null);
  const [detectedStructure, setDetectedStructure] = useState<string[] | null>(null);
  const [detectedLength, setDetectedLength] = useState<string | null>(null);

  // Automated Analysis States
  const [extractedStrengths, setExtractedStrengths] = useState<string[]>([]);
  const [extractedConcerns, setExtractedConcerns] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Official Hotel Rules States
  const [hotelRules, setHotelRules] = useState<{ id: string; title: string; content: string }[]>(() => {
    const saved = localStorage.getItem("blume_hotel_rules");
    if (saved) return JSON.parse(saved);
    return [
      { id: "1", title: "Café da manhã", content: "Das 06:30h às 10:00h no restaurante, incluso nas diárias." },
      { id: "2", title: "Estacionamento", content: "Rotativo gratuito, mediante disponibilidade das vagas (sem vagas fixas)." },
      { id: "3", title: "Check-in / Check-out", content: "Check-in liberado às 14:00h, check-out máximo até 11:00h." },
      { id: "4", title: "Animais de estimação", content: "Não aceitamos pets de nenhum porte e nenhuma raça no hotel." },
      { id: "5", title: "Ar Condicionado", content: "Equipamentos quente e frio de uso individual inclusos nos quartos." }
    ];
  });

  // Add rule state helpers
  const [newRuleTitle, setNewRuleTitle] = useState("");
  const [newRuleContent, setNewRuleContent] = useState("");
  const [isAddingRule, setIsAddingRule] = useState(false);

  // Output states
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [generatedResponse, setGeneratedResponse] = useState("");
  const [lastAttendantUsed, setLastAttendantUsed] = useState("");
  const [isCopied, setIsCopied] = useState(false);

  // Toast notifications
  const [toast, setToast] = useState<{ message: string; show: boolean }>({
    message: "",
    show: false,
  });

  // Save attendant name on change
  useEffect(() => {
    localStorage.setItem("blume_attendant_name", attendantName);
  }, [attendantName]);

  // Persist official rules in localstorage
  useEffect(() => {
    localStorage.setItem("blume_hotel_rules", JSON.stringify(hotelRules));
  }, [hotelRules]);

  // Debounced automated review points analysis
  useEffect(() => {
    if (!reviewText.trim() || reviewText.trim().length < 15) {
      setExtractedStrengths([]);
      setExtractedConcerns([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsAnalyzing(true);
      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reviewText: reviewText.trim(),
            customApiKey: customKey.trim() || undefined,
          }),
        });
        if (response.ok) {
          const data = await response.json();
          setExtractedStrengths(data.strengths || []);
          setExtractedConcerns(data.concerns || []);

          // Cache detected values for instant restoration
          setDetectedSentiment(data.sentiment || null);
          setDetectedTone(data.recommendedTone || null);
          setDetectedStructure(data.recommendedStructure || null);
          setDetectedLength(data.recommendedLength || null);

          // Automatically select values if user hasn't override them manually
          if (!userHasSelectedSentiment && data.sentiment) {
            setSentiment(data.sentiment);
          }
          if (!userHasSelectedTone && data.recommendedTone) {
            setPersonality(data.recommendedTone);
          }
          if (!userHasSelectedStructure && data.recommendedStructure) {
            setFormats(data.recommendedStructure);
          }
          if (!userHasSelectedLength && data.recommendedLength) {
            setLength(data.recommendedLength);
          }
        }
      } catch (err) {
        console.error("Erro ao ler avaliações via API:", err);
      } finally {
        setIsAnalyzing(false);
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [reviewText, customKey]);

  const showToast = (message: string) => {
    setToast({ message, show: true });
    setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
    }, 3500);
  };

  const handleClearFields = () => {
    setReviewText("");
    setGeneratedResponse("");
    setExtractedStrengths([]);
    setExtractedConcerns([]);
    setErrorMsg("");
    
    // Reset manual overrides
    setUserHasSelectedSentiment(false);
    setUserHasSelectedTone(false);
    setUserHasSelectedStructure(false);
    setUserHasSelectedLength(false);

    // Reset settings to defaults
    setSentiment("positive");
    setPersonality("professional");
    setFormats(["gratitude_first"]);
    setLength("medium");

    showToast("🧹 Campos limpos com sucesso.");
  };

  const handleAddRule = () => {
    if (!newRuleTitle.trim() || !newRuleContent.trim()) {
      showToast("⚠️ Insira o título e a descrição da regra.");
      return;
    }
    const newRule = {
      id: Date.now().toString(),
      title: newRuleTitle.trim(),
      content: newRuleContent.trim()
    };
    setHotelRules((prev) => [...prev, newRule]);
    setNewRuleTitle("");
    setNewRuleContent("");
    setIsAddingRule(false);
    showToast("Regra adicionada com sucesso.");
  };

  const handleRemoveRule = (id: string) => {
    setHotelRules((prev) => prev.filter((r) => r.id !== id));
    showToast("🗑️ Regra removida.");
  };

  const handleSaveConfig = () => {
    localStorage.setItem("blume_gemini_key", customKey);
    showToast("⚡ Preferences de API atualizadas!");
    setShowConfig(false);
  };

  const toggleFormat = (val: string) => {
    setFormats((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
    setUserHasSelectedStructure(true);
  };

  const buildPromptText = () => {
    const sentimentMap = {
      positive: "positiva e elogiosa",
      negative: "negativa com reclamações",
      mixed: "mista, com pontos positivos e negativos",
    };
    const personalityMap: Record<string, string> = {
      professional: "profissional, cordial e acolhedor",
      warm: "acolhedor, caloroso e simpático",
      formal: "formal, polido e respeitoso",
      friendly: "descontraído, alegre, simples e dinâmico",
      empathetic: "empático, compreensivo e receptivo",
      luxury: "clássico, polido, refinado e muito atencioso",
    };
    const lengthMap: Record<string, string> = {
      short: "2 a 3 frases curtas e diretas ao ponto",
      medium: "3 a 5 frases bem elaboradas e equilibradas",
      long: "5 a 7 frases completas detalhando e agradecendo cada ponto",
    };

    const formatInstructions: string[] = [];
    if (formats.includes("gratitude_first")) {
      formatInstructions.push("comece agradecendo calorosamente ao hóspede pela avaliação");
    }
    if (formats.includes("address_point")) {
      formatInstructions.push("aborde pontualmente os tópicos comentados por ele de forma estratégica");
    }
    if (formats.includes("invite_return")) {
      formatInstructions.push("convide expressamente o hóspede a se hospedar com a gente novamente");
    }
    if (formats.includes("offer_contact")) {
      formatInstructions.push(
        "coloque a gerência geral do hotel à inteira disposição fornecendo canais de contato administrativo direto"
      );
    }

    const attendantLabel = attendantName.trim() || "Equipe Hotel Blumenau";

    const rulesText = hotelRules
      .map((r) => `- ${r.title}: ${r.content}`)
      .join("\n");

    return `Você é ${attendantLabel}, atendente do Hotel Blumenau, localizado em Curitiba, Paraná.
 
Utilize estritamente as regras oficiais do hotel descritas abaixo. Se o hóspede comentar ou perguntar sobre estes temas, você deve respondê-los conforme estas instruções reais:
${rulesText}
    
Você precisa redigir uma resposta impecável para a seguinte avaliação de hóspede, que é classificada como ${sentimentMap[sentiment]}:

---
${reviewText}
---

Restrições para a criação da réplica:
- Personalidade/Tom: ${personalityMap[personality] || "profissional"}
- Extensão: ${lengthMap[length] || "média"}
- Abordagem estrutural: ${
      formatInstructions.length
        ? formatInstructions.join(", ")
        : "resposta fluida e natural"
    }
- Não use caracteres especiais como asteriscos, negritos, aspas pesadas ou markdown - forneça texto puro e bem estruturado por parágrafos limpos
- Não assinale seu nome no final do texto (a assinatura dinâmica já é anexada separadamente)
- Pareça genuíno, altamente atencioso, caloroso e humano, distanciando-se de respostas artificiais genéricas
- Use o nome oficial "Hotel Blumenau" sempre que se referir à marca
- Escreva em português elegante do Brasil
- Para críticas ou desabafos, mostre empatia extrema, tome responsabilidade sem criar desculpas vagas, peça desculpas formais e reforce nosso foco de satisfação

Envie APENAS a resposta final polida:`;
  };

  const handleGenerate = async () => {
    if (!reviewText.trim()) {
      setErrorMsg("O campo de depoimento está vazio. Por favor, cole a avaliação de um hóspede.");
      showToast("⚠️ Digite ou cole um feedback primeiro!");
      return;
    }

    setErrorMsg("");
    setIsLoading(true);
    setGeneratedResponse("");
    setLastAttendantUsed(attendantName.trim() || "Equipe Hotel Blumenau");

    const promptText = buildPromptText();
    setLoadingMsg("O Blume Bot está gerando a resposta...");

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: promptText,
          customApiKey: customKey.trim() || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error?.message || `Erro HTTP ${response.status}`);
      }

      const text = data?.text;
      if (!text) {
        throw new Error("Não foi possível gerar um texto de resposta válido.");
      }

      setGeneratedResponse(text.trim());
      showToast("✨ Resposta gerada!");
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Oops! Ocorreu um problema de conexão. Certifique-se de que a chave API está correta.");
      showToast("❌ Oops, falha na geração!");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!generatedResponse) return;
    const attendant = lastAttendantUsed || "Equipe Hotel Blumenau";
    const textToCopy = `${generatedResponse}\n\n— ${attendant}`;

    try {
      await navigator.clipboard.writeText(textToCopy);
      setIsCopied(true);
      showToast("📋 Copiado para a área de transferência!");
      setTimeout(() => {
        setIsCopied(false);
      }, 2500);
    } catch (err) {
      showToast("⚠️ Copie selecionando o texto.");
    }
  };

  // Quick prep templates for demo
  const applyTemplate = (text: string, sent: "positive" | "mixed" | "negative") => {
    setReviewText(text);
    setSentiment(sent);
    setUserHasSelectedSentiment(false);
    setUserHasSelectedTone(false);
    setUserHasSelectedStructure(false);
    setUserHasSelectedLength(false);
    showToast("📝 Feedback de demonstração carregado!");
  };

  return (
    <div className="font-sans bg-[#0E1612] min-h-screen text-[#E4ECE8] relative pb-24 antialiased overflow-x-hidden selection:bg-[#E2C38C]/30 selection:text-[#FFFFFF]">
      
      {/* GLOWING LOBBY ORBS - Glassmorphism backgrounds */}
      <div className="absolute top-[-10%] left-[-10%] w-[550px] height-[550px] rounded-full bg-gradient-to-br from-[#1B4E3E] to-[#132A1F] filter blur-[150px] opacity-40 animate-[pulseGlow_14s_infinite] pointer-events-none z-0" />
      <div className="absolute top-[40%] right-[-15%] w-[600px] h-[600px] rounded-full bg-gradient-to-tr from-[#9B7D45] to-[#1B4E3E] filter blur-[180px] opacity-25 animate-[pulseGlowTwo_12s_infinite] pointer-events-none z-0" />
      <div className="absolute bottom-[-10%] left-[20%] w-[450px] h-[450px] rounded-full bg-[#1A382C] filter blur-[130px] opacity-45 pointer-events-none z-0" />

      {/* STICKY GLASS HEADER */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-[#090F0C]/80 border-b border-white/[0.06] px-4 md:px-10 py-4 flex items-center justify-between shadow-[0_10px_35px_rgba(3,5,4,0.4)]">
        <div className="flex items-center gap-4">
          <div className="relative">
            {/* Glowing avatar ring */}
            <div className="absolute -inset-0.5 bg-gradient-to-r from-[#E2C38C] to-[#1BC58C] rounded-full blur opacity-55 animate-pulse" />
            <div className="relative w-12 h-12 rounded-full bg-[#0E1612] flex items-center justify-center text-xl border border-white/15">
              👑
            </div>
            <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-[#1BC58C] border-2 border-[#090F0C] rounded-full" />
          </div>
          
          <div className="flex flex-col">
            <h1 className="font-serif text-white text-lg md:text-xl font-bold tracking-tight leading-none flex items-center gap-2">
              <span className="bg-gradient-to-r from-white via-[#F4E3C5] to-[#E2C38C] bg-clip-text text-transparent">Blume Bot</span>
            </h1>
            <span className="text-white/40 text-[10px] tracking-widest uppercase font-semibold mt-1">
              Painel de Respostas · Hotel Blumenau
            </span>
          </div>
        </div>

        {/* Header interactive controls */}
        <div className="flex items-center gap-3">
          <div className="hidden lg:flex items-center gap-2 bg-[#1A2520]/60 border border-white/[0.08] px-4.5 py-2 rounded-full backdrop-blur-sm">
            <User className="w-3.5 h-3.5 text-[#E2C38C]" />
            <span className="text-white/40 text-[10px] sm:text-[11px] uppercase tracking-wider font-bold">Atendente:</span>
            <input
              className="bg-transparent border-none text-xs font-serif font-bold text-[#E2C38C] placeholder-white/25 outline-none w-32 focus:ring-0 focus:outline-none"
              type="text"
              placeholder="Seu nome..."
              value={attendantName}
              onChange={(e) => setAttendantName(e.target.value)}
              maxLength={35}
            />
          </div>

          <button
            onClick={() => setShowConfig(!showConfig)}
            className={`px-4.5 py-2.5 text-xs rounded-full border flex items-center gap-2 font-bold duration-300 transform active:scale-95 cursor-pointer ${
              showConfig 
                ? "bg-gradient-to-r from-[#E2C38C] to-[#C8A462] text-[#0E1612] border-transparent shadow-[0_0_20px_rgba(226,195,140,0.3)]" 
                : "bg-white/[0.04] text-white/90 border-white/10 hover:bg-white/[0.08] hover:text-[#E2C38C] hover:border-[#E2C38C]/30"
            }`}
          >
            <Settings className="w-3.5 h-3.5 animate-spin-slow" />
            <span className="hidden sm:inline">Chave API</span>
          </button>
        </div>
      </header>

      {/* MOBILE ATTENDANT BAR */}
      <div className="lg:hidden bg-[#0A0F0C] border-b border-white/[0.06] px-6 py-2.5 flex items-center justify-between relative z-40">
        <span className="text-white/40 text-[10px] uppercase tracking-wider font-extrabold flex items-center gap-1.5">
          <User className="w-3 h-3 text-[#E2C38C]" /> Atendente Ativo
        </span>
        <input
          className="bg-transparent border-none text-xs font-serif font-bold text-[#E2C38C] text-right pointer focus:ring-0 outline-none w-[60%]"
          type="text"
          placeholder="Seu nome..."
          value={attendantName}
          onChange={(e) => setAttendantName(e.target.value)}
          maxLength={35}
        />
      </div>

      {/* API KEY SETTINGS BANNER */}
      {showConfig && (
        <div className="bg-gradient-to-b from-[#131E19]/95 to-[#0A0F0C]/95 border-b border-white/[0.08] px-4 md:px-10 py-5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 relative z-40 animate-[slideDown_0.22s_cubic-bezier(0.16,1,0.3,1)] shadow-[inset_0_-10px_25px_rgba(0,0,0,0.4)]">
          <div className="flex flex-col gap-1.5 flex-1">
            <div className="text-[#E2C38C] text-xs font-bold flex items-center gap-2">
              <Key className="w-3.5 h-3.5" />
              <span>Chave API Privada do Gemini</span>
            </div>
            <p className="text-white/50 text-[11px] leading-relaxed">
              Opcional. Se não preenchido, o sistema utilizará de forma oculta a chave oficial configurada pelo desenvolvedor direto no servidor.
            </p>
            <input
              type="password"
              className="mt-1 bg-black/40 border border-white/10 rounded-xl px-4 py-2 text-white/90 text-xs w-full max-w-xl outline-none focus:border-[#E2C38C] focus:bg-black/60 duration-200 font-mono tracking-widest"
              placeholder="Digite sua chave pessoal AIzaSy..."
              value={customKey}
              onChange={(e) => setCustomKey(e.target.value)}
              autoComplete="off"
              spellCheck="false"
            />
          </div>
          <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-3 self-end md:self-center">
            <button
              onClick={handleSaveConfig}
              className="bg-gradient-to-r from-[#E2C38C] to-[#C8A462] hover:brightness-110 active:scale-95 text-[#0E1612] font-extrabold rounded-full px-6 py-2.5 text-xs transition-all cursor-pointer whitespace-nowrap shadow-md shadow-amber-950/20"
            >
              Confirmar Chave
            </button>
            <span className="text-white/30 text-[9px] max-w-[170px] text-right md:text-left">
              Salva apenas em sua sessão local (LocalStorage).
            </span>
          </div>
        </div>
      )}

      {/* DASH BOARD CONTAINER */}
      <main className="max-w-7xl mx-auto px-4 md:px-10 pt-10 md:pt-16 relative z-10">
        
        {/* HERO TITLE BLOCK */}
        <div className="mb-12 text-center lg:text-left relative">
          <div className="inline-flex items-center gap-2 bg-[#E2C38C]/10 border border-[#E2C38C]/25 rounded-full py-1.5 px-4 mb-4.5 animate-fade-in shadow-[0_4px_15px_rgba(226,195,140,0.06)]">
            <Compass className="w-3.5 h-3.5 text-[#E2C38C] fill-[#E2C38C]/20" />
            <span className="text-[10px] font-bold text-[#E4ECE8]/90 tracking-widest font-mono uppercase">Atendimento ao Cliente</span>
          </div>
          <h2 className="font-serif text-4xl md:text-6xl text-white font-extrabold tracking-tight mb-4 leading-tight">
            Blume Bot <span className="bg-gradient-to-r from-[#E2C38C] via-[#FCEAD0] to-white bg-clip-text text-transparent">Respostas Rápidas</span>
          </h2>
          <p className="text-white/60 text-sm md:text-base font-light max-w-4xl leading-relaxed">
            Escreva respostas para as opiniões dos hóspedes de forma prática. O Blume Bot cruza as regras oficiais do hotel com IA para construir sugestões adequadas que auxiliam no atendimento do Hotel Blumenau.
          </p>
        </div>

        {/* GRID LAYOUT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT: INPUTS & SETTINGS PANELS (GLASS PANELS) */}
          <div className="lg:col-span-7 flex flex-col gap-8">
            
            {/* Input Card Container */}
            <div className="glass-card rounded-3xl p-6 md:p-8 relative overflow-hidden group">
              {/* Highlight glass line at the top */}
              <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-transparent via-[#E2C38C]/60 to-transparent" />
              
              <div className="font-serif text-xl text-white mb-6 font-bold flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl bg-white/[0.08] border border-white/10 flex items-center justify-center text-lg shadow-inner">
                    📋
                  </span>
                  <span>Opinião do Hóspede</span>
                </div>
                
                {(reviewText || generatedResponse) && (
                  <button
                    onClick={handleClearFields}
                    className="text-[10px] text-[#FF7070] hover:bg-[#FF7070]/10 hover:text-white border border-[#FF7070]/20 font-bold flex items-center gap-1 py-1.5 px-3 rounded-full bg-white/[0.02] transition-all duration-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Zerar Painel</span>
                  </button>
                )}
              </div>

              {/* DEMO PLAYGROUND BUTTONS */}
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="text-[10px] text-white/40 uppercase tracking-widest font-bold">Simular:</span>
                <button 
                  onClick={() => applyTemplate("Olá! Fiquei muito satisfeito com as dependências do hotel, principalmente o ar condicionado que funciona super bem. No entanto, gostaria de saber se o café da manhã está incluso?", "positive")}
                  className="bg-white/[0.04] border border-white/10 hover:border-[#E2C38C]/30 text-white/80 hover:text-[#EDBBAE] text-[11px] px-3 py-1 rounded-lg transition-all duration-150"
                >
                  Dúvida sobre Café
                </button>
                <button 
                  onClick={() => applyTemplate("Infelizmente o hotel não aceita pets, o que me forçou a mudar de hospedagem em Curitiba de última hora. Fora isso, a localização no centro é incrível.", "mixed")}
                  className="bg-white/[0.04] border border-white/10 hover:border-[#E2C38C]/30 text-white/80 hover:text-[#EDBBAE] text-[11px] px-3 py-1 rounded-lg transition-all duration-150"
                >
                  Tema Animais / Pets
                </button>
                <button 
                  onClick={() => applyTemplate("Achei um descaso a questão de estacionamento, estava cheio e não consegui vaga para meu SUV. Quero respostas e reparação.", "negative")}
                  className="bg-white/[0.04] border border-white/10 hover:border-[#C0392B]/40 text-white/80 hover:text-[#FF7070] text-[11px] px-3 py-1 rounded-lg transition-all duration-150"
                >
                  Crítica Garagem
                </button>
              </div>

              {/* Glass Input Text Area */}
              <div className="relative">
                <textarea
                  className="w-full bg-[#090F0C]/40 border border-white/10 rounded-2xl p-5 text-sm text-white/95 min-h-[160px] focus:bg-black/60 focus:border-[#E2C38C] focus:ring-4 focus:ring-[#E2C38C]/10 outline-none transition-all placeholder:text-white/20 leading-relaxed font-sans font-light"
                  placeholder="Cole aqui o feedback exatamente como copiado do TripAdvisor, booking.com ou e-mail de feedback..."
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                />
              </div>

              {/* Sentiment selection in Glassmorphism style */}
              <div className="flex items-center justify-between mt-5 mb-3.5">
                <div className="text-[10px] font-extrabold text-white/30 tracking-widest uppercase">
                  Sentimento Mapeado
                </div>
                {userHasSelectedSentiment ? (
                  <button
                    type="button"
                    onClick={() => {
                      setUserHasSelectedSentiment(false);
                      if (detectedSentiment) {
                        setSentiment(detectedSentiment);
                      }
                    }}
                    className="text-[9px] text-[#E2C38C] hover:text-white uppercase font-bold tracking-widest cursor-pointer hover:underline bg-transparent border-none p-0"
                  >
                    👤 Manual (redefinir para auto)
                  </button>
                ) : (
                  <span className="text-[9px] text-white/20 uppercase font-bold tracking-widest flex items-center gap-1 font-mono">
                    🤖 Automático
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSentiment("positive");
                    setUserHasSelectedSentiment(true);
                  }}
                  className={`py-3 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                    sentiment === "positive"
                      ? "bg-[#1BC58C]/15 border-[#1BC58C]/60 text-white shadow-[0_0_15px_rgba(27,197,140,0.15)] scale-[1.02]"
                      : "bg-white/[0.02] border-white/5 text-white/55 hover:bg-white/[0.05] hover:border-white/15"
                  }`}
                >
                  <span className="text-base">😊</span>
                  <span>Elogio</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSentiment("mixed");
                    setUserHasSelectedSentiment(true);
                  }}
                  className={`py-3 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                    sentiment === "mixed"
                      ? "bg-[#E2C38C]/15 border-[#E2C38C]/60 text-white shadow-[0_0_15px_rgba(226,195,140,0.15)] scale-[1.02]"
                      : "bg-white/[0.02] border-white/5 text-white/55 hover:bg-white/[0.05] hover:border-white/15"
                  }`}
                >
                  <span className="text-base">😐</span>
                  <span>Misto / Neutro</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSentiment("negative");
                    setUserHasSelectedSentiment(true);
                  }}
                  className={`py-3 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                    sentiment === "negative"
                      ? "bg-[#FF5C5C]/15 border-[#FF5C5C]/60 text-white shadow-[0_0_15px_rgba(255,92,92,0.15)] scale-[1.02]"
                      : "bg-white/[0.02] border-white/5 text-white/55 hover:bg-white/[0.05] hover:border-white/15"
                  }`}
                >
                  <span className="text-base">😞</span>
                  <span>Crítica</span>
                </button>
              </div>

              {/* Live Extraction tagger wrapper */}
              <div className="mt-6.5 border-t border-white/[0.06] pt-5">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold text-white/70 tracking-wider uppercase flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#E2C38C]" />
                    Destaques Detectados
                  </span>
                  {isAnalyzing && (
                    <span className="text-[10px] bg-white/[0.05] border border-[#1BC58C]/20 text-[#1BC58C] px-3 py-1 rounded-full font-bold flex items-center gap-1.5 animate-pulse">
                      <span className="w-1.5 h-1.5 bg-[#1BC58C] rounded-full animate-ping" />
                      Analisando...
                    </span>
                  )}
                </div>

                {extractedStrengths.length === 0 && extractedConcerns.length === 0 ? (
                  <p className="text-xs text-white/30 italic bg-black/25 border border-white/5 p-4 rounded-xl text-center">
                    {isAnalyzing ? "O Bot está varrendo os parágrafos para extrair tópicos chaves..." : "Digite o feedback acima para listar os prós e contras automaticamente."}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
                    
                    {/* Strengths Column with vivid neon emerald style */}
                    <div className="bg-[#1BC58C]/5 border border-[#1BC58C]/15 p-4 rounded-2xl flex flex-col gap-2.5">
                      <span className="text-[9px] font-extrabold text-[#1BC58C] uppercase tracking-widest font-mono flex items-center gap-1.5">
                         ✨ Elogios Mapeados
                      </span>
                      {extractedStrengths.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {extractedStrengths.map((item, idx) => (
                            <span 
                              key={`str-${idx}`} 
                              className="text-xs font-semibold bg-[#1BC58C]/10 text-[#dcf9f0] border border-[#1BC58C]/20 px-2.5 py-1 rounded-lg shadow-sm"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-white/20 italic pl-1">Menção neutra</span>
                      )}
                    </div>

                    {/* Concerns Column with vivid neon rose style */}
                    <div className="bg-[#FF5C5C]/5 border border-[#FF5C5C]/15 p-4 rounded-2xl flex flex-col gap-2.5">
                       <span className="text-[9px] font-extrabold text-[#FF5C5C] uppercase tracking-widest font-mono flex items-center gap-1.5">
                         🚨 Alertas / Críticas
                      </span>
                      {extractedConcerns.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {extractedConcerns.map((item, idx) => (
                            <span 
                              key={`con-${idx}`} 
                              className="text-xs font-semibold bg-[#FF5C5C]/10 text-rose-100 border border-[#FF5C5C]/20 px-2.5 py-1 rounded-lg shadow-sm"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-[#1BC58C] font-semibold flex items-center gap-1.5 pl-1.5 py-1">
                          <Check className="w-3.5 h-3.5 text-[#1BC58C]" /> Nada reclamado!
                        </span>
                      )}
                    </div>

                  </div>
                )}
              </div>
            </div>

            {/* TUNING PARAMETER PANEL */}
            <div className="glass-card rounded-3xl p-6 md:p-8 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-transparent via-[#1BC58C]/60 to-transparent" />

              <div className="font-serif text-xl text-white mb-6 font-bold flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-white/[0.08] border border-white/10 flex items-center justify-center text-lg text-[#E2C38C] shadow-inner">
                  🎨
                </span>
                <span>Configuração de Resposta</span>
              </div>

              {/* Ton Grid Selection */}
              <div className="flex items-center justify-between mb-3">
                <div className="text-[10px] font-extrabold text-white/30 tracking-widest uppercase">
                  Tom de Voz da Resposta
                </div>
                {userHasSelectedTone ? (
                  <button
                    type="button"
                    onClick={() => {
                      setUserHasSelectedTone(false);
                      if (detectedTone) {
                        setPersonality(detectedTone);
                      }
                    }}
                    className="text-[9px] text-[#E2C38C] hover:text-white uppercase font-bold tracking-widest cursor-pointer hover:underline bg-transparent border-none p-0"
                  >
                    👤 Manual (redefinir para auto)
                  </button>
                ) : (
                  <span className="text-[9px] text-white/20 uppercase font-bold tracking-widest flex items-center gap-1 font-mono">
                    🤖 Automático
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
                {[
                  { id: "professional", label: "Profissional", icon: "👔", desc: "Equilibrado & polido" },
                  { id: "warm", label: "Acolhedor", icon: "🤗", desc: "Sensível & aconchegante" },
                  { id: "formal", label: "Formal", icon: "🎩", desc: "Polido & elegante" },
                  { id: "friendly", label: "Amigável", icon: "😄", desc: "Próximo & simples" },
                  { id: "empathetic", label: "Empático", icon: "💙", desc: "Compreensivo & terno" },
                  { id: "luxury", label: "Sofisticado", icon: "✨", desc: "Polido & cortês" },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setPersonality(item.id);
                      setUserHasSelectedTone(true);
                    }}
                    className={`p-3.5 rounded-2xl border text-left transition-all duration-200 cursor-pointer flex flex-col items-start gap-1 group relative ${
                      personality === item.id
                        ? "bg-gradient-to-br from-[#1E3028] to-[#0A0F0C] border-[#1BC58C]/50 text-white shadow-lg scale-[1.02]"
                        : "bg-white/[0.02] border-white/5 text-white/70 hover:border-white/10 hover:bg-white/[0.04]"
                    }`}
                  >
                    {personality === item.id && (
                      <span className="absolute top-2.5 right-2.5 w-1.5 h-1.5 bg-[#1BC58C] rounded-full" />
                    )}
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-base select-none">{item.icon}</span>
                      <span className="font-bold text-xs">{item.label}</span>
                    </div>
                    <span className="text-[10px] leading-tight text-white/40">
                      {item.desc}
                    </span>
                  </button>
                ))}
              </div>

              {/* Structure components */}
              <div className="flex items-center justify-between mb-3">
                <div className="text-[10px] font-extrabold text-white/30 tracking-widest uppercase">
                  Estrutura da Resposta
                </div>
                {userHasSelectedStructure ? (
                  <button
                    type="button"
                    onClick={() => {
                      setUserHasSelectedStructure(false);
                      if (detectedStructure) {
                        setFormats(detectedStructure);
                      }
                    }}
                    className="text-[9px] text-[#E2C38C] hover:text-white uppercase font-bold tracking-widest cursor-pointer hover:underline bg-transparent border-none p-0"
                  >
                    👤 Manual (redefinir para auto)
                  </button>
                ) : (
                  <span className="text-[9px] text-white/20 uppercase font-bold tracking-widest flex items-center gap-1 font-mono">
                    🤖 Automático
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                {[
                  { id: "gratitude_first", label: "🙏 Iniciar Agradecendo" },
                  { id: "address_point", label: "🎯 Abordar Pontos de Avaliações" },
                  { id: "invite_return", label: "🔄 Convidar para Nova Visita" },
                  { id: "offer_contact", label: "📞 Contato Gerência Geral" },
                ].map((item) => {
                  const active = formats.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      onClick={() => toggleFormat(item.id)}
                      className={`py-3 px-4.5 rounded-2xl border text-xs text-left transition-all font-semibold flex items-center justify-between cursor-pointer ${
                        active
                          ? "bg-[#E2C38C]/15 border-[#E2C38C]/50 text-[#F4E3C5]"
                          : "bg-white/[0.02] border-white/5 text-white/60 hover:bg-white/[0.04] hover:border-white/10"
                      }`}
                    >
                      <span>{item.label}</span>
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center transition-all ${active ? "bg-[#E2C38C] text-[#0E1612]" : "bg-white/10 text-transparent"}`}>
                        <Check className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Text Length Slider Selection */}
              <div className="flex items-center justify-between mb-3">
                <div className="text-[10px] font-extrabold text-white/30 tracking-widest uppercase">
                  Extensão do Parágrafo
                </div>
                {userHasSelectedLength ? (
                  <button
                    type="button"
                    onClick={() => {
                      setUserHasSelectedLength(false);
                      if (detectedLength) {
                        setLength(detectedLength);
                      }
                    }}
                    className="text-[9px] text-[#E2C38C] hover:text-white uppercase font-bold tracking-widest cursor-pointer hover:underline bg-transparent border-none p-0"
                  >
                    👤 Manual (redefinir para auto)
                  </button>
                ) : (
                  <span className="text-[9px] text-white/20 uppercase font-bold tracking-widest flex items-center gap-1 font-mono">
                    🤖 Automático
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-3 mb-8">
                {[
                  { id: "short", label: "Direto/Curto", detail: "2-3 frases" },
                  { id: "medium", label: "Completo/Médio", detail: "3-5 frases" },
                  { id: "long", label: "Detalhado/Longo", detail: "5-7 frases" },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setLength(item.id);
                      setUserHasSelectedLength(true);
                    }}
                    className={`py-2 px-3 rounded-2xl text-xs border text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                      length === item.id
                        ? "bg-[#1A3025] border-[#1BC58C]/45 text-white shadow-inner font-extrabold"
                        : "bg-white/[0.02] border-white/5 text-white/60 hover:bg-white/[0.04] hover:border-white/10"
                    }`}
                  >
                    <span className="font-semibold text-xs text-[#FAF6F0]">{item.label}</span>
                    <span className="text-[9px] opacity-40 font-mono mt-0.5 tracking-wider">{item.detail}</span>
                  </button>
                ))}
              </div>

              {/* Master trigger generator */}
              <button
                disabled={isLoading}
                onClick={handleGenerate}
                style={{ contentVisibility: "auto" }}
                className="w-full py-4.5 bg-gradient-to-r from-[#C5A059] via-[#E2C38C] to-[#EADBBA] hover:brightness-110 active:scale-98 text-[#0a110e] rounded-2xl text-sm font-serif font-extrabold tracking-wide border-none flex items-center justify-center gap-3 transition-all duration-200 cursor-pointer shadow-[0_8px_30px_rgba(226,195,140,0.25)] select-none"
              >
                <Bot className="w-5 h-5 text-[#0a110e]" />
                <span>Gerar Resposta Sugerida</span>
              </button>

              {errorMsg && (
                <div className="mt-4 bg-[#FF5C5C]/5 border border-[#FF5C5C]/20 text-[#FF8585] text-xs p-4 rounded-xl flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[#FF5C5C] flex-shrink-0 mt-0.5" />
                  <span className="whitespace-pre-line leading-relaxed">{errorMsg}</span>
                </div>
              )}
            </div>

            {/* BASE DE FATOS REAIS DO HOTEL */}
            <div className="glass-card rounded-3xl p-6 md:p-8 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-transparent via-[#E2C38C]/40 to-transparent" />

              <div className="font-serif text-xl text-white mb-2.5 font-bold flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-xl bg-white/[0.08] border border-white/10 flex items-center justify-center text-lg text-[#E2C38C] shadow-inner">
                    🏨
                  </span>
                  <span>Regras Oficiais do Hotel</span>
                </div>
                <div className="text-[9px] bg-[#E2C38C]/10 border border-[#E2C38C]/30 text-[#E2C38C] px-3 py-1 rounded-full font-bold uppercase tracking-widest font-mono">
                  Horários e Políticas
                </div>
              </div>
              <p className="text-white/40 text-xs font-light mb-6 leading-relaxed">
                Adicione as regras oficiais do Hotel Blumenau (café da manhã, estacionamento, pet ou check-out). O Bot usará estes dados reais para compor as respostas sugeridas.
              </p>

              {/* Elegant expandable list */}
              <div className="space-y-3.5 max-h-[350px] overflow-y-auto pr-1">
                {hotelRules.map((rule) => (
                  <div key={rule.id} className="bg-black/25 rounded-2xl p-4.5 border border-white/5 hover:border-white/12 transition-all duration-200 relative group flex items-start gap-4">
                    <div className="w-7 h-7 rounded-lg bg-[#E2C38C]/10 border border-[#E2C38C]/20 flex items-center justify-center text-[#E2C38C] flex-shrink-0 text-xs font-bold mt-0.5">
                      <Database className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold text-white/90">{rule.title}</span>
                        <button
                          onClick={() => handleRemoveRule(rule.id)}
                          className="opacity-70 group-hover:opacity-100 text-[#FF5C5C] hover:text-white p-1 rounded-lg duration-150 cursor-pointer bg-[#FF5C5C]/5 border border-transparent hover:border-[#FF5C5C]/20"
                          title="Remover fato/regrade seu painel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-white/50 leading-relaxed font-light">{rule.content}</p>
                    </div>
                  </div>
                ))}

                {hotelRules.length === 0 && (
                  <div className="text-center py-8 text-xs text-white/20 italic">
                    Lista vazia. Sem fatos oficiais, o Bot tentará gerar a resposta deduzindo os dados do hotel.
                  </div>
                )}
              </div>

              {/* Add form built with exquisite glass feel */}
              <div className="mt-5.5 pt-4.5 border-t border-white/[0.06]">
                {!isAddingRule ? (
                  <button
                    onClick={() => setIsAddingRule(true)}
                    className="w-full py-3 bg-white/[0.03] hover:bg-white/[0.06] text-white/80 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer border border-white/10 hover:border-white/20"
                  >
                    <Plus className="w-4 h-4 text-[#E2C38C]" />
                    <span>Adicionar Nova Regra Oficial do Hotel</span>
                  </button>
                ) : (
                  <div className="bg-[#131E1A] rounded-2xl p-4.5 border border-[#E2C38C]/20 space-y-3.5 animate-[slideDown_0.18s_cubic-bezier(0.16,1,0.3,1)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#E4ECE8]">Inserir Nova Diretriz</span>
                      <button
                        onClick={() => {
                          setIsAddingRule(false);
                          setNewRuleTitle("");
                          setNewRuleContent("");
                        }}
                        className="text-white/40 hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="space-y-3">
                      <input
                        type="text"
                        className="w-full bg-[#0E1612] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white outline-none placeholder:text-white/20 focus:border-[#E2C38C] font-semibold"
                        placeholder="Nome do Fato (Ex: Horário de Check-out tardio)"
                        value={newRuleTitle}
                        onChange={(e) => setNewRuleTitle(e.target.value)}
                      />
                      <textarea
                        className="w-full bg-[#0E1612] border border-white/10 rounded-xl p-3.5 text-xs text-white outline-none placeholder:text-white/20 focus:border-[#E2C38C] min-h-[70px] leading-relaxed"
                        placeholder="Descreva a regra de forma clara (Ex: O check-out limite é 11:00h, saída tardia é cobrada taxa)"
                        value={newRuleContent}
                        onChange={(e) => setNewRuleContent(e.target.value)}
                      />
                    </div>
                    <button
                      onClick={handleAddRule}
                      className="w-full py-2.5 bg-gradient-to-r from-[#E2C38C] to-[#C8A462] hover:brightness-115 text-[#0E1612] font-semibold rounded-xl text-xs cursor-pointer transition-colors"
                    >
                      Salvar Nova Informação do Hotel
                    </button>
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* RIGHT: THE SUGGESTED OUTPUT CONTAINER */}
          <div className="lg:col-span-5 flex flex-col gap-8">
            
            <div className="glass-panel-gold rounded-3xl p-6 md:p-8 min-h-[380px] flex flex-col relative overflow-hidden group shadow-[0_20px_50px_rgba(226,195,140,0.04)]">
              {/* Glow spot inside card */}
              <div className="absolute top-0 right-0 w-28 h-28 bg-[#E2C38C]/5 rounded-bl-[100px] pointer-events-none" />
              
              <div className="font-serif text-xl text-white mb-6 font-bold flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#E2C38C]/10 border border-[#E2C38C]/20 flex items-center justify-center text-lg text-[#E2C38C] shadow-inner">
                  ✨
                </span>
                <span>Sugestão de Resposta</span>
              </div>

              {/* UNGENERATED EMPTY SCREEN */}
              {!isLoading && !generatedResponse && (
                <div className="flex-1 flex flex-col items-center justify-center py-12 gap-4 text-center">
                  <div className="text-5xl opacity-45 transform hover:scale-110 duration-300 cursor-default select-none">🤖</div>
                  <h3 className="font-serif text-sm font-semibold text-white/80">Sugestão de Resposta</h3>
                  <p className="text-xs text-white/40 font-light max-w-[210px] leading-relaxed">
                    Ajuste as opções de escrita e clique no botão para visualizar a resposta sugerida para o hóspede.
                  </p>
                </div>
              )}

              {/* LOADING PROCESS EMBELLISHED IN PLATINUM GLASS */}
              {isLoading && (
                <div className="flex-1 flex flex-col items-center justify-center py-16 gap-5.5">
                  <div className="relative">
                    <div className="absolute -inset-2 bg-gradient-to-r from-[#E2C38C] to-[#1BC58C] rounded-full blur opacity-30 animate-ping" />
                    <div className="w-16 h-16 rounded-full bg-black/40 border border-white/10 flex items-center justify-center text-3xl select-none animate-[float_3s_ease-in-out_infinite]">📖</div>
                  </div>
                  <div className="flex gap-2.5">
                    <div className="w-2.5 h-2.5 bg-[#E2C38C] rounded-full animate-[bounce_1s_infinite_0.1s]" />
                    <div className="w-2.5 h-2.5 bg-[#E2C38C] rounded-full animate-[bounce_1s_infinite_0.3s]" />
                    <div className="w-2.5 h-2.5 bg-[#E2C38C] rounded-full animate-[bounce_1s_infinite_0.5s]" />
                  </div>
                  <div className="text-center font-serif text-xs px-6 tracking-wide text-[#E2C38C] font-semibold animate-pulse leading-relaxed">
                    {loadingMsg}
                  </div>
                </div>
              )}

              {/* SUCCESS RESPONDENT WRAP */}
              {!isLoading && generatedResponse && (
                <div className="flex-1 flex flex-col transition-all duration-300 animate-fade-in justify-between">
                  <div>
                    {/* Header bar controls inside sheet */}
                    <div className="flex items-center justify-between mb-5 bg-black/35 p-3 rounded-2xl border border-white/5 shadow-inner">
                      <span
                        className={`text-[9px] font-sans font-extrabold tracking-widest uppercase px-3 py-1.5 rounded-full ${
                          sentiment === "positive"
                            ? "bg-[#1BC58C]/15 border border-[#1BC58C]/30 text-[#1BC58C]"
                            : sentiment === "mixed"
                            ? "bg-[#E2C38C]/15 border border-[#E2C38C]/30 text-[#F4E3C5]"
                            : "bg-[#FF5C5C]/15 border border-[#FF5C5C]/30 text-[#FF8585]"
                        }`}
                      >
                        {sentiment === "positive"
                          ? "😊 Feedback Positivo"
                          : sentiment === "mixed"
                          ? "😐 Feedback Misto"
                          : "😞 Feedback Crítico"}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={handleGenerate}
                          className="p-2 border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] rounded-xl text-[10px] font-bold text-white/70 duration-150 flex items-center gap-1.5 cursor-pointer"
                          title="Gerar uma nova redação alternativa de réplica"
                        >
                          <RotateCw className="w-3.5 h-3.5 text-[#E2C38C]" />
                          <span className="hidden xs:inline">Nova Versão</span>
                        </button>
                        <button
                          onClick={handleCopy}
                          className={`p-2 border rounded-xl text-[10px] font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                            isCopied
                              ? "bg-emerald-950/80 border-[#1BC58C] text-[#1BC58C]"
                              : "bg-gradient-to-r from-[#E2C38C] to-[#C8A462] border-transparent text-[#0E1612]"
                          }`}
                        >
                          {isCopied ? <Check className="w-3.5 h-3.5" /> : <Clipboard className="w-3.5 h-3.5" />}
                          <span>{isCopied ? "Copiado!" : "Copiar"}</span>
                        </button>
                      </div>
                    </div>

                    {/* Output final box in frosted gold */}
                    <div className="bg-[#0A0F0C]/40 border border-[#E2C38C]/15 rounded-2xl p-5 text-sm leading-relaxed text-white/90 min-h-[160px] whitespace-pre-wrap select-text selection:bg-[#E2C38C]/30 font-serif font-light shadow-inner">
                      {generatedResponse}
                    </div>
                  </div>

                  {/* Signatures on bottom */}
                  <div className="mt-5.5 flex items-center justify-between pt-5 border-t border-white/[0.06]">
                    <span className="text-[9px] text-[#E2C38C]/50 tracking-wider font-mono font-bold uppercase select-none flex items-center gap-1">
                      <FileText className="w-3 h-3" /> PRONTA PARA ENVIO
                    </span>
                    <span className="inline-block py-1.5 px-4 bg-gradient-to-r from-[#1E3028] to-[#0A0F0C] border border-[#E2C38C]/25 rounded-full text-[10px] font-extrabold text-[#E2C38C] tracking-wide select-none font-sans uppercase">
                      ✍️ {lastAttendantUsed || "Equipe Hotel Blumenau"}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Micro premium helpful rules */}
            <div className="glass-card rounded-3xl p-6.5 text-[#E4ECE8]/90 relative overflow-hidden shadow-[0_15px_35px_rgba(0,0,0,0.35)]">
              <div className="absolute top-[-30px] right-[-30px] w-24 h-24 bg-[#E2C38C]/10 rounded-full blur-xl" />
              
              <div className="text-[#E2C38C] font-extrabold text-[10px] tracking-widest uppercase mb-4 flex items-center gap-2 font-mono">
                <Lightbulb className="w-4 h-4" />
                Dicas de Atendimento
              </div>
              
              <ul className="text-xs text-white/60 space-y-3 leading-relaxed">
                <li className="flex gap-2.5 items-start">
                  <span className="text-[#E2C38C] font-bold mt-0.5">•</span>
                  <span><strong className="text-white/80">Cordialidade:</strong> Responder de forma individualizada com o nome do hóspede constrói uma relação favorável.</span>
                </li>
                <li className="flex gap-2.5 items-start">
                  <span className="text-[#E2C38C] font-bold mt-0.5">•</span>
                  <span><strong className="text-white/80">Evitar Desacordos:</strong> Ao consultar sempre os dados oficiais, a resposta se mantém precisa e sem informações conflitantes.</span>
                </li>
                <li className="flex gap-2.5 items-start">
                  <span className="text-[#E2C38C] font-bold mt-0.5">•</span>
                  <span><strong className="text-white/80">Fidelização:</strong> Encerrar com um convite para retorno deixa as portas abertas e demonstra simpatia.</span>
                </li>
              </ul>
            </div>

          </div>
        </div>
      </main>

      {/* LUXURY GLASS TOAST POPUP */}
      {toast.show && (
        <div className="fixed bottom-6 right-6 bg-[#0E1612]/95 text-white py-4 px-6 rounded-2xl text-xs font-bold shadow-2xl z-50 flex items-center gap-3 animate-[slideUp_0.22s_ease-out] border border-[#E2C38C]/40 backdrop-blur-md">
          <Heart className="w-4 h-4 text-[#E2C38C] fill-[#E2C38C] animate-pulse" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
