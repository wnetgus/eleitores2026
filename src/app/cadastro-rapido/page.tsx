"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addDoc, collection, doc, serverTimestamp, Timestamp, updateDoc } from "firebase/firestore";
import { CheckCircle2, ChevronDown, ChevronLeft, CloudOff } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useCampanha } from "@/hooks/useCampanha";
import { auth, db } from "@/lib/firebase";
import { estados, getBairros, getCidades } from "@/lib/estados-cidades";
import { gravar } from "@/lib/offline";
import { montarDisputas } from "@/lib/pesquisa";
import { isAssessor, isAssessorExecutivo, isColaborador, isCoordenador } from "@/lib/permissions";
import { mascaraDocumento, mascaraTelefone, validarCPF } from "@/lib/utils";
import { Grau, PesquisaVotos } from "@/components/forms/PesquisaVotos";

const VAZIO = {
  nomeCompleto: "", telefone: "", votos: {} as Record<string, string>, grauApoio: "" as Grau | "",
  observacoes: "", tipoDocumento: "titulo", documento: "", logradouro: "", numero: "", autorizou: false,
};
const RASCUNHO = "rascunho_eleitor";
const campo = "w-full h-13 rounded-2xl bg-white/5 border border-white/10 text-white px-4 placeholder:text-white/30 focus:outline-none focus:border-emerald-400";
const rotulo = "block text-sm font-semibold text-white/80 mb-2";

/** Pergunta ao servidor se a pessoa já está na campanha. Sem resposta rápida, segue em frente. */
async function jaCadastrado(telefone: string, documento: string): Promise<boolean> {
  if (!navigator.onLine || (telefone.length < 10 && !documento)) return false;
  try {
    const token = await auth.currentUser?.getIdToken();
    const r = await fetch("/api/eleitores/duplicado", {
      method: "POST", signal: AbortSignal.timeout(2500),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ telefone, documento }),
    });
    return r.ok && (await r.json()).duplicado === true;
  } catch { return false; }
}

