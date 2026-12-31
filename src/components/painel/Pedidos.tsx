"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { addDoc, collection, doc, onSnapshot, query, Timestamp, updateDoc, where } from "firebase/firestore";
import { ChevronRight, ClipboardList, Plus } from "lucide-react";
import toast from "react-hot-toast";
import { AppUser } from "@/types";
import { db } from "@/lib/firebase";
import { comFuncao, funcaoDe, logoAbaixo, nomeFuncao } from "@/lib/cargos";
import { nomesLugar } from "@/lib/lugares";
import { criarNotificacao } from "@/lib/notificacoes";
import { isColaborador, isPolitico } from "@/lib/permissions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Bloco, Nome, Vazio } from "./pecas";

interface Pedido {
  id: string; assunto: string; status: "pendente" | "em_andamento" | "concluida"; resultado?: string;
  criadoPorId: string; criadoPorNome?: string; criadoPorFuncao?: string; destinatarioId: string; destinatarioNome?: string; destinatarioRole?: string;
  prazo?: Timestamp; criadoEm?: Timestamp; concluidoEm?: Timestamp;
}
type Estado = "aguardando" | "andamento" | "atrasado" | "feito";
const ESTADO: Record<Estado, { nome: string; texto: string; fundo: string }> = {
  aguardando: { nome: "Aguardando",   texto: "text-amber-300",   fundo: "bg-amber-500/10 border-amber-500/25" },
  andamento:  { nome: "Em andamento", texto: "text-sky-300",     fundo: "bg-sky-500/10 border-sky-500/25" },
  atrasado:   { nome: "Atrasados",    texto: "text-red-300",     fundo: "bg-red-500/10 border-red-500/25" },
  feito:      { nome: "Feitos",       texto: "text-emerald-300", fundo: "bg-emerald-500/10 border-emerald-500/25" },
};
const UM: Record<Estado, string> = { aguardando: "Aguardando", andamento: "Em andamento", atrasado: "Atrasado", feito: "Feito" };
const estadoDe = (p: Pedido): Estado => p.status === "concluida" ? "feito" : p.prazo && p.prazo.toMillis() < Date.now() ? "atrasado" : p.status === "em_andamento" ? "andamento" : "aguardando";
const data = (t?: Timestamp) => t?.toDate().toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

function usePedidos(eu: AppUser) {
  const [enviados, setEnviados] = useState<Pedido[]>([]);
  const [recebidos, setRecebidos] = useState<Pedido[]>([]);
  const [pronto, setPronto] = useState(false);
  const campanhaId = eu.campanhaId || "";
  useEffect(() => {
    if (!campanhaId) return;
    const ouvir = (campo: string, guardar: (l: Pedido[]) => void) => onSnapshot(
      query(collection(db, "determinacoes"), where("campanhaId", "==", campanhaId), where(campo, "==", eu.uid)),
      (s) => { setPronto(true); guardar(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Pedido).sort((a, b) =>
        Number(a.status === "concluida") - Number(b.status === "concluida") || (b.criadoEm?.toMillis() || 0) - (a.criadoEm?.toMillis() || 0))); },
      () => setPronto(true));
    const parar = [ouvir("criadoPorId", setEnviados), ouvir("destinatarioId", setRecebidos)];
    return () => parar.forEach((f) => f());
  }, [campanhaId, eu.uid]);
  return { enviados, recebidos, pronto };
}

const prontos = (eu: AppUser) => {
  const l = nomesLugar(eu).um;
  if (eu.role === "coordenador") return ["Voltar a falar com os indecisos", "Cadastrar 5 pessoas esta semana", "Visitar uma rua nova", "Me ligar hoje"];
  return [`Ver por que o ${l} está fraco`.replace("o cidade", "a cidade"), "Reativar quem está parado", "Conquistar os indecisos", "Trazer novos militantes", "Me mandar um resumo"];
};

