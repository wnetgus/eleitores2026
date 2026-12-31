"use client";

import { useMemo, useState } from "react";
import { addDoc, arrayUnion, collection, doc, serverTimestamp, Timestamp, updateDoc } from "firebase/firestore";
import toast from "react-hot-toast";
import { Candidato, Eleitor } from "@/types";
import { db } from "@/lib/firebase";
import { registrarAtividade } from "@/lib/firestore";
import { gravar } from "@/lib/offline";
import { montarDisputas, nomeVoto } from "@/lib/pesquisa";
import { estados, getBairros, getCidades } from "@/lib/estados-cidades";
import { formatDateShort, mascaraCEP, mascaraDocumento, mascaraTelefone, validarCPF } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Grau, GRAUS, PesquisaVotos } from "./PesquisaVotos";

const MOTIVOS = [
  ["nao_conhece", "Não conhece o candidato"], ["apoia_outro", "Já apoia outro candidato"], ["nao_gosta", "Não gosta do político"],
  ["partido", "Insatisfação com o partido"], ["reeleicao", "Não vota em reeleição"], ["presenca", "Falta presença no bairro"],
  ["promessa", "Promessa não cumprida"], ["sem_interesse", "Sem interesse político"], ["outro", "Outro"],
].map(([value, label]) => ({ value, label }));

interface Props { eleitor: Eleitor; candidatos: Candidato[]; modo: "visita" | "dados"; onClose: () => void }

