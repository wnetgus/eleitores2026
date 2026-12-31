"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, query, orderBy, where, addDoc, serverTimestamp, doc, setDoc, updateDoc, deleteDoc } from "firebase/firestore";
import { createAuthUser, db, excluirUsuario } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { Gabinete, ROLE_CONFIG } from "@/types";
import { isSuperOrMaster, getRoleConfig } from "@/lib/permissions";
import { getPartyColors } from "@/lib/reports";
import { GlassCard } from "@/components/ui/GlassCard";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Building2, UserPlus, Globe, Plus, Power, Pencil, Trash2, ExternalLink, ChevronRight, Circle, Activity, MapPin, Target } from "lucide-react";
import { estados, getCidades } from "@/lib/estados-cidades";
import toast from "react-hot-toast";
import { formatDate, senhaInicial, sugerirEmail } from "@/lib/utils";
import { AcessoCriado } from "@/components/painel/AcessoCriado";
import { registrarAtividade } from "@/lib/firestore";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";

const cargosOptions = [
  { value: "governador", label: "Governador" },
  { value: "senador", label: "Senador" },
  { value: "deputado_federal", label: "Deputado Federal" },
  { value: "deputado_estadual", label: "Deputado Estadual" },
  { value: "prefeito", label: "Prefeito" },
  { value: "prefeita", label: "Prefeita" },
  { value: "vice_prefeito", label: "Vice-Prefeito" },
  { value: "vereador", label: "Vereador" },
  { value: "vereadora", label: "Vereadora" },
];

// Nível e ciclo saem do cargo: menos dois campos para preencher
const doCargo = (cargo: string) =>
  ["prefeito", "prefeita", "vice_prefeito", "vereador", "vereadora"].includes(cargo) ? { nivelPolitico: "municipal", cicloEleitoral: "municipal_2028" }
    : { nivelPolitico: cargo === "deputado_estadual" || cargo === "governador" ? "estadual" : "federal", cicloEleitoral: "estadual_federal_2030" };

const partidosPrincipais = [
  "PT", "PL", "MDB", "PSDB", "UNIÃO", "PSD", "PP", "PDT", "REPUBLICANOS",
  "PSOL", "PV", "CIDADANIA", "SOLIDARIEDADE", "PSC", "PODE", "AVANTE",
  "PCB", "PCO", "DC", "NOVO", "PMN", "PRTB", "PSB", "PSTU", "REDE", "UP",
];

