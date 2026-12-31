"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Archive, ExternalLink, X } from "lucide-react";
import { Vazio } from "@/components/painel/pecas";
import { comFuncao } from "@/lib/cargos";
import toast from "react-hot-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useNotificacoes } from "@/contexts/NotificacoesContext";
import { Notificacao, TIPO_CONFIG, criarNotificacao, NotifTipo, tempoRelativo } from "@/lib/notificacoes";

const RESPOSTAS = ["Recebido, pode deixar", "Já está feito", "Preciso de ajuda"];

type Filtro = "todos" | "nao_lidas" | NotifTipo;

const FILTROS: { value: Filtro; label: string }[] = [
  { value: "todos",         label: "Todos" },
  { value: "nao_lidas",    label: "Não lidas" },
  { value: "determinacao", label: "Pedidos" },
  { value: "missao",       label: "Missões" },
  { value: "alerta",       label: "Alertas" },
  { value: "prestacao",    label: "Concluídos" },
  { value: "meta",         label: "Metas" },
  { value: "sistema",      label: "Mensagens" },
];

function CardNotificacao({
  n,
  onLer,
  onArquivar,
  onAbrir,
  onResponder,
}: {
  n: Notificacao;
  onLer: () => void;
  onArquivar: () => void;
  onAbrir?: () => void;
  onResponder: (texto: string) => void;
}) {
  const mensagem = ["mensagem", "resposta", "recado"].includes(n.origemTipo || "");
  const cfg = mensagem ? { ...TIPO_CONFIG.prestacao, icon: "💬", label: n.origemTipo === "resposta" ? "Resposta" : n.origemTipo === "recado" ? "Recado a toda a equipe" : "Mensagem" } : TIPO_CONFIG[n.tipo];

  return (
    <div
      data-testid="card-notificacao"
      className={`relative p-4 rounded-2xl border transition-all
        ${n.lida
          ? "bg-white/2 border-white/5"
          : "bg-white/5 border-emerald-500/15 shadow-sm shadow-emerald-500/5"
        }`}
    >
      {/* Ponto não lida */}
      {!n.lida && (
        <span className="absolute top-4 right-4 w-2 h-2 rounded-full bg-emerald-400" />
      )}

      <div className="flex items-start gap-3">
        {/* Ícone tipo */}
        <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 text-lg ${cfg.cor}`}>
          {cfg.icon}
        </div>

        <div className="flex-1 min-w-0">
          {/* Badges */}
          <div className="flex items-center gap-1.5 flex-wrap mb-1">
            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${cfg.cor}`}>
              {cfg.label}
            </span>
            {!mensagem && n.remetenteNome && <span className="text-xs text-white/50">· {n.remetenteNome}</span>}
          </div>

          {/* Conteúdo */}
          <p className={`text-sm font-semibold mb-0.5 ${n.lida ? "text-white/70" : "text-white"}`}>
            {n.titulo}
          </p>
          <p className="text-sm text-white/75 leading-relaxed">{n.descricao}</p>
          {n.origemTipo === "mensagem" && n.origem && !n.lida && (
            <div className="flex flex-wrap gap-2 mt-3">
              {RESPOSTAS.map((r) => <button key={r} onClick={() => onResponder(r)} className="text-sm rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 px-3 py-2">{r}</button>)}
            </div>
          )}

          {/* Rodapé */}
          <div className="flex items-center justify-between mt-3">
            <span className="text-xs text-white/50">
              {n.criadaEm ? tempoRelativo(n.criadaEm) : ""}
            </span>
            <div className="flex items-center gap-1">
              {n.link && (
                <button
                  data-testid="btn-abrir-origem"
                  onClick={onAbrir}
                  className="flex items-center gap-1 text-xs text-emerald-300 hover:text-emerald-300 px-2 py-1 rounded-lg hover:bg-emerald-500/10 transition-all"
                >
                  <ExternalLink size={12} />
                  Abrir
                </button>
              )}
              {!n.lida && (
                <button
                  data-testid="btn-marcar-lida"
                  onClick={onLer}
                  className="flex items-center gap-1 text-xs text-white/60 hover:text-white px-2 py-1 rounded-lg hover:bg-white/5 transition-all"
                >
                  <CheckCheck size={12} />
                  Lida
                </button>
              )}
              <button
                data-testid="btn-arquivar-notificacao"
                aria-label="Arquivar"
                onClick={onArquivar}
                className="flex items-center gap-1 text-xs text-white/50 hover:text-white/40 px-2 py-1 rounded-lg hover:bg-white/5 transition-all"
              >
                <Archive size={12} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function NotificacoesPage() {
  const router = useRouter();
  const { userData } = useAuth();
  const { notificacoes, naoLidas, marcarLida, marcarTodasLidas, arquivar } = useNotificacoes();
  const [filtro, setFiltro] = useState<Filtro>("todos");

  const lista = useMemo(() => {
    return notificacoes.filter((n) => {
      if (filtro === "todos") return true;
      if (filtro === "nao_lidas") return !n.lida;
      return n.tipo === filtro;
    });
  }, [notificacoes, filtro]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { todos: notificacoes.length, nao_lidas: naoLidas };
    notificacoes.forEach((n) => { c[n.tipo] = (c[n.tipo] || 0) + 1; });
    return c;
  }, [notificacoes, naoLidas]);

  async function responder(n: Notificacao, texto: string) {
    if (!userData || !n.id || !n.origem) return;
    try {
      await criarNotificacao({
        campanhaId: n.campanhaId, usuarioId: n.origem, tipo: "sistema", titulo: comFuncao(userData), descricao: `${texto} (sobre: "${n.descricao}")`,
        prioridade: "alta", origemTipo: "resposta", origem: userData.uid, remetenteNome: comFuncao(userData),
      });
      await marcarLida(n.id);
      toast.success("Resposta enviada");
    } catch { toast.error("Não foi possível responder"); }
  }

  async function handleAbrir(n: Notificacao) {
    if (!n.lida && n.id) await marcarLida(n.id);
    if (n.link) router.push(n.link);
  }

  return (
    <div data-testid="pagina-notificacoes" className="max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center">
            <Bell size={18} className="text-emerald-400" />
          </div>
          <div>
            <h1 className="text-white font-bold text-2xl">Avisos</h1>
            <p className="text-white/55 text-sm">
              {naoLidas > 0 ? `${naoLidas} não ${naoLidas === 1 ? "lida" : "lidas"}` : "Tudo em dia"}
            </p>
          </div>
        </div>
        {naoLidas > 0 && (
          <button
            onClick={marcarTodasLidas}
            className="flex items-center gap-1.5 text-xs text-white/40 hover:text-white/70 px-3 py-2 rounded-xl hover:bg-white/5 transition-all border border-white/5 hover:border-white/10"
          >
            <CheckCheck size={14} />
            Marcar todas como lidas
          </button>
        )}
      </div>

      {/* Filtros */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
        {FILTROS.map((f) => {
          const cnt = counts[f.value] || 0;
          if (f.value !== "todos" && f.value !== "nao_lidas" && cnt === 0) return null;
          return (
            <button
              key={f.value}
              onClick={() => setFiltro(f.value)}
              className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all
                ${filtro === f.value
                  ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-200"
                  : "bg-white/4 border-white/8 text-white/65 hover:text-white"
                }`}
            >
              {f.label}
              {cnt > 0 && (
                <span className={`text-[10px] px-1 rounded-full ${filtro === f.value ? "bg-emerald-500/30 text-emerald-200" : "bg-white/8 text-white/30"}`}>
                  {cnt}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Lista */}
      {lista.length === 0 ? (
        <Vazio icone={<Bell size={26} />} titulo={filtro === "todos" ? "Tudo em dia" : filtro === "nao_lidas" ? "Você já leu tudo" : "Nenhum aviso deste tipo"}>
          {filtro === "todos" ? "Quando a equipe responder ou concluir um pedido seu, você fica sabendo aqui."
            : <button onClick={() => setFiltro("todos")} className="inline-flex items-center gap-1 text-emerald-300 font-medium"><X size={14} /> Ver todos os avisos</button>}
        </Vazio>
      ) : (
        <div className="space-y-2">
          {lista.map((n) => (
            <CardNotificacao
              key={n.id}
              n={n}
              onLer={() => n.id && marcarLida(n.id)}
              onArquivar={() => n.id && arquivar(n.id)}
              onAbrir={() => handleAbrir(n)}
              onResponder={(t) => responder(n, t)}
            />
          ))}
        </div>
      )}

      {notificacoes.length >= 50 && (
        <p className="text-center text-xs text-white/50">Mostrando os 50 avisos mais recentes</p>
      )}
    </div>
  );
}
