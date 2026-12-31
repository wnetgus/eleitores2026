"use client";

import { useEffect, useState } from "react";
import { collection, getDocs, query, orderBy, limit, doc, updateDoc, writeBatch } from "firebase/firestore";
import { auth, createAuthUser, db, excluirUsuario } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { AppUser, UserRole, Atividade, Gabinete } from "@/types";
import { isSuperOrMaster, isSuperAdmin } from "@/lib/permissions";
import { GlassCard } from "@/components/ui/GlassCard";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Shield, UserPlus, Activity, Trash2, AlertTriangle } from "lucide-react";
import toast from "react-hot-toast";
import { formatDate } from "@/lib/utils";
import { registrarAtividade, getGabinetes } from "@/lib/firestore";

const roleOptions = [
  { value: "admin_master", label: "Admin Master" },
  { value: "assessor", label: "Assessor Parlamentar" },
  { value: "coordenador", label: "Coordenador" },
  { value: "colaborador", label: "Militante" },
];

export default function ConfiguracoesPage() {
  const { userData } = useAuth();
  const router = useRouter();
  const [usuarios, setUsuarios] = useState<AppUser[]>([]);
  const [atividades, setAtividades] = useState<Atividade[]>([]);
  const [form, setForm] = useState({ email: "", password: "", nome: "", role: "colaborador" as UserRole, gabineteId: "" });
  const [gabinetes, setGabinetes] = useState<Gabinete[]>([]);
  const [saving, setSaving] = useState(false);
  const [reseting, setReseting] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [resetStep, setResetStep] = useState(0);
  const [resetCounts, setResetCounts] = useState<{ eleitores: number; usuarios: number; gabinetes: number } | null>(null);
  const [baixando, setBaixando] = useState(false);
  const [confirmacao, setConfirmacao] = useState("");
  const [loadingCounts, setLoadingCounts] = useState(false);

  useEffect(() => {
    if (userData && !isSuperOrMaster(userData)) { router.push("/dashboard"); return; }
    loadData();
  }, [userData]);

  async function loadData() {
    try {
      const constraints: any[] = [orderBy("criadoEm", "desc")];
      const q = query(collection(db, "usuarios"), ...constraints);
      const snap = await getDocs(q);
      setUsuarios(snap.docs.map((d) => ({ uid: d.id, ...d.data() } as AppUser)));
      const atvs = (await getDocs(query(collection(db, "atividades"), orderBy("criadoEm", "desc"), limit(30)))).docs.map((d) => ({ id: d.id, ...d.data() }) as Atividade);
      setAtividades(atvs);
      const gabs = isSuperOrMaster(userData) ? await getGabinetes() : [];
      setGabinetes(gabs.filter((g) => g.ativo));
    } catch (e) { console.error(e); }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!form.email || !form.password || !form.nome) { toast.error("Preencha todos os campos"); return; }
    if (form.password.length < 6) { toast.error("Senha deve ter no mínimo 6 caracteres"); return; }
    if (["assessor", "assessor_executivo", "coordenador", "colaborador"].includes(form.role) && !form.gabineteId) {
      toast.error("Selecione um gabinete para este perfil");
      return;
    }
    setSaving(true);
    try {
      await createAuthUser(form.email, form.password, {
        email: form.email, nome: form.nome, role: form.role,
        gabineteId: form.gabineteId || undefined,
        campanhaId: form.gabineteId || undefined,
        criadoEm: new Date(), ativo: true,
      });
      await registrarAtividade({ acao: "criar_usuario", usuarioId: userData!.uid, usuarioNome: userData!.nome, usuarioRole: userData!.role, detalhes: `Criou usuário ${form.nome} (${form.role})` });
      toast.success("Usuário criado com sucesso!");
      setForm({ email: "", password: "", nome: "", role: "colaborador", gabineteId: "" });
      loadData();
    } catch (error: any) { toast.error(error.code === "auth/email-already-in-use" ? "Email já está em uso" : "Erro ao criar usuário"); } finally { setSaving(false); }
  }

  async function handleToggleStatus(uid: string, ativo: boolean) {
    try { await updateDoc(doc(db, "usuarios", uid), { ativo: !ativo }); toast.success(`Usuário ${ativo ? "desativado" : "ativado"}`); loadData(); } catch (e) { toast.error("Erro ao atualizar usuário", { duration: 4000 }); }
  }

  async function buscarContagensReset() {
    setLoadingCounts(true);
    try {
      const [eSnap, uSnap, gSnap] = await Promise.all([
        getDocs(collection(db, "eleitores")),
        getDocs(collection(db, "usuarios")),
        getDocs(collection(db, "campanhas")),
      ]);
      const usuariosOp = uSnap.docs.filter((d) => d.data().role !== "super_admin" && d.data().role !== "admin_master").length;
      setResetCounts({ eleitores: eSnap.size, usuarios: usuariosOp, gabinetes: gSnap.size });
    } catch {} finally { setLoadingCounts(false); }
    setShowResetConfirm(true);
  }

  async function baixarBackup() {
    setBaixando(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch("/api/admin/backup", { method: "POST", headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `backup-eleitores-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Cópia de segurança baixada");
    } catch (e) { toast.error((e as Error).message || "Não foi possível baixar"); } finally { setBaixando(false); }
  }

  async function handleReset() {
    if (!isSuperAdmin(userData) || confirmacao !== "APAGAR") return;
    setReseting(true);
    try {
      const limpar = async (colecao: string) => {
        const docs = (await getDocs(collection(db, colecao))).docs;
        for (let i = 0; i < docs.length; i += 400) {
          const lote = writeBatch(db);
          docs.slice(i, i + 400).forEach((d) => lote.delete(d.ref));
          await lote.commit();
        }
      };
      for (const c of ["eleitores", "candidatos", "atividades", "metas", "missoes", "determinacoes", "memoriaMandato", "assessorias", "coordenacoes", "_solicitacoes_lgpd"]) await limpar(c);

      // De baixo para cima, removendo também o login de cada pessoa
      const pessoas = (await getDocs(collection(db, "usuarios"))).docs.map((d) => ({ uid: d.id, ...d.data() }) as AppUser);
      let falhas = 0;
      for (const nivel of [["colaborador"], ["coordenador"], ["assessor"], ["assessor_executivo", "politico", "prefeito", "vereador"]]) {
        const grupo = pessoas.filter((u) => nivel.includes(u.role));
        for (let i = 0; i < grupo.length; i += 10) {
          const r = await Promise.allSettled(grupo.slice(i, i + 10).map((u) => excluirUsuario(u.uid)));
          falhas += r.filter((x) => x.status === "rejected").length;
        }
      }
      if (falhas) { toast.error(`${falhas} conta(s) não foram apagadas. Tente de novo.`, { duration: 8000 }); return; }
      await limpar("campanhas");
      toast.success("Dados apagados. Recarregando...");
      setTimeout(() => window.location.reload(), 1500);
    } catch { toast.error("A limpeza parou no meio. Tente de novo.", { duration: 6000 }); } finally { setReseting(false); }
  }

  return (
    <div className="space-y-6 animate-in">
      <div><h1 className="text-2xl font-bold text-white">Configurações</h1><p className="text-white/50 text-sm mt-1">Gerenciamento do sistema</p></div>
      <GlassCard className="p-5">
        <div className="flex items-center gap-2 mb-4"><UserPlus size={18} className="text-emerald-400" /><h3 className="text-white font-semibold">Criar Novo Usuário</h3></div>
        <form onSubmit={handleCreateUser} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Input label="Nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Nome completo" />
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="email@exemplo.com" />
          <Input label="Senha" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Mínimo 6 caracteres" />
          <Select label="Nível de Acesso" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })} options={roleOptions} />
          <Select label="Vincular ao Gabinete" value={form.gabineteId} onChange={(e) => setForm({ ...form, gabineteId: e.target.value })} options={gabinetes.map((g) => ({ value: g.id!, label: `${g.nome} (${g.cargo})` }))} emptyMessage="Nenhum gabinete ativo disponível" />
          <div className="md:col-span-2 lg:col-span-4"><Button type="submit" loading={saving}><UserPlus size={18} />{saving ? "Criando..." : "Criar Usuário"}</Button></div>
        </form>
      </GlassCard>
      <GlassCard className="p-5">
        <div className="flex items-center gap-2 mb-4"><Shield size={18} className="text-emerald-400" /><h3 className="text-white font-semibold">Usuários do Sistema</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-white/40 border-b border-white/[0.06]"><th className="text-left py-3 px-2 font-medium">Nome</th><th className="text-left py-3 px-2 font-medium">Email</th><th className="text-left py-3 px-2 font-medium">Nível</th><th className="text-left py-3 px-2 font-medium">Status</th><th className="text-left py-3 px-2 font-medium">Criado em</th><th className="text-left py-3 px-2 font-medium">Ação</th></tr></thead>
            <tbody>{usuarios.map((u) => (
              <tr key={u.uid} className="border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors">
                <td className="py-3 px-2 text-white/80">{u.nome}</td><td className="py-3 px-2 text-white/60">{u.email}</td>
                <td className="py-3 px-2"><Badge variant={u.role === "admin_master" ? "danger" : u.role === "assessor" ? "warning" : u.role === "coordenador" ? "warning" : "info"}>{u.role === "admin_master" ? "Admin Master" : u.role === "assessor" ? "Assessor" : u.role}</Badge></td>
                <td className="py-3 px-2"><Badge variant={u.ativo ? "success" : "default"}>{u.ativo ? "Ativo" : "Inativo"}</Badge></td>
                <td className="py-3 px-2 text-white/40 text-xs">{formatDate(u.criadoEm)}</td>
                <td className="py-3 px-2">{userData?.uid !== u.uid && <button onClick={() => handleToggleStatus(u.uid, u.ativo)} className="text-xs text-white/40 hover:text-white transition-colors">{u.ativo ? "Desativar" : "Ativar"}</button>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </GlassCard>
      <GlassCard className="p-5">
        <div className="flex items-center gap-2 mb-4"><Activity size={18} className="text-emerald-400" /><h3 className="text-white font-semibold">Atividades Recentes</h3></div>
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {atividades.map((a) => (
            <div key={a.id} className="flex items-start gap-3 p-3 bg-white/[0.02] rounded-xl">
              <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-white/40 text-xs">{a.usuarioNome.charAt(0).toUpperCase()}</div>
              <div className="flex-1 min-w-0"><p className="text-sm text-white/70"><span className="font-medium text-white">{a.usuarioNome}</span> {a.detalhes}</p><p className="text-xs text-white/30 mt-0.5">{formatDate(a.criadoEm)}</p></div>
              <Badge variant={a.usuarioRole === "admin_master" ? "danger" : a.usuarioRole === "coordenador" ? "warning" : "info"}>{a.usuarioRole === "admin_master" ? "Admin Master" : a.usuarioRole}</Badge>
            </div>
          ))}
          {atividades.length === 0 && <p className="text-center text-white/30 py-8">Nenhuma atividade registrada</p>}
        </div>
      </GlassCard>

      {isSuperAdmin(userData) && (
        <GlassCard className="p-5">
          <h3 className="text-white font-semibold">Cópia de segurança</h3>
          <p className="text-sm text-white/60 mt-1 mb-4">Baixa um arquivo com todos os dados. Contém informações pessoais: guarde em local seguro. Recomendado toda semana.</p>
          <Button onClick={baixarBackup} loading={baixando}>Baixar agora</Button>
        </GlassCard>
      )}

      {isSuperAdmin(userData) && (
        <GlassCard className="p-5 border-red-500/20">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle size={18} className="text-red-400" />
            <h3 className="text-white font-semibold">Apagar tudo</h3>
          </div>
          <p className="text-sm text-white/50 mb-4">
            Apaga para sempre todos os gabinetes, eleitores, equipes e logins, de teste ou não. Baixe a cópia de segurança antes.
            <br />
            <span className="text-red-400 font-medium">Só ficam as contas de administrador.</span>
          </p>

          {!showResetConfirm ? (
            <Button variant="danger" onClick={buscarContagensReset} loading={reseting || loadingCounts}>
              <Trash2 size={16} /> {loadingCounts ? "Calculando..." : "Apagar tudo"}
            </Button>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-amber-400 font-medium">
                {resetStep === 0
                  ? "Tem certeza? Tudo será apagado permanentemente."
                  : "Esta é a última confirmação. Esta ação não pode ser desfeita."}
              </p>
              {resetCounts && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs space-y-1">
                  <p className="text-red-400 font-semibold mb-1">Impacto desta operação:</p>
                  <p className="text-white/60">• {resetCounts.eleitores.toLocaleString("pt-BR")} eleitores</p>
                  <p className="text-white/60">• {resetCounts.usuarios.toLocaleString("pt-BR")} usuários operacionais</p>
                  <p className="text-white/60">• {resetCounts.gabinetes.toLocaleString("pt-BR")} gabinetes</p>
                </div>
              )}
              {resetStep === 1 && <Input label="Digite APAGAR para confirmar" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} />}
              <div className="flex items-center gap-3">
                {resetStep === 0 ? (
                  <Button variant="danger" onClick={() => setResetStep(1)}>
                    Continuar
                  </Button>
                ) : (
                  <Button variant="danger" onClick={handleReset} loading={reseting} disabled={confirmacao !== "APAGAR"}>
                    {reseting ? "Apagando..." : "Apagar tudo para sempre"}
                  </Button>
                )}
                <Button variant="ghost" onClick={() => { setShowResetConfirm(false); setResetStep(0); setResetCounts(null); }}>
                  Cancelar
                </Button>
              </div>
            </div>
          )}
        </GlassCard>
      )}
    </div>
  );
}