function gerarSlug(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function getCargoIcon(cargo: string): string {
  if (cargo === "governador" || cargo === "senador" || cargo === "deputado_federal" || cargo === "deputado_estadual") return "🏛️";
  if (cargo === "prefeito" || cargo === "vice_prefeito") return "🏙️";
  if (cargo === "vereador") return "🎯";
  return "🏛️";
}

function getCargoLabel(cargo: string): string {
  const labels: Record<string, string> = {
    governador: "Governador",
    senador: "Senador",
    deputado_federal: "Dep. Federal",
    deputado_estadual: "Dep. Estadual",
    prefeito: "Prefeito",
    prefeita: "Prefeita",
    vereadora: "Vereadora",
    vice_prefeito: "Vice-Prefeito",
    vereador: "Vereador",
  };
  return labels[cargo] || cargo;
}

function getNivelBadge(nivel: string): { label: string; cor: string } {
  if (nivel === "federal") return { label: "Federal", cor: "bg-purple-500/20 text-purple-400 border-purple-500/30" };
  if (nivel === "estadual") return { label: "Estadual", cor: "bg-blue-500/20 text-blue-400 border-blue-500/30" };
  return { label: "Municipal", cor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" };
}

function getUltimaAtividade(eleitorCount: number): { label: string; cor: string; dot: string } {
  if (eleitorCount > 50) return { label: "Alta atividade", cor: "text-emerald-400", dot: "bg-emerald-400" };
  if (eleitorCount > 10) return { label: "Ativo", cor: "text-blue-400", dot: "bg-blue-400" };
  if (eleitorCount > 0) return { label: "Baixa atividade", cor: "text-amber-400", dot: "bg-amber-400" };
  return { label: "Sem cadastros", cor: "text-gray-500", dot: "bg-gray-500" };
}

export default function GabinetesPage() {
  const { userData } = useAuth();
  const router = useRouter();
  const [gabinetes, setGabinetes] = useState<Gabinete[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    nome: "", slug: "",
    politicoNome: "", politicoEmail: "", politicoSenha: "",
    assessorNome: "", assessorEmail: "", assessorSenha: "",
    cargo: "", nivelPolitico: "", cicloEleitoral: "", parentGabineteId: "", partido: "", partidoOutro: "", slogan: "", corPrincipal: "#8b5cf6",
    estado: "", cidade: "", municipios: [] as string[], metaEleitoral: "",
  });
  const [cidadesDisponiveis, setCidadesDisponiveis] = useState<string[]>([]);
  const [cidadesDisponiveisEdit, setCidadesDisponiveisEdit] = useState<string[]>([]);

  function handleEstadoChange(sigla: string) {
    setForm((f) => ({ ...f, estado: sigla, cidade: "", municipios: [] }));
    setCidadesDisponiveis(getCidades(sigla));
  }

  function handleEstadoChangeEdit(sigla: string) {
    setEditForm((f) => ({ ...f, estado: sigla, cidade: "", municipios: [] }));
    setCidadesDisponiveisEdit(getCidades(sigla));
  }
  const [saving, setSaving] = useState(false);
  const [eleitorCounts, setEleitorCounts] = useState<Record<string, number>>({});
  const [editModal, setEditModal] = useState<Gabinete | null>(null);
  const [confirmDeleteGab, setConfirmDeleteGab] = useState<{ id: string; nome: string } | null>(null);
  const [editForm, setEditForm] = useState({ nome: "", slug: "", cargo: "", slogan: "", corPrincipal: "#8b5cf6", estado: "", cidade: "", municipios: [] as string[], metaEleitoral: "" });

  useEffect(() => {
    if (userData && !isSuperOrMaster(userData)) { router.push("/dashboard"); return; }
    loadData();
  }, [userData]);

  async function loadData() {
    try {
      const q = query(collection(db, "campanhas"), orderBy("criadoEm", "desc"));
      const snap = await getDocs(q);
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Gabinete));
      setGabinetes(data);
      const counts: Record<string, number> = {};
      for (const g of data) {
        const eq = query(collection(db, "eleitores"), where("campanhaId", "==", g.id));
        const esnap = await getDocs(eq);
        counts[g.id!] = esnap.size;
      }
      setEleitorCounts(counts);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  }

  const [acessos, setAcessos] = useState<{ nome: string; email: string; senha: string }[]>([]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const municipal = form.nivelPolitico === "municipal";
    if (!form.cargo || !form.politicoNome.trim() || !form.assessorNome.trim() || !form.estado || (municipal && !form.cidade)) {
      toast.error("Preencha os campos com *");
      return;
    }
    const nome = form.nome.trim() || `Campanha ${form.politicoNome.trim()}`;
    const politico = { nome: form.politicoNome.trim(), email: form.politicoEmail.trim().toLowerCase() || sugerirEmail(form.politicoNome), senha: senhaInicial() };
    const assessor = { nome: form.assessorNome.trim(), email: form.assessorEmail.trim().toLowerCase() || sugerirEmail(form.assessorNome), senha: senhaInicial() };
    if (politico.email === assessor.email) { toast.error("Político e assessor precisam de e-mails diferentes"); return; }
    setSaving(true);
    let campanha = "", contaPolitico = "";
    try {
      const partidoFinal = form.partido === "__outro__" ? form.partidoOutro : form.partido;
      const dadosGabinete: Record<string, any> = {
        nome, slug: gerarSlug(nome), politicoNome: politico.nome, politicoEmail: politico.email,
        politicoPartido: partidoFinal, cargo: form.cargo, nivelPolitico: form.nivelPolitico, cicloEleitoral: form.cicloEleitoral,
        slogan: form.slogan, corPrincipal: form.corPrincipal, estado: form.estado,
        ativo: true, criadoEm: serverTimestamp(), criadoPor: userData?.uid,
      };
      if (form.parentGabineteId) dadosGabinete.parentGabineteId = form.parentGabineteId;
      if (municipal) dadosGabinete.cidade = form.cidade;
      if (form.municipios.length > 0) dadosGabinete.municipios = form.municipios;
      if (form.metaEleitoral) dadosGabinete.metaEleitoral = Number(form.metaEleitoral);
      campanha = (await addDoc(collection(db, "campanhas"), dadosGabinete)).id;

      const base = { gabineteId: campanha, campanhaId: campanha, ativo: true, criadoPor: userData?.uid, estado: form.estado, cidade: municipal ? form.cidade : "" };
      contaPolitico = await createAuthUser(politico.email, politico.senha, { ...base, email: politico.email, nome: politico.nome, role: "politico" });
      // O assessor principal comanda a campanha: cria assessores, coordenadores e militantes
      await createAuthUser(assessor.email, assessor.senha, { ...base, email: assessor.email, nome: assessor.nome, role: "assessor_executivo" });
      await addDoc(collection(db, "candidatos"), {
        nome: politico.nome, partido: partidoFinal || "", numero: "", cargo: cargosOptions.find((c) => c.value === form.cargo)!.label, nosso: true, ativo: true,
        gabineteId: campanha, campanhaId: campanha, criadoEm: serverTimestamp(),
      });
      registrarAtividade({
        acao: "criar_gabinete", usuarioId: userData!.uid, usuarioNome: userData!.nome,
        usuarioRole: userData!.role, detalhes: `Criou ${nome}`,
      });
      setAcessos([politico, assessor]);
      setShowForm(false);
      setCidadesDisponiveis([]);
      setForm({
        nome: "", slug: "",
        politicoNome: "", politicoEmail: "", politicoSenha: "",
        assessorNome: "", assessorEmail: "", assessorSenha: "",
        cargo: "", nivelPolitico: "", cicloEleitoral: "", parentGabineteId: "", partido: "", partidoOutro: "", slogan: "", corPrincipal: "#8b5cf6",
        estado: "", cidade: "", municipios: [], metaEleitoral: "",
      });
      loadData();
    } catch (error: any) {
      // Não deixa campanha pela metade
      if (contaPolitico) await excluirUsuario(contaPolitico).catch(() => {});
      if (campanha) await deleteDoc(doc(db, "campanhas", campanha)).catch(() => {});
      toast.error(error.code === "auth/email-already-in-use" ? "Um dos e-mails já está em uso. Troque e tente de novo." : error.message || "Não foi possível criar", { duration: 6000 });
    } finally { setSaving(false); }
  }

  async function toggleGabinete(id: string, ativo: boolean) {
    try { await updateDoc(doc(db, "campanhas", id), { ativo: !ativo }); toast.success(`Gabinete ${ativo ? "desativado" : "ativado"}`); loadData(); } catch (e) { toast.error("Erro ao alterar status do gabinete", { duration: 4000 }); }
  }

  async function excluirGabinete(id: string, nome: string) {
    setConfirmDeleteGab({ id, nome });
  }

  async function confirmarExclusaoGabinete() {
    if (!confirmDeleteGab) return;
    const { id, nome } = confirmDeleteGab;
    setConfirmDeleteGab(null);
    try {
      await deleteDoc(doc(db, "campanhas", id));
      await registrarAtividade({ acao: "excluiu_gabinete", usuarioId: userData!.uid, usuarioNome: userData!.nome, usuarioRole: userData!.role, detalhes: `Excluiu gabinete ${nome}` });
      toast.success("Gabinete excluído permanentemente");
      loadData();
    } catch (e) { toast.error("Erro ao excluir gabinete", { duration: 4000 }); }
  }

  function openEdit(g: Gabinete) {
    setEditForm({
      nome: g.nome, slug: g.slug, cargo: g.cargo, slogan: g.slogan || "", corPrincipal: g.corPrincipal || "#8b5cf6",
      estado: g.estado || "", cidade: g.cidade || "", municipios: g.municipios || [], metaEleitoral: g.metaEleitoral?.toString() || "",
    });
    if (g.estado) setCidadesDisponiveisEdit(getCidades(g.estado));
    setEditModal(g);
  }

  async function handleEdit() {
    if (!editModal?.id) return;
    try {
      const updateData: Record<string, any> = { nome: editForm.nome, slug: editForm.slug, cargo: editForm.cargo, slogan: editForm.slogan, corPrincipal: editForm.corPrincipal };
      if (editForm.estado) updateData.estado = editForm.estado;
      if (editForm.cidade) updateData.cidade = editForm.cidade;
      if (editForm.municipios.length > 0) updateData.municipios = editForm.municipios;
      if (editForm.metaEleitoral) updateData.metaEleitoral = Number(editForm.metaEleitoral);
      await updateDoc(doc(db, "campanhas", editModal.id), updateData);
      await registrarAtividade({ acao: "editou_gabinete", usuarioId: userData!.uid, usuarioNome: userData!.nome, usuarioRole: "super_admin", detalhes: `Editou gabinete ${editModal.nome}` });
      toast.success("Gabinete atualizado"); setEditModal(null); loadData();
    } catch (e) { toast.error("Erro ao atualizar gabinete", { duration: 4000 }); }
  }

  if (!userData || !isSuperOrMaster(userData)) return null;
  const config = getRoleConfig(userData);

  function renderCard(g: Gabinete, profundidade: number) {
    const atv = getUltimaAtividade(eleitorCounts[g.id!] || 0);
    const cargoIcon = getCargoIcon(g.cargo);
    const cargoLabel = getCargoLabel(g.cargo);
    const nivelBadge = getNivelBadge(g.nivelPolitico);
    const marginLeft = profundidade > 0 ? Math.min(profundidade * 24, 48) : 0;

    return (
      <GlassCard key={g.id} className="p-5 relative overflow-hidden" style={{ marginLeft }}>
        {/* Faixa lateral do nível político */}
        <div className={`absolute left-0 top-0 bottom-0 w-1 ${
          g.nivelPolitico === "federal" ? "bg-purple-500" :
          g.nivelPolitico === "estadual" ? "bg-blue-500" : "bg-emerald-500"
        }`} />

        {/* Indicador de hierarquia */}
        {profundidade > 0 && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2">
            <div className="flex items-center gap-1 text-white/20">
              <ChevronRight size={14} />
              <div className="w-4 h-px bg-white/10" />
            </div>
          </div>
        )}

        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg" style={{ background: `#${getPartyColors(g.politicoPartido).p}` }}>
              {cargoIcon}
            </div>
            <div>
              <h3 className="text-white font-semibold">{g.nome}</h3>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-white/40">{cargoLabel}</span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${nivelBadge.cor}`}>{nivelBadge.label}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => window.location.href = `/gabinete/${g.id}`} className="text-white/30 hover:text-emerald-400 transition-colors" title="Abrir painel do gabinete"><ExternalLink size={14} /></button>
            <button onClick={() => openEdit(g)} className="text-white/30 hover:text-amber-400 transition-colors" title="Editar"><Pencil size={14} /></button>
            <button onClick={() => excluirGabinete(g.id!, g.nome)} className="text-white/30 hover:text-red-400 transition-colors" title="Excluir"><Trash2 size={14} /></button>
            <Badge variant={g.ativo ? "success" : "default"}>{g.ativo ? "Ativo" : "Inativo"}</Badge>
          </div>
        </div>

        <div className="text-sm text-white/60 mb-3 space-y-1">
          <p className="flex items-center gap-1.5">{cargoIcon} {g.politicoNome}</p>
          <p className="flex items-center gap-1.5 text-xs text-white/40">📧 {g.politicoEmail}</p>
          {g.politicoPartido && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: `#${getPartyColors(g.politicoPartido).a}`, color: `#${getPartyColors(g.politicoPartido).d}` }}>
              🏛️ {g.politicoPartido}
            </span>
          )}
          {g.slogan && <p className="text-white/40 text-xs mt-1 italic">"{g.slogan}"</p>}
          {(g.cidade || g.estado) && (
            <p className="flex items-center gap-1.5 text-xs text-white/40 mt-1">
              <MapPin size={10} />
              {g.cidade ? `${g.cidade}${g.estado ? `, ${g.estado}` : ""}` : g.estado}
            </p>
          )}
          {g.municipios && g.municipios.length > 1 && (
            <p className="text-xs text-white/30 mt-0.5">{g.municipios.length} municípios — {g.estado}</p>
          )}
          {g.metaEleitoral && (
            <p className="flex items-center gap-1.5 text-xs text-emerald-400/70 mt-1">
              <Target size={10} />
              Meta: {g.metaEleitoral.toLocaleString("pt-BR")} eleitores
            </p>
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-white/[0.06]">
          <div className="flex items-center gap-3">
            <span className="text-sm text-white/50 flex items-center gap-1"><Globe size={14} />{eleitorCounts[g.id!] || 0} eleitores</span>
            <span className={`flex items-center gap-1 text-xs ${atv.cor}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${atv.dot}`} />
              {atv.label}
            </span>
          </div>
          <button onClick={() => toggleGabinete(g.id!, g.ativo)} className={`text-xs ${g.ativo ? "text-red-400 hover:text-red-300" : "text-emerald-400 hover:text-emerald-300"} transition-colors`} title={g.ativo ? "Desativar gabinete" : "Ativar gabinete"}>
            <Power size={14} className="inline mr-1" />{g.ativo ? "Desativar" : "Ativar"}
          </button>
        </div>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-6 animate-in">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-rose-700 flex items-center justify-center text-lg">🔱</div>
        <div>
          <h1 className="text-2xl font-bold text-white">Gabinetes</h1>
          <p className="text-sm text-rose-400">Gerencie todas as estruturas políticas da plataforma</p>
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => setShowForm(!showForm)}><Plus size={18} />{showForm ? "Cancelar" : "Novo Gabinete"}</Button>
      </div>

      {acessos[0] && <AcessoCriado key={acessos[0].email} acesso={acessos[0]} onClose={() => setAcessos(acessos.slice(1))} />}

      {showForm && (
        <GlassCard className="p-5">
          <h3 className="text-white font-semibold mb-4">Criar Novo Gabinete</h3>
          <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Select label="Cargo *" value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value, ...doCargo(e.target.value) })} options={[{ value: "", label: "Escolha..." }, ...cargosOptions]} />
            <Input label="Nome do político *" autoCapitalize="words" value={form.politicoNome} onChange={(e) => setForm({ ...form, politicoNome: e.target.value })} />
            <Input label="E-mail do político" type="email" value={form.politicoEmail} onChange={(e) => setForm({ ...form, politicoEmail: e.target.value })} placeholder={sugerirEmail(form.politicoNome) || "opcional"} />
            <Select label="Estado *" value={form.estado} onChange={(e) => handleEstadoChange(e.target.value)} options={[{ value: "", label: "Escolha..." }, ...estados.map((e) => ({ value: e.sigla, label: e.nome }))]} />
            {form.nivelPolitico === "municipal" && (
              <Select label="Cidade *" value={form.cidade} onChange={(e) => setForm((f) => ({ ...f, cidade: e.target.value }))} options={[{ value: "", label: "Escolha..." }, ...cidadesDisponiveis.map((c) => ({ value: c, label: c }))]} />
            )}
            <Input label="Meta de votos" inputMode="numeric" value={form.metaEleitoral} onChange={(e) => setForm((f) => ({ ...f, metaEleitoral: e.target.value.replace(/\D/g, "") }))} placeholder="Ex: 3000" />
            <Select label="Partido" value={form.partido} onChange={(e) => setForm({ ...form, partido: e.target.value, partidoOutro: "" })} options={[{ value: "", label: "Selecione..." }, ...partidosPrincipais.map((p) => ({ value: p, label: p })), { value: "__outro__", label: "Outro (digitar manualmente)" }]} />
            {form.partido === "__outro__" && (
              <Input label="Digite o partido" value={form.partidoOutro} onChange={(e) => setForm({ ...form, partidoOutro: e.target.value })} placeholder="Ex: Partido Novo" />
            )}
            {(form.nivelPolitico === "federal" || form.nivelPolitico === "estadual") && form.estado && (
              <div className="md:col-span-3">
                <label className="block text-sm font-medium text-white/70 mb-1.5">
                  Municípios de Atuação
                  <span className="text-white/40 font-normal ml-2">({form.municipios.length} selecionados)</span>
                </label>
                <div className="bg-white/5 border border-white/10 rounded-xl p-3 max-h-40 overflow-y-auto grid grid-cols-2 md:grid-cols-3 gap-1.5">
                  {cidadesDisponiveis.length > 0 ? cidadesDisponiveis.map((cidade) => (
                    <label key={`${form.estado}-${cidade}`} className="flex items-center gap-2 cursor-pointer text-sm text-white/60 hover:text-white/90 transition-colors">
                      <input
                        type="checkbox"
                        checked={form.municipios.includes(cidade)}
                        onChange={(e) => setForm((f) => ({
                          ...f,
                          municipios: e.target.checked ? [...f.municipios, cidade] : f.municipios.filter((c) => c !== cidade),
                        }))}
                        className="accent-emerald-500 rounded"
                      />
                      {cidade}
                    </label>
                  )) : (
                    <p className="text-white/30 text-xs col-span-full">Selecione um estado primeiro</p>
                  )}
                </div>
              </div>
            )}

            <Input label="Nome do assessor principal *" autoCapitalize="words" value={form.assessorNome} onChange={(e) => setForm({ ...form, assessorNome: e.target.value })} placeholder="Quem vai montar a equipe" />
            <Input label="E-mail do assessor" type="email" value={form.assessorEmail} onChange={(e) => setForm({ ...form, assessorEmail: e.target.value })} placeholder={sugerirEmail(form.assessorNome) || "opcional"} />
            <details className="md:col-span-2 lg:col-span-3">
              <summary className="text-sm text-white/60 cursor-pointer py-3">Nome do gabinete, slogan e vínculo (opcional)</summary>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <Input label="Nome do gabinete" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder={form.politicoNome ? `Campanha ${form.politicoNome}` : ""} />
            <Select label="Vinculado a (opcional)" value={form.parentGabineteId} onChange={(e) => setForm({ ...form, parentGabineteId: e.target.value })} options={gabinetes.filter((g) => g.id !== form.slug).map((g) => ({ value: g.id!, label: `${g.nome} (${g.cargo})` }))} emptyMessage="Nenhum gabinete disponível. Crie primeiro o gabinete superior." />
            <Input label="Slogan" value={form.slogan} onChange={(e) => setForm({ ...form, slogan: e.target.value })} placeholder="Slogan do gabinete" />

              </div>
            </details>
            <div className="md:col-span-2 lg:col-span-3"><Button type="submit" loading={saving}><UserPlus size={18} />{saving ? "Criando..." : "Criar Gabinete"}</Button></div>
          </form>
        </GlassCard>
      )}

      {loading ? (
        <div className="flex justify-center py-12"><svg className="animate-spin h-8 w-8 text-rose-500" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg></div>
      ) : (
        <>
          {/* Seção Federal */}
          {["federal", "estadual", "municipal"].map((nivel) => {
            const gabsNivel = gabinetes.filter((g) => g.nivelPolitico === nivel);
            if (gabsNivel.length === 0) return null;
            const nivelLabel = nivel === "federal" ? "FEDERAL" : nivel === "estadual" ? "ESTADUAL" : "MUNICIPAL";
            const nivelIcon = nivel === "federal" ? "🌐" : nivel === "estadual" ? "📊" : "📍";
            const nivelCor = nivel === "federal" ? "from-purple-600 to-purple-800 border-purple-500/30 text-purple-400" : nivel === "estadual" ? "from-blue-600 to-blue-800 border-blue-500/30 text-blue-400" : "from-emerald-600 to-emerald-800 border-emerald-500/30 text-emerald-400";
            const nivelBgCor = nivel === "federal" ? "bg-purple-500/10" : nivel === "estadual" ? "bg-blue-500/10" : "bg-emerald-500/10";
            const nivelBadgeCor = nivel === "federal" ? "border-purple-500/30 text-purple-400" : nivel === "estadual" ? "border-blue-500/30 text-blue-400" : "border-emerald-500/30 text-emerald-400";

            // Separar raízes (sem parent) e filhos
            const raizes = gabsNivel.filter((g) => !g.parentGabineteId);
            const filhos = gabsNivel.filter((g) => g.parentGabineteId);

            return (
              <div key={nivel} className="mb-8">
                <div className={`flex items-center gap-3 mb-4 px-1`}>
                  <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${nivelCor.split(" ")[0]} ${nivelCor.split(" ")[1]} flex items-center justify-center text-sm`}>
                    {nivelIcon}
                  </div>
                  <h2 className="text-lg font-bold text-white tracking-wider">{nivelLabel}</h2>
                  <span className="text-xs text-white/30">• {gabsNivel.length} gabinete{gabsNivel.length !== 1 ? "s" : ""}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {raizes.map((g) => renderCard(g, 0))}
                  {filhos.map((g) => renderCard(g, 1))}
                </div>
              </div>
            );
          })}
          {gabinetes.length === 0 && <div className="col-span-full"><EmptyState icon="🏛️" title="Nenhum gabinete cadastrado" description="Crie o primeiro gabinete para começar" action={{ label: "Criar Gabinete", href: "/campanhas" }} /></div>}
        </>
      )}
      <Modal open={!!editModal} onClose={() => setEditModal(null)} title="Editar Gabinete">
        <div className="space-y-4">
          <Input label="Nome do Gabinete" value={editForm.nome} onChange={(e) => setEditForm({ ...editForm, nome: e.target.value })} />
          <Input label="Slug" value={editForm.slug} onChange={(e) => setEditForm({ ...editForm, slug: e.target.value })} />
          <Input label="Cargo" value={editForm.cargo} onChange={(e) => setEditForm({ ...editForm, cargo: e.target.value })} />
          <Input label="Slogan" value={editForm.slogan} onChange={(e) => setEditForm({ ...editForm, slogan: e.target.value })} />
          <div>
            <label className="block text-sm font-medium text-white/70 mb-1.5">Cor Principal</label>
            <input type="color" value={editForm.corPrincipal} onChange={(e) => setEditForm({ ...editForm, corPrincipal: e.target.value })} className="w-full h-10 bg-white/5 border border-white/10 rounded-xl cursor-pointer" />
          </div>
          <div className="border-t border-white/[0.06] pt-3">
            <p className="text-xs font-semibold text-emerald-400 mb-3 flex items-center gap-1.5"><MapPin size={12} /> Território</p>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Estado"
                value={editForm.estado}
                onChange={(e) => handleEstadoChangeEdit(e.target.value)}
                options={[{ value: "", label: "Estado..." }, ...estados.map((e) => ({ value: e.sigla, label: e.nome }))]}
              />
              <Select
                label="Cidade Principal"
                value={editForm.cidade}
                onChange={(e) => setEditForm((f) => ({ ...f, cidade: e.target.value }))}
                options={[{ value: "", label: "Cidade..." }, ...cidadesDisponiveisEdit.map((c) => ({ value: c, label: c }))]}
              />
            </div>
            {editModal?.nivelPolitico !== "municipal" && editForm.estado && cidadesDisponiveisEdit.length > 0 && (
              <div className="mt-3">
                <label className="block text-xs font-medium text-white/60 mb-1.5">
                  Municípios de Atuação <span className="text-white/30">({editForm.municipios.length} selecionados)</span>
                </label>
                <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 max-h-32 overflow-y-auto grid grid-cols-2 gap-1">
                  {cidadesDisponiveisEdit.map((cidade) => (
                    <label key={`${editForm.estado}-${cidade}`} className="flex items-center gap-1.5 cursor-pointer text-xs text-white/60 hover:text-white/90 transition-colors">
                      <input
                        type="checkbox"
                        checked={editForm.municipios.includes(cidade)}
                        onChange={(e) => setEditForm((f) => ({
                          ...f,
                          municipios: e.target.checked ? [...f.municipios, cidade] : f.municipios.filter((c) => c !== cidade),
                        }))}
                        className="accent-emerald-500 rounded"
                      />
                      {cidade}
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-3">
              <Input
                label="Meta Eleitoral (opcional)"
                value={editForm.metaEleitoral}
                onChange={(e) => setEditForm((f) => ({ ...f, metaEleitoral: e.target.value }))}
                placeholder="Ex: 15000"
              />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <Button onClick={handleEdit} className="flex-1">Salvar Alterações</Button>
            <Button variant="ghost" onClick={() => setEditModal(null)} className="flex-1">Cancelar</Button>
          </div>
        </div>
      </Modal>
      {confirmDeleteGab && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={() => setConfirmDeleteGab(null)}>
          <div className="bg-zinc-900 border border-zinc-700 rounded-2xl p-6 w-full max-w-sm space-y-5" onClick={(e) => e.stopPropagation()}>
            <div>
              <p className="text-white font-semibold">Excluir gabinete permanentemente?</p>
              <p className="text-sm text-white/50 mt-1">{confirmDeleteGab.nome}</p>
            </div>
            <p className="text-xs text-white/40">Os eleitores e candidatos vinculados serão mantidos, mas o gabinete será removido.</p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmDeleteGab(null)} className="flex-1 py-2.5 rounded-xl bg-white/5 text-white/60 text-sm font-semibold hover:bg-white/10 transition-colors">Cancelar</button>
              <button onClick={confirmarExclusaoGabinete} className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors">Excluir</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