/** Fazer um pedido: escolher para quem (sempre o nível logo abaixo), o quê e até quando. */
export function NovoPedido({ eu, equipe, assunto = "", para = "", onClose }: { eu: AppUser; equipe: AppUser[]; assunto?: string; para?: string; onClose: () => void }) {
  const destinos = logoAbaixo(eu, equipe);
  const [f, setF] = useState({ para: destinos.some((d) => d.uid === para) ? para : destinos[0]?.uid || "", assunto, dias: "7" });
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    const alvo = destinos.find((d) => d.uid === f.para);
    if (!alvo || !f.assunto.trim()) { toast.error("Escreva o pedido"); return; }
    setEnviando(true);
    try {
      const agora = Timestamp.now(), campanhaId = eu.campanhaId || "";
      await addDoc(collection(db, "determinacoes"), {
        campanhaId, criadoPorId: eu.uid, criadoPorNome: eu.nome, criadoPorFuncao: funcaoDe(eu), destinatarioId: alvo.uid, destinatarioNome: alvo.nome, destinatarioRole: alvo.role,
        assunto: f.assunto.trim(), descricao: "", prioridade: "Media", municipios: [], status: "pendente",
        prazo: Timestamp.fromMillis(Date.now() + Number(f.dias) * 86400000), criadoEm: agora, atualizadoEm: agora,
      });
      criarNotificacao({ campanhaId, usuarioId: alvo.uid, tipo: "determinacao", titulo: `Pedido de ${comFuncao(eu)}`, descricao: f.assunto.trim(), link: "/pedidos", prioridade: "alta", remetenteNome: comFuncao(eu), origemTipo: "determinacao" }).catch(() => {});
      toast.success(`Pedido enviado para ${alvo.nome}`);
      onClose();
    } catch { toast.error("Não foi possível enviar"); } finally { setEnviando(false); }
  }

  return (
    <Modal open onClose={onClose} title="Novo pedido">
      {!destinos.length ? <p className="text-sm text-white/65">Ainda não há ninguém na sua equipe para receber pedidos.</p> : (
        <div className="space-y-4">
          <Select label="Para quem" value={f.para} onChange={(e) => setF({ ...f, para: e.target.value || destinos[0].uid })} options={destinos.map((d) => ({ value: d.uid, label: [comFuncao(d), d.role !== "assessor" && d.bairro].filter(Boolean).join(" · ") }))} />
          <Input label="O que você precisa?" value={f.assunto} maxLength={200} onChange={(e) => setF({ ...f, assunto: e.target.value })} placeholder="Ex.: o Centro está fraco, veja o que está acontecendo" />
          <div className="flex flex-wrap gap-2">
            {prontos(eu).map((t) => <button key={t} type="button" aria-pressed={f.assunto === t} onClick={() => setF({ ...f, assunto: t })} className={`text-sm rounded-xl border px-3 py-2 ${f.assunto === t ? "bg-emerald-500/20 border-emerald-400" : "bg-white/5 border-white/10 text-white/80"}`}>{t}</button>)}
          </div>
          <Select label="Até quando" value={f.dias} onChange={(e) => setF({ ...f, dias: e.target.value || "7" })} options={[["1", "Amanhã"], ["3", "3 dias"], ["7", "1 semana"], ["15", "15 dias"], ["30", "1 mês"]].map(([value, label]) => ({ value, label }))} />
          <Button data-testid="btn-enviar-determinacao" onClick={enviar} loading={enviando} className="w-full h-12">Enviar pedido</Button>
        </div>
      )}
    </Modal>
  );
}

