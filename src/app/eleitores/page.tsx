"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { deleteDoc, doc } from "firebase/firestore";
import { CloudOff, MessageCircle, Pencil, Printer, RotateCw, Trash2, UserPlus, X } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useCampanha } from "@/hooks/useCampanha";
import { db } from "@/lib/firebase";
import { registrarAtividade } from "@/lib/firestore";
import { gravar } from "@/lib/offline";
import { montarDisputas, nomeVoto, ultimaPesquisa } from "@/lib/pesquisa";
import { canDeleteRecords, isColaborador, isCoordenador, isPolitico, isSuperOrMaster } from "@/lib/permissions";
import { funcaoDe } from "@/lib/cargos";
import { montarEquipe } from "@/lib/painel";
import { formatDateShort } from "@/lib/utils";
import { MensagemRapida } from "@/components/painel/MensagemRapida";
import { Eleitor } from "@/types";
import { EditarEleitorModal } from "@/components/forms/EditarEleitorModal";
import { GRAUS } from "@/components/forms/PesquisaVotos";
import { BotaoWhats, Carregando, Falhou, n } from "@/components/painel/pecas";
import { DIAS_REVISITA } from "@/components/painel/PainelMilitante";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

const POR_VEZ = 40;
const COR: Record<string, string> = { forte: "bg-emerald-500/15 text-emerald-300", medio: "bg-blue-500/15 text-blue-300", indeciso: "bg-amber-500/15 text-amber-300", fraco: "bg-red-500/15 text-red-300" };
const simples = (t = "") => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const seletor = "h-11 min-w-0 rounded-xl bg-zinc-900 border border-white/10 px-3 text-white";