export default function CadastroRapidoPage() {
  const { userData } = useAuth();
  const { eleitores, candidatos, esperandoEnvio } = useCampanha();
  const router = useRouter();
  const nomeRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState(VAZIO);
  const [local, setLocal] = useState({ estado: "", cidade: "", bairro: "" });
  const [trocarCidade, setTrocarCidade] = useState(false);
  const [maisDados, setMaisDados] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState<"" | "enviado" | "no_aparelho">("");
  const [repetido, setRepetido] = useState(false);
  const [feitos, setFeitos] = useState(0);

  const podeCadastrar = isColaborador(userData) || isCoordenador(userData) || isAssessor(userData) || isAssessorExecutivo(userData);
  const disputas = useMemo(() => montarDisputas(userData, candidatos), [userData, candidatos]);

  useEffect(() => {
    if (!userData) return;
    if (!podeCadastrar) { router.replace("/dashboard"); return; }
    setLocal({
      estado: userData.estado || userData.campanhaEstado || "PE",
      cidade: userData.cidade || userData.cidadePrincipal || userData.campanhaCidade || "",
      bairro: userData.bairro || "",
    });
    try {
      const r = JSON.parse(localStorage.getItem(RASCUNHO) || "null");
      if (r?.dono === userData.uid) setForm({ ...VAZIO, ...r.form });
    } catch {}
  }, [userData, podeCadastrar, router]);

  function mudar(p: Partial<typeof VAZIO>) {
    const novo = { ...form, ...p };
    setForm(novo);
    setRepetido(false);
    try { localStorage.setItem(RASCUNHO, JSON.stringify({ dono: userData?.uid, form: novo })); } catch {}
  }

  const bairros = useMemo(() => {
    const usados = eleitores.filter((e) => e.cidade === local.cidade).map((e) => e.bairro).filter(Boolean);
    return [...new Set([...usados, ...getBairros(local.cidade)])].sort();
  }, [eleitores, local.cidade]);

  const falta = !form.nomeCompleto.trim() ? "Escreva o nome"
    : !local.cidade ? "Escolha a cidade"
    : !local.bairro.trim() ? "Escreva o bairro"
    : !form.grauApoio ? "Marque o apoio"
    : !form.autorizou ? "Confirme a autorização da pessoa" : "";

  async function salvar() {
    if (!userData || falta || salvando) return;
    if (form.tipoDocumento === "cpf" && form.documento && !validarCPF(form.documento)) { toast.error("CPF inválido. Confira os números."); return; }
    setSalvando(true);
    try {
      const digitos = form.telefone.replace(/\D/g, "");
      if (!repetido) {
        const aqui = digitos.length >= 10 && eleitores.some((e) => (e.telefoneDigitos || (e.telefone || "").replace(/\D/g, "")) === digitos);
        if (aqui || (await jaCadastrado(digitos, form.documento))) { setRepetido(true); return; }
      }
      const agora = Timestamp.now();
      const dados: Record<string, unknown> = {
        campanhaId: userData.campanhaId, nomeCompleto: form.nomeCompleto.trim(), telefone: form.telefone, telefoneDigitos: digitos,
        estado: local.estado, cidade: local.cidade, bairro: local.bairro.trim(),
        grauApoio: form.grauApoio, votos: form.votos,
        pesquisas: [{ em: agora, votos: form.votos, grauApoio: form.grauApoio, porNome: userData.nome }],
        observacoes: form.observacoes.trim(), tipoDocumento: form.tipoDocumento, documento: form.documento,
        colaboradorId: userData.uid, colaboradorNome: userData.nome,
        coordenadorId: isCoordenador(userData) ? userData.uid : isColaborador(userData) ? userData.coordenadorId || "" : "",
        assessorId: isAssessor(userData) ? userData.uid : isAssessorExecutivo(userData) ? "" : userData.assessorId || "",
        consentimentoLGPD: true, consentimentoRegistradoEm: agora, criadoEm: agora, atualizadoEm: agora, fonte: "cadastro_rapido",
      };
      if (isCoordenador(userData)) dados.coordenadorNome = userData.nome;
      if (form.logradouro) dados.logradouro = form.logradouro;
      if (form.numero) dados.numero = form.numero;
      const resultado = await gravar(addDoc(collection(db, "eleitores"), dados));
      updateDoc(doc(db, "usuarios", userData.uid), { ultimaAtividade: serverTimestamp() }).catch(() => {});
      setFeitos((n) => n + 1);
      setSalvo(resultado);
      setForm(VAZIO);
      setMaisDados(false);
      setRepetido(false);
      try { localStorage.removeItem(RASCUNHO); } catch {}
      window.scrollTo({ top: 0 });
      nomeRef.current?.focus({ preventScroll: true });
      setTimeout(() => setSalvo(""), 2500);
    } catch (e) {
      const code = (e as { code?: string })?.code;
      toast.error(code === "permission-denied" ? "Sua conta não tem permissão para cadastrar. Fale com seu coordenador." : "Não foi possível salvar. Tente de novo.", { duration: 6000 });
    } finally { setSalvando(false); }
  }

  if (!userData || !podeCadastrar) return null;

  return (
    <form data-testid="pagina-cadastro-rapido" onSubmit={(e) => { e.preventDefault(); salvar(); }} className="max-w-lg mx-auto space-y-6 pb-10">
      <header className="flex items-center gap-2">
        <button type="button" aria-label="Voltar" onClick={() => router.push("/dashboard")} className="w-11 -ml-3 flex items-center justify-center text-white/70"><ChevronLeft size={24} /></button>
        <h1 className="flex-1 text-xl font-bold">Cadastrar eleitor</h1>
        {feitos > 0 && <span className="text-sm font-semibold text-emerald-300">{feitos} agora</span>}
      </header>

      {esperandoEnvio.size > 0 && (
        <p className="flex items-center gap-2 text-sm text-amber-300"><CloudOff size={16} /> {esperandoEnvio.size} salvo{esperandoEnvio.size > 1 ? "s" : ""} no aparelho, esperando internet</p>
      )}

      <div>
        <label className={rotulo} htmlFor="nome">Nome completo *</label>
        <input id="nome" ref={nomeRef} data-testid="input-nome-eleitor" autoCapitalize="words" autoComplete="off" value={form.nomeCompleto}
          onChange={(e) => mudar({ nomeCompleto: e.target.value })} className={campo} />
      </div>
      <div>
        <label className={rotulo} htmlFor="fone">WhatsApp</label>
        <input id="fone" data-testid="input-telefone-eleitor" type="tel" inputMode="tel" autoComplete="off" value={form.telefone}
          onChange={(e) => mudar({ telefone: mascaraTelefone(e.target.value) })} placeholder="(81) 99999-9999" className={campo} />
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <label className={rotulo} htmlFor="bairro">Bairro *</label>
          <button type="button" onClick={() => setTrocarCidade(!trocarCidade)} className="text-sm text-emerald-300 min-h-0!">
            {local.cidade ? `${local.cidade}/${local.estado} · trocar` : "Escolher cidade"}
          </button>
        </div>
        {(trocarCidade || !local.cidade) && (
          <div className="grid grid-cols-[5.5rem_1fr] gap-2 mb-2">
            <select aria-label="Estado" value={local.estado} onChange={(e) => setLocal({ estado: e.target.value, cidade: "", bairro: "" })} style={{ colorScheme: "dark" }} className={campo.replace("bg-white/5", "bg-zinc-900")}>
              {estados.map((e) => <option key={e.sigla} value={e.sigla}>{e.sigla}</option>)}
            </select>
            <select aria-label="Cidade" data-testid="input-cidade-eleitor" value={local.cidade} onChange={(e) => { setLocal({ ...local, cidade: e.target.value, bairro: "" }); setTrocarCidade(false); }} style={{ colorScheme: "dark" }} className={campo.replace("bg-white/5", "bg-zinc-900")}>
              <option value="">Cidade...</option>
              {getCidades(local.estado).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        )}
        <input id="bairro" data-testid="input-bairro-eleitor" list="bairros" autoCapitalize="words" autoComplete="off" value={local.bairro}
          onChange={(e) => setLocal({ ...local, bairro: e.target.value })} className={campo} />
        <datalist id="bairros">{bairros.map((b) => <option key={b} value={b} />)}</datalist>
      </div>

      <PesquisaVotos disputas={disputas} votos={form.votos} grau={form.grauApoio} onChange={(votos, grauApoio) => mudar({ votos, grauApoio })} />

      <div>
        <label className={rotulo} htmlFor="obs">Observação</label>
        <textarea id="obs" rows={2} value={form.observacoes} onChange={(e) => mudar({ observacoes: e.target.value })} placeholder="Pedido, demanda, quem indicou..."
          className={`${campo} h-auto py-3 resize-none`} />
      </div>

      <div>
        <button type="button" aria-expanded={maisDados} onClick={() => setMaisDados(!maisDados)} className="flex items-center gap-1.5 text-sm text-white/60">
          <ChevronDown size={16} className={maisDados ? "rotate-180" : ""} /> Documento e endereço (opcional)
        </button>
        {maisDados && (
          <div className="grid grid-cols-3 gap-2 mt-2">
            <select aria-label="Tipo de documento" value={form.tipoDocumento} onChange={(e) => mudar({ tipoDocumento: e.target.value, documento: "" })} style={{ colorScheme: "dark" }} className={campo.replace("bg-white/5", "bg-zinc-900")}>
              <option value="titulo">Título</option><option value="cpf">CPF</option><option value="rg">RG</option>
            </select>
            <input aria-label="Número do documento" inputMode="numeric" value={form.documento} onChange={(e) => mudar({ documento: mascaraDocumento(form.tipoDocumento, e.target.value) })} placeholder="Número do documento" className={`${campo} col-span-2`} />
            <input aria-label="Rua" value={form.logradouro} onChange={(e) => mudar({ logradouro: e.target.value })} placeholder="Rua" className={`${campo} col-span-2`} />
            <input aria-label="Número da casa" value={form.numero} onChange={(e) => mudar({ numero: e.target.value })} placeholder="Nº" className={campo} />
          </div>
        )}
      </div>

      <label className="flex items-start gap-3 p-4 rounded-2xl bg-white/5 border border-white/10 cursor-pointer">
        <input type="checkbox" data-testid="check-lgpd" checked={form.autorizou} onChange={(e) => mudar({ autorizou: e.target.checked })} className="mt-0.5 w-6 h-6 shrink-0 accent-emerald-500" />
        <span className="text-sm text-white/80">A pessoa autorizou a campanha a guardar estes dados e entrar em contato. *</span>
      </label>

      <div className="fixed bottom-0 inset-x-0 lg:left-[260px] z-20 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] bg-[#0a0a0f] border-t border-white/10">
        <div className="max-w-lg mx-auto">
          {repetido && <p role="alert" className="text-sm text-amber-300 mb-2">Esta pessoa já está cadastrada na campanha. Toque de novo só se for outra pessoa com o mesmo número.</p>}
          <button data-testid="btn-salvar-eleitor" type="submit" disabled={salvando || (!!falta && !salvo)}
            className={`w-full h-14 rounded-2xl font-bold text-base transition-colors ${salvo ? "bg-emerald-500 text-white" : repetido ? "bg-amber-400 text-black" : falta ? "bg-white/8 text-white/55" : "bg-emerald-600 text-white active:bg-emerald-500"}`}>
            {salvo ? <span data-testid="feedback-salvo-eleitor" className="flex items-center justify-center gap-2"><CheckCircle2 size={20} /> {salvo === "enviado" ? "Salvo!" : "Salvo no aparelho"}</span>
              : salvando ? "Salvando..." : repetido ? "Cadastrar mesmo assim" : falta || "Salvar eleitor"}
          </button>
        </div>
      </div>
    </form>
  );
}