function Lista({ eu, equipe, pedidos, recebidos }: { eu: AppUser; equipe: AppUser[]; pedidos: Pedido[]; recebidos: boolean }) {
  const [concluir, setConcluir] = useState<Pedido | null>(null);
  const [repassar, setRepassar] = useState<Pedido | null>(null);
  const [resultado, setResultado] = useState("");
  const [salvando, setSalvando] = useState(false);
  const podeRepassar = recebidos && logoAbaixo(eu, equipe).length > 0;

  async function mudar(p: Pedido, dados: Record<string, unknown>) {
    setSalvando(true);
    try {
      await updateDoc(doc(db, "determinacoes", p.id), { ...dados, atualizadoEm: Timestamp.now() });
      if (dados.status === "concluida") {
        criarNotificacao({ campanhaId: eu.campanhaId || "", usuarioId: p.criadoPorId, tipo: "prestacao", titulo: `${comFuncao(eu)} concluiu seu pedido`, descricao: `${p.assunto}: ${dados.resultado}`, link: "/pedidos", prioridade: "alta", remetenteNome: comFuncao(eu), origem: p.id, origemTipo: "determinacao" }).catch(() => {});
        setConcluir(null); setResultado("");
      }
    } catch { toast.error("Não foi possível salvar"); } finally { setSalvando(false); }
  }

  return (
    <>
      <ul className="divide-y divide-white/8 -my-3">
        {pedidos.map((p) => {
          const e = estadoDe(p);
          return (
            <li key={p.id} data-testid="card-determinacao" className="py-3.5">
              <div className="flex items-start justify-between gap-3"><p className="text-sm font-medium text-white">{p.assunto}</p><span className={`text-xs font-semibold whitespace-nowrap ${ESTADO[e].texto}`}>{UM[e]}</span></div>
              <p className="text-xs text-white/60 mt-1">
                {recebidos ? <>De <Nome nome={p.criadoPorNome} funcao={p.criadoPorFuncao || funcaoDe({ role: "politico", cargoCampanha: eu.cargoCampanha })} /></> : <>Para <Nome nome={p.destinatarioNome} funcao={nomeFuncao(p.destinatarioRole)} /></>}
                {e === "feito" ? p.concluidoEm && <> · feito em {data(p.concluidoEm)}</> : p.prazo && <> · {e === "atrasado" ? "era para" : "até"} {data(p.prazo)}</>}
              </p>
              {p.resultado && <p className="text-sm text-white/80 mt-2 rounded-xl bg-emerald-500/8 border border-emerald-500/15 px-3 py-2">{p.resultado}</p>}
              {recebidos && p.status !== "concluida" && (
                <div className="flex flex-wrap gap-2 mt-2.5">
                  {p.status === "pendente" && <Button size="sm" variant="secondary" disabled={salvando} onClick={() => mudar(p, { status: "em_andamento", aceitoPorId: eu.uid, aceitoPorNome: eu.nome, aceitoEm: Timestamp.now() })}>Comecei</Button>}
                  {podeRepassar && <Button size="sm" variant="secondary" disabled={salvando} onClick={() => setRepassar(p)}>Passar para a equipe</Button>}
                  <Button size="sm" disabled={salvando} onClick={() => setConcluir(p)}>Está feito</Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {repassar && <NovoPedido eu={eu} equipe={equipe} assunto={repassar.assunto} onClose={() => { if (repassar.status === "pendente") mudar(repassar, { status: "em_andamento", aceitoPorId: eu.uid, aceitoPorNome: eu.nome, aceitoEm: Timestamp.now() }); setRepassar(null); }} />}
      <Modal open={!!concluir} onClose={() => setConcluir(null)} title="O que foi feito?">
        <p className="text-sm text-white/60 mb-3">{concluir?.assunto}</p>
        <Input value={resultado} onChange={(e) => setResultado(e.target.value)} placeholder="Conte em uma frase" />
        <Button className="w-full mt-4" loading={salvando} disabled={!resultado.trim()} onClick={() => concluir && mudar(concluir, { status: "concluida", resultado: resultado.trim(), concluidoEm: Timestamp.now() })}>Concluir</Button>
      </Modal>
    </>
  );
}

/** No Painel: o que está em aberto, com atalho para a tela completa. */
export function Pedidos({ userData, equipe }: { userData: AppUser; equipe: AppUser[] }) {
  const { enviados, recebidos } = usePedidos(userData);
  const [novo, setNovo] = useState(false);
  const cabeca = isPolitico(userData);
  const lista = cabeca ? enviados : recebidos;
  if (cabeca ? !logoAbaixo(userData, equipe).length : !lista.length) return null;
  return (
    <Bloco guia="pedidos" titulo={cabeca ? "Seus pedidos à equipe" : "Pedidos para você"}
      acao={<span className="flex gap-4">
        {cabeca && <button data-testid="btn-abrir-determinacao" onClick={() => setNovo(true)} className="flex items-center gap-1 text-sm font-medium text-emerald-300"><Plus size={16} /> Pedir</button>}
        <Link href="/pedidos" className="flex items-center text-sm font-medium text-emerald-300 whitespace-nowrap">Todos<ChevronRight size={16} /></Link>
      </span>}>
      {lista.length ? <Lista eu={userData} equipe={equipe} pedidos={lista.slice(0, 4)} recebidos={!cabeca} /> : <p className="text-sm text-white/55">Peça algo à sua equipe e acompanhe aqui até ficar pronto.</p>}
      {novo && <NovoPedido eu={userData} equipe={equipe} onClose={() => setNovo(false)} />}
    </Bloco>
  );
}

/** A tela Pedidos: tudo o que foi pedido, a quem e no que deu. */
export function TelaPedidos({ eu, equipe }: { eu: AppUser; equipe: AppUser[] }) {
  const { enviados, recebidos, pronto } = usePedidos(eu);
  const [aba, setAba] = useState<"" | "enviados" | "recebidos">("");
  const [filtro, setFiltro] = useState<Estado | "">("");
  const [novo, setNovo] = useState(false);
  const cabeca = isPolitico(eu), militante = isColaborador(eu);
  const atual = cabeca ? "enviados" : militante ? "recebidos" : aba || (recebidos.some((p) => p.status !== "concluida") || !enviados.length ? "recebidos" : "enviados");
  const todos = atual === "enviados" ? enviados : recebidos;
  const lista = todos.filter((p) => !filtro || estadoDe(p) === filtro);

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-in" data-testid="pagina-pedidos">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold">Pedidos</h1><p className="text-sm text-white/55 mt-0.5">{militante ? "O que seu coordenador pediu a você" : cabeca ? "O que você pediu à equipe, e no que deu" : "O que pediram a você e o que você pediu"}</p></div>
        {!militante && <button data-testid="btn-abrir-determinacao" onClick={() => setNovo(true)} className="h-11 px-4 rounded-xl bg-emerald-600 text-sm font-semibold flex items-center gap-1.5"><Plus size={17} /> Novo pedido</button>}
      </header>
      {!cabeca && !militante && (
        <div role="tablist" className="grid grid-cols-2 gap-2">
          {([["recebidos", "Para você", recebidos], ["enviados", "Que você pediu", enviados]] as const).map(([id, nome, l]) => <button key={id} role="tab" aria-selected={atual === id} onClick={() => { setAba(id); setFiltro(""); }} className={`h-11 rounded-xl text-sm font-medium ${atual === id ? "bg-emerald-500 text-white" : "bg-white/6 text-white/70"}`}>{nome} ({l.length})</button>)}
        </div>
      )}
      <div className="grid grid-cols-4 gap-2">
        {(Object.keys(ESTADO) as Estado[]).map((s) => (
          <button key={s} aria-pressed={filtro === s} onClick={() => setFiltro(filtro === s ? "" : s)} className={`rounded-xl border py-2.5 px-1 text-center ${ESTADO[s].fundo} ${filtro === s ? "ring-2 ring-white/50" : ""}`}>
            <span className={`block text-xl font-bold tabular-nums ${ESTADO[s].texto}`}>{todos.filter((p) => estadoDe(p) === s).length}</span>
            <span className="block text-[11px] leading-tight text-white/65">{ESTADO[s].nome}</span>
          </button>
        ))}
      </div>
      {lista.length ? <Bloco><Lista eu={eu} equipe={equipe} pedidos={lista} recebidos={atual === "recebidos"} /></Bloco>
        : pronto && <Vazio icone={<ClipboardList size={26} />} titulo={filtro ? "Nenhum pedido aqui" : atual === "enviados" ? "Você ainda não pediu nada" : "Nenhum pedido para você"}>
            {!filtro && (atual === "enviados" ? "Viu um problema? Peça a quem está logo abaixo de você e acompanhe aqui até ficar pronto." : "Quando alguém pedir algo a você, aparece aqui.")}
          </Vazio>}
      {novo && <NovoPedido eu={eu} equipe={equipe} onClose={() => setNovo(false)} />}
    </div>
  );
}
