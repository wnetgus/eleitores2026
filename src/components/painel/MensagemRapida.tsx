"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import toast from "react-hot-toast";
import { criarNotificacao } from "@/lib/notificacoes";
import { Membro, montarEquipe } from "@/lib/painel";
import { comFuncao } from "@/lib/cargos";
import { isAssessor, isCoordenador, isPolitico } from "@/lib/permissions";
import { AppUser } from "@/types";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";

const RECONHECER = [
  "Parabéns, equipe! O trabalho de vocês está fazendo a diferença.",
  "Obrigado pela dedicação de cada um. Vamos juntos!",
  "Que semana! Tenho orgulho desta equipe.",
  "Me ligue quando puder.",
];
const FRASES = [
  "Parabéns pelo trabalho! Continue assim.",
  "Faz uns dias que você não cadastra. Precisa de ajuda?",
  "Vamos juntos: hoje a meta é 5 cadastros.",
  "Volte a falar com os indecisos do seu bairro.",
  "Reunião hoje. Confirme sua presença.",
  "Me ligue quando puder.",
];

/** Escolher para quem, tocar numa frase e enviar. Chega na hora em Avisos. */
export function MensagemRapida({ eu, time, equipe, para: escolhido, onClose }: { para?: string; eu: AppUser; time: ReturnType<typeof montarEquipe>; equipe: AppUser[]; onClose: () => void }) {
  const ids = (l: Membro[]) => l.map((m) => m.u.uid);
  const parados = time.militantes.filter((m) => m.situacao === "parado" || m.situacao === "nunca");
  const chefes = equipe.filter((u) => u.role === "assessor_executivo" && u.ativo !== false && u.uid !== eu.uid);
  const politico = isPolitico(eu);
  const pessoas = [...chefes, ...[...time.assessores, ...(politico ? [] : [...time.coordenadores, ...time.militantes])].map((m) => m.u)];
  const todos = [...chefes.map((u) => u.uid), ...ids(time.assessores), ...ids(time.coordenadores), ...ids(time.militantes)];
  const grupos = [
    { id: "g:assessores", nome: "Meus assessores", uids: isCoordenador(eu) || isAssessor(eu) ? [] : [...chefes.map((u) => u.uid), ...ids(time.assessores)] },
    { id: "g:coordenadores", nome: "Todos os coordenadores", uids: politico || isCoordenador(eu) ? [] : ids(time.coordenadores) },
    { id: "g:militantes", nome: isCoordenador(eu) ? "Meus militantes" : "Todos os militantes", uids: politico ? [] : ids(time.militantes) },
    { id: "g:parados", nome: "Militantes parados", uids: politico ? [] : ids(parados) },
    { id: "g:todos", nome: "Toda a equipe", uids: isCoordenador(eu) ? [] : todos },
  ].filter((g) => g.uids.length);
  const [para, setPara] = useState((escolhido && pessoas.some((u) => u.uid === escolhido) && escolhido) || grupos[0]?.id || pessoas[0]?.uid || "");
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const uids = grupos.find((g) => g.id === para)?.uids || (para ? [para] : []);

  async function enviar() {
    if (!texto.trim() || !uids.length) return;
    setEnviando(true);
    const r = await Promise.allSettled(uids.map((usuarioId) => criarNotificacao({
      campanhaId: eu.campanhaId || eu.gabineteId || "", usuarioId, tipo: "sistema", titulo: comFuncao(eu), descricao: texto.trim(),
      prioridade: "alta", origemTipo: para === "g:todos" ? "recado" : "mensagem", origem: eu.uid, remetenteNome: comFuncao(eu),
    })));
    setEnviando(false);
    const falhas = r.filter((x) => x.status === "rejected").length;
    if (falhas) { toast.error(`${falhas} de ${uids.length} não foram enviadas. Tente de novo.`); return; }
    toast.success(uids.length > 1 ? `Enviada para ${uids.length} pessoas` : "Mensagem enviada");
    onClose();
  }

  return (
    <Modal open onClose={onClose} title="Mensagem rápida" size="sm">
      {!pessoas.length ? <p className="text-sm text-white/65">Ainda não há ninguém na equipe.</p> : (
        <div className="space-y-4">
          <Select label="Para quem" value={para} onChange={(e) => setPara(e.target.value)}
            options={[...grupos.map((g) => ({ value: g.id, label: `${g.nome} (${g.uids.length})` })), ...pessoas.map((u) => ({ value: u.uid, label: [comFuncao(u), (u.role === "coordenador" || u.role === "colaborador") && u.bairro].filter(Boolean).join(" · ") }))]} />
          <div className="flex flex-col gap-2">
            {(politico ? RECONHECER : FRASES).map((f) => (
              <button key={f} type="button" aria-pressed={texto === f} onClick={() => setTexto(f)}
                className={`text-left text-sm rounded-xl border px-3.5 py-3 ${texto === f ? "bg-emerald-500/20 border-emerald-400 text-white" : "bg-white/5 border-white/10 text-white/80"}`}>{f}</button>
            ))}
          </div>
          <textarea aria-label="Mensagem" rows={2} maxLength={300} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ou escreva a sua"
            className="w-full rounded-xl bg-white/5 border border-white/10 px-3.5 py-3 text-white placeholder:text-white/40 resize-none focus:outline-none focus:border-emerald-400" />
          <Button onClick={enviar} loading={enviando} disabled={!texto.trim()} className="w-full h-12"><Send size={17} /> Enviar{uids.length > 1 ? ` para ${uids.length}` : ""}</Button>
        </div>
      )}
    </Modal>
  );
}
