"use client";

import { useEffect, useState } from "react";
import { addDoc, collection, doc, onSnapshot, query, Timestamp, updateDoc, where } from "firebase/firestore";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import { AppUser } from "@/types";
import { db } from "@/lib/firebase";
import { criarNotificacao } from "@/lib/notificacoes";
import { isPolitico } from "@/lib/permissions";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Bloco } from "./pecas";

interface Pedido {
  id: string; assunto: string; descricao?: string; status: "pendente" | "em_andamento" | "concluida"; resultado?: string;
  criadoPorId: string; criadoPorNome?: string; destinatarioNome?: string; prazo?: Timestamp; criadoEm?: Timestamp;
}
const ESTADO = { pendente: ["Aguardando", "text-amber-300"], em_andamento: ["Em andamento", "text-sky-300"], concluida: ["Feito", "text-emerald-300"] } as const;

const PRONTOS = ["Reativar quem está parado", "Conquistar os indecisos", "Reforçar um bairro", "Trazer novos militantes", "Me mandar um resumo"];

/** O político pede; o assessor responde o que foi feito. */
export function Pedidos({ userData, equipe }: { userData: AppUser; equipe: AppUser[] }) {
  const cabeca = isPolitico(userData);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [novo, setNovo] = useState(false);
  const [concluir, setConcluir] = useState<Pedido | null>(null);
  const [resultado, setResultado] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [f, setF] = useState({ para: "", assunto: "", dias: "7" });
  const campanhaId = userData.campanhaId || "";
  const destinos = equipe.filter((u) => ["assessor_executivo", "assessor"].includes(u.role) && u.ativo !== false)
    .sort((a, b) => Number(b.role === "assessor_executivo") - Number(a.role === "assessor_executivo"));

  useEffect(() => {
    if (!campanhaId) return;
    return onSnapshot(
      query(collection(db, "determinacoes"), where("campanhaId", "==", campanhaId), where(cabeca ? "criadoPorId" : "destinatarioId", "==", userData.uid)),
      (s) => setPedidos(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Pedido).sort((a, b) =>
        Number(a.status === "concluida") - Number(b.status === "concluida") || (b.criadoEm?.toMillis() || 0) - (a.criadoEm?.toMillis() || 0))),
      () => {}
    );
  }, [campanhaId, cabeca, userData.uid]);

  async function enviar() {
    const para = destinos.find((d) => d.uid === (f.para || destinos[0]?.uid));
    if (!para || !f.assunto.trim()) { toast.error("Escreva o pedido"); return; }
    setEnviando(true);
    try {
      const agora = Timestamp.now();
      await addDoc(collection(db, "determinacoes"), {
        campanhaId, criadoPorId: userData.uid, criadoPorNome: userData.nome, destinatarioId: para.uid, destinatarioNome: para.nome, destinatarioRole: para.role,
        assunto: f.assunto.trim(), descricao: "", prioridade: "Media", municipios: [], status: "pendente",
        prazo: Timestamp.fromMillis(Date.now() + Number(f.dias) * 86400000), criadoEm: agora, atualizadoEm: agora,
      });
      criarNotificacao({ campanhaId, usuarioId: para.uid, tipo: "determinacao", titulo: `Pedido de ${userData.nome}`, descricao: f.assunto.trim(), link: "/dashboard", prioridade: "alta", remetenteNome: userData.nome, origemTipo: "determinacao" }).catch(() => {});
      toast.success(`Pedido enviado para ${para.nome}`);
      setNovo(false); setF({ para: "", assunto: "", dias: "7" });
    } catch { toast.error("Não foi possível enviar"); } finally { setEnviando(false); }
  }

  async function mudar(p: Pedido, dados: Record<string, unknown>) {
    setEnviando(true);
    try {
      await updateDoc(doc(db, "determinacoes", p.id), { ...dados, atualizadoEm: Timestamp.now() });
      if (dados.status === "concluida") {
        criarNotificacao({ campanhaId, usuarioId: p.criadoPorId, tipo: "prestacao", titulo: `${userData.nome} concluiu seu pedido`, descricao: `${p.assunto}: ${dados.resultado}`, link: "/dashboard", prioridade: "alta", remetenteNome: userData.nome, origem: p.id, origemTipo: "determinacao" }).catch(() => {});
        addDoc(collection(db, "memoriaMandato"), { campanhaId, tipo: "conquista", titulo: `Pedido concluído: ${p.assunto}`, descricao: dados.resultado, resultado: dados.resultado, status: "concluido", prioridade: "alta", origem: "auto", responsavelId: userData.uid, responsavelNome: userData.nome, criadoEm: Timestamp.now() }).catch(() => {});
        setConcluir(null); setResultado("");
      }
    } catch { toast.error("Não foi possível salvar"); } finally { setEnviando(false); }
  }

  if (!cabeca && !pedidos.length) return null;
  if (cabeca && !destinos.length) return null;

  return (
    <Bloco titulo={cabeca ? "Seus pedidos à equipe" : "Pedidos para você"}
      acao={cabeca && <button data-testid="btn-abrir-determinacao" onClick={() => setNovo(true)} className="flex items-center gap-1 text-sm font-medium text-emerald-300"><Plus size={16} /> Pedir</button>}>
      {!pedidos.length && <p className="text-sm text-white/55">Peça algo à sua equipe e acompanhe aqui até ficar pronto.</p>}
      <ul className="divide-y divide-white/8 -my-3">
        {pedidos.slice(0, 5).map((p) => {
          const atrasado = p.status !== "concluida" && p.prazo && p.prazo.toMillis() < Date.now();
          return (
            <li key={p.id} data-testid="card-determinacao" className="py-3">
              <p className="text-sm text-white">{p.assunto}</p>
              <p className="text-xs text-white/50 mt-1">
                <span className={ESTADO[p.status][1]}>{ESTADO[p.status][0]}</span> · {cabeca ? p.destinatarioNome : p.criadoPorNome}
                {p.status !== "concluida" && p.prazo && <> · <span className={atrasado ? "text-red-300" : ""}>{atrasado ? "atrasado desde" : "até"} {p.prazo.toDate().toLocaleDateString("pt-BR")}</span></>}
              </p>
              {p.resultado && <p className="text-sm text-white/70 mt-1.5">{p.resultado}</p>}
              {!cabeca && p.status !== "concluida" && (
                <div className="flex gap-2 mt-2">
                  {p.status === "pendente" && <Button size="sm" variant="secondary" disabled={enviando} onClick={() => mudar(p, { status: "em_andamento", aceitoPorId: userData.uid, aceitoPorNome: userData.nome, aceitoEm: Timestamp.now() })}>Comecei</Button>}
                  <Button size="sm" disabled={enviando} onClick={() => setConcluir(p)}>Está feito</Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <Modal open={novo} onClose={() => setNovo(false)} title="Pedir à equipe">
        <div className="space-y-4">
          <Input label="O que precisa ser feito?" value={f.assunto} onChange={(e) => setF({ ...f, assunto: e.target.value })} placeholder="Ex.: reforçar a equipe do Salgado" />
          <div className="flex flex-wrap gap-2">
            {PRONTOS.map((t) => <button key={t} type="button" aria-pressed={f.assunto === t} onClick={() => setF({ ...f, assunto: t })} className={`text-sm rounded-xl border px-3 py-2 ${f.assunto === t ? "bg-emerald-500/20 border-emerald-400" : "bg-white/5 border-white/10 text-white/80"}`}>{t}</button>)}
          </div>
          <Select label="Para quem" value={f.para || destinos[0]?.uid} onChange={(e) => setF({ ...f, para: e.target.value })} options={destinos.map((d) => ({ value: d.uid, label: d.nome }))} />
          <Select label="Prazo" value={f.dias} onChange={(e) => setF({ ...f, dias: e.target.value || "7" })} options={[["1", "Amanhã"], ["3", "3 dias"], ["7", "1 semana"], ["15", "15 dias"], ["30", "1 mês"]].map(([value, label]) => ({ value, label }))} />
          <Button data-testid="btn-enviar-determinacao" onClick={enviar} loading={enviando} className="w-full">Enviar pedido</Button>
        </div>
      </Modal>
      <Modal open={!!concluir} onClose={() => setConcluir(null)} title="O que foi feito?">
        <p className="text-sm text-white/60 mb-3">{concluir?.assunto}</p>
        <Input value={resultado} onChange={(e) => setResultado(e.target.value)} placeholder="Conte em uma frase" />
        <Button className="w-full mt-4" loading={enviando} disabled={!resultado.trim()} onClick={() => concluir && mudar(concluir, { status: "concluida", resultado: resultado.trim(), concluidoEm: Timestamp.now() })}>Concluir</Button>
      </Modal>
    </Bloco>
  );
}
