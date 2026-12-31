"use client";

import { useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import toast from "react-hot-toast";
import { createAuthUser, db } from "@/lib/firebase";
import { registrarAtividade } from "@/lib/firestore";
import { isAssessor, isAssessorExecutivo, isCoordenador } from "@/lib/permissions";
import { mascaraTelefone, senhaInicial, sugerirEmail } from "@/lib/utils";
import { AppUser, UserRole } from "@/types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { AcessoCriado } from "./AcessoCriado";

type Funcao = "assessor" | "coordenador" | "colaborador";
const NOMES: Record<Funcao, string> = { assessor: "Assessor", coordenador: "Coordenador de bairro", colaborador: "Militante" };

export const funcoesQueCria = (u: AppUser | null): Funcao[] =>
  isAssessorExecutivo(u) ? ["colaborador", "coordenador", "assessor"] : isAssessor(u) ? ["colaborador", "coordenador"] : isCoordenador(u) ? ["colaborador"] : [];

interface Props { eu: AppUser; equipe: AppUser[]; inicial?: string | null; onClose: () => void }

/** Um só formulário para trazer alguém: a senha sai pronta e vai pelo WhatsApp. */
export function AdicionarPessoa({ eu, equipe, inicial, onClose }: Props) {
  const funcoes = funcoesQueCria(eu);
  const coordenador = isCoordenador(eu);
  const ativos = equipe.filter((u) => u.ativo !== false);
  const coords = ativos.filter((u) => u.role === "coordenador");
  const assessores = ativos.filter((u) => u.role === "assessor");
  const [funcao, setFuncao] = useState<Funcao>(funcoes.includes(inicial as Funcao) ? (inicial as Funcao) : !coordenador && !coords.length ? "coordenador" : "colaborador");
  const [f, setF] = useState({ nome: "", telefone: "", email: "", bairro: "", superior: "" });
  const [emailProprio, setEmailProprio] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [acesso, setAcesso] = useState<{ nome: string; telefone?: string; email: string; senha: string } | null>(null);
  const email = (emailProprio ? f.email : sugerirEmail(f.nome)).trim().toLowerCase();
  const pedeCoord = funcao === "colaborador" && !coordenador;
  const superior = f.superior || (pedeCoord && coords.length === 1 ? coords[0].uid : "");

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!f.nome.trim() || !email) { toast.error("Escreva o nome"); return; }
    if (pedeCoord && !superior) { toast.error("Escolha o coordenador"); return; }
    setSalvando(true);
    const campanhaId = eu.campanhaId || eu.gabineteId || "";
    const coord = coords.find((c) => c.uid === superior);
    const cidade = coord?.cidadePrincipal || coord?.cidade || eu.cidadePrincipal || eu.cidade || eu.campanhaCidade || "";
    const bairro = f.bairro.trim() || (funcao === "colaborador" ? (coordenador ? eu.bairro : coord?.bairro) || "" : "");
    const dados: Record<string, unknown> = {
      nome: f.nome.trim(), telefone: f.telefone, email, role: funcao as UserRole, campanhaId, gabineteId: campanhaId,
      estado: eu.estado || eu.campanhaEstado || "", cidade, cidadePrincipal: cidade, bairro, criadoPor: eu.uid,
    };
    if (funcao === "assessor" && cidade) dados.cidades = [cidade];
    try {
      if (coordenador) {
        await addDoc(collection(db, "usuarios"), {
          ...dados, status: "pendente", ativo: false, coordenadorId: eu.uid, assessorId: eu.assessorId || "",
          solicitadoPor: eu.uid, solicitadoPorNome: eu.nome, criadoEm: serverTimestamp(),
        });
        toast.success("Pedido enviado. O assessor aprova e manda a senha.", { duration: 6000 });
        onClose();
      } else {
        if (pedeCoord) dados.coordenadorId = superior;
        if (funcao === "coordenador" && superior) dados.assessorId = superior;
        const senha = senhaInicial();
        await createAuthUser(email, senha, { ...dados, ativo: true });
        setAcesso({ nome: f.nome.trim(), telefone: f.telefone, email, senha });
      }
      registrarAtividade({ acao: coordenador ? "solicitou_colaborador" : `criar_${funcao}`, usuarioId: eu.uid, usuarioNome: eu.nome, usuarioRole: eu.role, detalhes: `${coordenador ? "Pediu" : "Adicionou"} ${NOMES[funcao].toLowerCase()} ${f.nome.trim()}` });
    } catch (err) {
      const { code, message } = err as { code?: string; message?: string };
      const repetido = code === "auth/email-already-in-use" || /já está em uso/i.test(message || "");
      if (repetido) { setEmailProprio(true); setF({ ...f, email }); }
      toast.error(repetido ? "Já existe alguém com esse e-mail de acesso. Mude o e-mail." : message || "Não foi possível adicionar", { duration: 6000 });
    } finally { setSalvando(false); }
  }

  if (acesso) return <AcessoCriado acesso={acesso} onClose={onClose} />;
  return (
    <Modal open onClose={onClose} title={coordenador ? "Novo militante" : "Adicionar pessoa"} size="sm">
      <form onSubmit={salvar} className="space-y-4">
        {funcoes.length > 1 && (
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${funcoes.length}, 1fr)` }}>
            {funcoes.map((x) => (
              <button key={x} type="button" aria-pressed={funcao === x} onClick={() => { setFuncao(x); setF({ ...f, superior: "" }); }}
                className={`h-12 rounded-xl border text-sm font-medium ${funcao === x ? "bg-emerald-500/20 border-emerald-400 text-white" : "bg-white/5 border-white/10 text-white/65"}`}>{NOMES[x].split(" ")[0]}</button>
            ))}
          </div>
        )}
        <Input label="Nome completo *" autoComplete="off" autoCapitalize="words" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
        <Input label="WhatsApp" type="tel" inputMode="tel" autoComplete="off" value={f.telefone} onChange={(e) => setF({ ...f, telefone: mascaraTelefone(e.target.value) })} placeholder="(81) 99999-9999" />
        {pedeCoord && (coords.length
          ? <Select label="Coordenador *" value={superior} onChange={(e) => setF({ ...f, superior: e.target.value })} options={[{ value: "", label: "Escolha..." }, ...coords.map((c) => ({ value: c.uid, label: c.bairro ? `${c.nome} · ${c.bairro}` : c.nome }))]} />
          : <p className="text-sm text-amber-300">Adicione primeiro um coordenador de bairro.</p>)}
        {funcao === "coordenador" && isAssessorExecutivo(eu) && assessores.length > 0 && (
          <Select label="Assessor responsável" value={superior} onChange={(e) => setF({ ...f, superior: e.target.value })} options={[{ value: "", label: "Direto comigo" }, ...assessores.map((a) => ({ value: a.uid, label: a.nome }))]} />
        )}
        {funcao !== "assessor" && <Input label="Bairro" autoCapitalize="words" value={f.bairro} onChange={(e) => setF({ ...f, bairro: e.target.value })} placeholder={funcao === "colaborador" ? "O mesmo do coordenador" : ""} />}
        <Input label="E-mail de acesso" type="email" autoComplete="off" value={email} onChange={(e) => { setEmailProprio(true); setF({ ...f, email: e.target.value }); }} />
        <p className="text-xs text-white/50 -mt-2">Serve só para entrar. Pode deixar o sugerido ou usar o e-mail da pessoa.</p>
        <Button type="submit" loading={salvando} disabled={pedeCoord && !coords.length} className="w-full h-12">{coordenador ? "Pedir aprovação" : "Adicionar"}</Button>
      </form>
    </Modal>
  );
}