export function EditarEleitorModal({ eleitor, candidatos, modo, onClose }: Props) {
  const { userData } = useAuth();
  const [salvando, setSalvando] = useState(false);
  const [votos, setVotos] = useState<Record<string, string>>(eleitor.votos || {});
  const [grau, setGrau] = useState<Grau | "">(eleitor.grauApoio);
  const [f, setF] = useState({
    nomeCompleto: eleitor.nomeCompleto, telefone: eleitor.telefone || "", tipoDocumento: eleitor.tipoDocumento || "titulo", documento: eleitor.documento || "",
    cep: eleitor.cep || "", logradouro: eleitor.logradouro || "", numero: eleitor.numero || "", complemento: eleitor.complemento || "",
    estado: eleitor.estado, cidade: eleitor.cidade, bairro: eleitor.bairro || "", observacoes: eleitor.observacoes || "", motivoPrincipal: eleitor.motivoPrincipal || "",
  });
  const disputas = useMemo(() => montarDisputas(userData, candidatos), [userData, candidatos]);
  const muda = (p: Partial<typeof f>) => setF({ ...f, ...p });

  async function salvar() {
    if (!userData || !eleitor.id) return;
    if (modo === "visita" && !grau) { toast.error("Marque o apoio"); return; }
    if (modo === "dados") {
      if (!f.nomeCompleto.trim() || !f.cidade || !f.bairro.trim()) { toast.error("Nome, cidade e bairro são obrigatórios"); return; }
      if (f.tipoDocumento === "cpf" && f.documento && !validarCPF(f.documento)) { toast.error("CPF inválido"); return; }
    }
    setSalvando(true);
    try {
      const autor = { editadoPor: userData.uid, editadoPorNome: userData.nome, atualizadoEm: serverTimestamp() };
      const dados = modo === "visita"
        ? { ...autor, votos, grauApoio: grau, observacoes: f.observacoes, motivoPrincipal: f.motivoPrincipal,
            pesquisas: arrayUnion({ em: Timestamp.now(), votos, grauApoio: grau, porNome: userData.nome }) }
        : { ...autor, ...f, nomeCompleto: f.nomeCompleto.trim(), bairro: f.bairro.trim(), telefoneDigitos: f.telefone.replace(/\D/g, "") };
      const r = await gravar(updateDoc(doc(db, "eleitores", eleitor.id), dados));
      registrarAtividade({
        acao: modo === "visita" ? "nova_pesquisa" : "editou_eleitor", usuarioId: userData.uid, usuarioNome: userData.nome, usuarioRole: userData.role,
        campanhaId: eleitor.campanhaId, detalhes: modo === "visita" ? "Refez a pesquisa de um eleitor" : "Editou dados de um eleitor",
      });
      toast.success(r === "enviado" ? "Salvo" : "Salvo no aparelho. Será enviado quando houver internet.");
      onClose();
    } catch { toast.error("Não foi possível salvar"); } finally { setSalvando(false); }
  }

  async function pedirExclusao() {
    if (!userData || !eleitor.id) return;
    try {
      await gravar(addDoc(collection(db, "_solicitacoes_lgpd"), {
        eleitorId: eleitor.id, eleitorNome: eleitor.nomeCompleto, documento: eleitor.documento || "", tipo: "exclusao", status: "pendente",
        solicitadoPorId: userData.uid, solicitadoPorNome: userData.nome, campanhaId: eleitor.campanhaId, criadoEm: serverTimestamp(),
      }));
      toast.success("Pedido de exclusão enviado ao responsável da campanha.");
      onClose();
    } catch { toast.error("Não foi possível enviar o pedido"); }
  }

  const historico = [...(eleitor.pesquisas || [])].reverse();

  return (
    <Modal open onClose={onClose} title={eleitor.nomeCompleto}>
      <div className="space-y-5 max-h-[68vh] overflow-y-auto pr-1">
        {modo === "visita" ? (
          <>
            <PesquisaVotos disputas={disputas} votos={votos} grau={grau} onChange={(v, g) => { setVotos(v); setGrau(g); }} />
            {(grau === "fraco" || grau === "indeciso") && (
              <Select label="Por que ainda não apoia?" value={f.motivoPrincipal} onChange={(e) => muda({ motivoPrincipal: e.target.value })} options={MOTIVOS} />
            )}
            <Input label="Observação" value={f.observacoes} onChange={(e) => muda({ observacoes: e.target.value })} />
            {historico.length > 0 && (
              <div>
                <p className="text-sm font-medium text-white/70 mb-2">Visitas anteriores</p>
                <ul className="space-y-2">
                  {historico.map((p, i) => (
                    <li key={i} className="text-sm text-white/70">
                      <span className="text-white/45">{formatDateShort(p.em)}</span>{" · "}
                      {[...disputas.filter((d) => p.votos?.[d.cargo]).map((d) => `${d.nome}: ${nomeVoto(d, p.votos[d.cargo])}`),
                        `Apoio ${GRAUS.find((g) => g.id === p.grauApoio)?.nome.toLowerCase() || "—"}`].join(" · ")}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : (
          <>
            <Input label="Nome" value={f.nomeCompleto} onChange={(e) => muda({ nomeCompleto: e.target.value })} />
            <Input label="WhatsApp" type="tel" value={f.telefone} onChange={(e) => muda({ telefone: mascaraTelefone(e.target.value) })} />
            <div className="grid grid-cols-2 gap-3">
              <Select label="Estado" value={f.estado} onChange={(e) => muda({ estado: e.target.value, cidade: "", bairro: "" })} options={estados.map((e) => ({ value: e.sigla, label: e.sigla }))} />
              <Select label="Cidade" value={f.cidade} onChange={(e) => muda({ cidade: e.target.value, bairro: "" })} options={getCidades(f.estado).map((c) => ({ value: c, label: c }))} />
            </div>
            <Input label="Bairro" list="editar-bairros" value={f.bairro} onChange={(e) => muda({ bairro: e.target.value })} />
            <datalist id="editar-bairros">{getBairros(f.cidade).map((b) => <option key={b} value={b} />)}</datalist>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2"><Input label="Rua" value={f.logradouro} onChange={(e) => muda({ logradouro: e.target.value })} /></div>
              <Input label="Número" value={f.numero} onChange={(e) => muda({ numero: e.target.value })} />
              <div className="col-span-2"><Input label="Complemento" value={f.complemento} onChange={(e) => muda({ complemento: e.target.value })} /></div>
              <Input label="CEP" inputMode="numeric" value={f.cep} onChange={(e) => muda({ cep: mascaraCEP(e.target.value) })} />
              <Select label="Documento" value={f.tipoDocumento} onChange={(e) => muda({ tipoDocumento: e.target.value as Eleitor["tipoDocumento"], documento: "" })}
                options={[{ value: "titulo", label: "Título" }, { value: "cpf", label: "CPF" }, { value: "rg", label: "RG" }]} />
              <div className="col-span-2"><Input label="Número do documento" inputMode="numeric" value={f.documento} onChange={(e) => muda({ documento: mascaraDocumento(f.tipoDocumento, e.target.value) })} /></div>
            </div>
            <Input label="Observação" value={f.observacoes} onChange={(e) => muda({ observacoes: e.target.value })} />
            <button type="button" onClick={pedirExclusao} className="text-sm text-white/50 underline underline-offset-4 hover:text-red-300">
              A pessoa pediu para apagar os dados dela
            </button>
          </>
        )}
      </div>
      <div className="flex gap-3 pt-4">
        <Button variant="secondary" onClick={onClose} className="flex-1">Cancelar</Button>
        <Button onClick={salvar} loading={salvando} className="flex-1">Salvar</Button>
      </div>
    </Modal>
  );
}