function Eleitores() {
  const { userData } = useAuth();
  const { eleitores, candidatos, equipe, carregando, erro, esperandoEnvio } = useCampanha();
  const params = useSearchParams();
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [grau, setGrau] = useState(params.get("grau") || "");
  const [bairro, setBairro] = useState(params.get("bairro") || "");
  const [falar, setFalar] = useState("");
  const [militante, setMilitante] = useState(params.get("militante") || "");
  const [revisitar, setRevisitar] = useState(params.get("revisitar") === "1");
  const [limite, setLimite] = useState(POR_VEZ);
  const [aberto, setAberto] = useState<{ e: Eleitor; modo: "visita" | "dados" } | null>(null);
  const [excluir, setExcluir] = useState<Eleitor | null>(null);

  const disputa = useMemo(() => montarDisputas(userData, candidatos).find((d) => d.nossa)!, [userData, candidatos]);
  const bairros = useMemo(() => [...new Set(eleitores.map((e) => e.bairro).filter(Boolean))].sort(), [eleitores]);
  const quemCadastrou = useMemo(() => [...new Map(eleitores.map((e) => [e.colaboradorId, equipe.find((u) => u.uid === e.colaboradorId)?.nome || e.colaboradorNome])).entries()]
    .filter(([id]) => id).sort((a, b) => (a[1] || "").localeCompare(b[1] || "")), [eleitores, equipe]);

  const lista = useMemo(() => {
    const q = simples(busca.trim()), digitos = busca.replace(/\D/g, "");
    return eleitores.filter((e) =>
      (!q || simples(`${e.nomeCompleto} ${e.bairro} ${e.cidade}`).includes(q) || (digitos.length >= 4 && (e.telefone || "").replace(/\D/g, "").includes(digitos))) &&
      (!grau || e.grauApoio === grau) && (!bairro || simples(e.bairro) === simples(bairro)) && (!militante || e.colaboradorId === militante) &&
      (!revisitar || ((e.grauApoio === "indeciso" || e.grauApoio === "medio") && Date.now() - ultimaPesquisa(e).getTime() > DIAS_REVISITA * 86400000)));
  }, [eleitores, busca, grau, bairro, militante, revisitar]);

  if (!userData) return null;
  if (carregando) return <Carregando />;
  if (erro) return <Falhou />;

  const soLeitura = isPolitico(userData);
  const quemE = (uid: string) => { const f = funcaoDe(equipe.find((u) => u.uid === uid)); return f && `, ${f.toLowerCase()}`; };
  const assessorDe = (e: Eleitor) => equipe.find((u) => u.uid === e.assessorId && u.ativo !== false) || equipe.find((u) => u.role === "assessor_executivo" && u.ativo !== false);
  const meu = isColaborador(userData);
  const filtrando = busca || grau || bairro || militante || revisitar;
  const limpar = () => { setBusca(""); setGrau(""); setBairro(""); setMilitante(""); setRevisitar(false); router.replace("/eleitores"); };

  async function confirmarExclusao() {
    if (!excluir?.id || !userData) return;
    try {
      await gravar(deleteDoc(doc(db, "eleitores", excluir.id)));
      registrarAtividade({ acao: "excluiu_eleitor", usuarioId: userData.uid, usuarioNome: userData.nome, usuarioRole: userData.role, campanhaId: excluir.campanhaId, detalhes: "Excluiu um eleitor" });
      toast.success("Eleitor excluído");
    } catch { toast.error("Não foi possível excluir"); } finally { setExcluir(null); }
  }

  const ficha = `/imprimir/ficha?${new URLSearchParams({ nome: userData.nome, cargo: userData.role, cidade: userData.cidade || userData.cidadePrincipal || "", bairro: userData.bairro || "", campanhaId: userData.campanhaId || "" })}`;

  return (
    <div className="max-w-4xl mx-auto space-y-4 animate-in">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{meu ? "Meus eleitores" : "Eleitores"}</h1>
          <p data-testid="contagem" className="text-sm text-white/55 mt-0.5">{filtrando ? `${n(lista.length)} de ${n(eleitores.length)}` : n(eleitores.length)} cadastrados</p>
        </div>
        {!soLeitura && !isSuperOrMaster(userData) && (
          <div className="flex gap-2">
            <Link href={ficha} target="_blank" aria-label="Imprimir ficha de papel" className="w-11 h-11 rounded-xl bg-white/6 flex items-center justify-center text-white/70"><Printer size={18} /></Link>
            <Link href="/cadastro-rapido" className="h-11 px-4 rounded-xl bg-emerald-600 flex items-center gap-2 text-sm font-semibold"><UserPlus size={17} /> Cadastrar</Link>
          </div>
        )}
      </header>

      <input type="search" aria-label="Buscar eleitor" value={busca} onChange={(e) => { setBusca(e.target.value); setLimite(POR_VEZ); }} placeholder="Buscar por nome, bairro ou telefone"
        className="w-full h-12 rounded-2xl bg-white/5 border border-white/10 px-4 placeholder:text-white/40 focus:outline-none focus:border-emerald-400" />
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
        <select aria-label="Apoio" value={grau} onChange={(e) => setGrau(e.target.value)} className={seletor} style={{ colorScheme: "dark" }}>
          <option value="">Todo apoio</option>{GRAUS.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}
        </select>
        <select aria-label="Bairro" value={bairro} onChange={(e) => setBairro(e.target.value)} className={seletor} style={{ colorScheme: "dark" }}>
          <option value="">Todo bairro</option>{bairro && !bairros.includes(bairro) && <option>{bairro}</option>}{bairros.map((b) => <option key={b}>{b}</option>)}
        </select>
        {!meu && (
          <select aria-label="Quem cadastrou" value={militante} onChange={(e) => setMilitante(e.target.value)} className={`${seletor} col-span-2`} style={{ colorScheme: "dark" }}>
            <option value="">Quem cadastrou: todos</option>{quemCadastrou.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
        )}
        <button aria-pressed={revisitar} onClick={() => setRevisitar(!revisitar)} className={`px-4 rounded-xl text-sm font-medium border ${revisitar ? "bg-amber-400 text-black border-amber-400" : "border-white/10 bg-white/5 text-white/75"}`}>Visitar de novo</button>
        {filtrando && <button onClick={limpar} className="flex items-center justify-center gap-1 px-3 text-sm text-white/60"><X size={15} /> Limpar</button>}
      </div>

      <ul className="space-y-2">
        {lista.slice(0, limite).map((e) => (
          <li key={e.id} data-testid="cartao-eleitor" className="rounded-2xl bg-white/[0.04] border border-white/8 p-4">
            <div className="flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-medium text-white break-words">{e.nomeCompleto}</p>
                <p className="text-sm text-white/55 mt-0.5">{[e.bairro, e.cidade].filter(Boolean).join(", ")}</p>
                <p className="text-sm mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className={`px-2 py-0.5 rounded-lg text-xs font-semibold ${COR[e.grauApoio] || "bg-white/8 text-white/60"}`}>{GRAUS.find((g) => g.id === e.grauApoio)?.nome || "Sem apoio"}</span>
                  {!isSuperOrMaster(userData) && <span className="text-white/75">{nomeVoto(disputa, e.votos?.[disputa.cargo])}</span>}
                </p>
                <p className="text-xs text-white/45 mt-2">
                  {esperandoEnvio.has(e.id!) ? <span className="text-amber-300 inline-flex items-center gap-1"><CloudOff size={13} /> No aparelho, esperando internet</span>
                    : <>{!meu && `Cadastrado por ${e.colaboradorNome || "alguém da equipe"}${quemE(e.colaboradorId)} · `}Última conversa em {formatDateShort(ultimaPesquisa(e))}</>}
                </p>
              </div>
              {(meu || isCoordenador(userData)) && <BotaoWhats telefone={e.telefone} nome={e.nomeCompleto} />}
            </div>
            {soLeitura && assessorDe(e) && <button data-testid="btn-falar-assessor" onClick={() => setFalar(assessorDe(e)!.uid)} className="flex items-center gap-1.5 mt-2 text-sm font-medium text-emerald-300 text-left"><MessageCircle size={15} className="shrink-0" /> Falar com {assessorDe(e)!.nome}, {funcaoDe(assessorDe(e)).toLowerCase()}</button>}
            {!soLeitura && (
              <div className="flex gap-1 mt-2 -mx-2 -mb-2">
                <button data-testid="btn-visita" onClick={() => setAberto({ e, modo: "visita" })} className="flex items-center gap-1.5 px-2 text-sm font-medium text-emerald-300"><RotateCw size={15} /> Nova visita</button>
                <button data-testid="btn-editar" onClick={() => setAberto({ e, modo: "dados" })} className="flex items-center gap-1.5 px-2 text-sm text-white/60"><Pencil size={15} /> Editar</button>
                {canDeleteRecords(userData) && <button onClick={() => setExcluir(e)} className="flex items-center gap-1.5 px-2 text-sm text-white/45 ml-auto"><Trash2 size={15} /> Excluir</button>}
              </div>
            )}
          </li>
        ))}
      </ul>
      {!lista.length && <p className="text-center text-white/55 py-10">{filtrando ? "Ninguém encontrado com esses filtros." : meu ? "Você ainda não cadastrou ninguém." : "Ainda não há cadastros."}</p>}
      {lista.length > limite && <Button variant="secondary" className="w-full" onClick={() => setLimite(limite + POR_VEZ)}>Mostrar mais ({n(lista.length - limite)})</Button>}

      {falar && <MensagemRapida eu={userData} time={montarEquipe(eleitores, equipe)} equipe={equipe} para={falar} onClose={() => setFalar("")} />}
      {aberto && <EditarEleitorModal key={aberto.e.id + aberto.modo} eleitor={aberto.e} modo={aberto.modo} candidatos={candidatos} onClose={() => setAberto(null)} />}
      <Modal open={!!excluir} onClose={() => setExcluir(null)} title="Excluir eleitor?" size="sm">
        <p className="text-sm text-white/70">Os dados de <b className="text-white">{excluir?.nomeCompleto}</b> serão apagados e não poderão ser recuperados.</p>
        <div className="flex gap-3 mt-5"><Button variant="secondary" className="flex-1" onClick={() => setExcluir(null)}>Cancelar</Button><Button variant="danger" className="flex-1" onClick={confirmarExclusao}>Excluir</Button></div>
      </Modal>
    </div>
  );
}

export default function EleitoresPage() { return <Suspense><Eleitores /></Suspense>; }
