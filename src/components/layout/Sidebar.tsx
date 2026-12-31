"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { LogOut, Menu, X } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useNotificacoes } from "@/contexts/NotificacoesContext";
import { db } from "@/lib/firebase";
import { escopoEquipe } from "@/lib/escopo";
import { nomeCargo, normalizarCargo } from "@/lib/pesquisa";
import { isAssessorOuExecutivo, isPolitico, isSuperOrMaster } from "@/lib/permissions";
import { sair } from "@/lib/sessao";
import { ROLE_CONFIG } from "@/types";
import { ItemMenu, menuDe } from "./menus";

function Bolinha({ n, className = "" }: { n: number; className?: string }) {
  if (n <= 0) return null;
  return <span className={`text-[11px] font-bold min-w-5 text-center px-1.5 py-0.5 rounded-full bg-red-500 text-white ${className}`}>{n > 99 ? "99+" : n}</span>;
}

export function Sidebar() {
  const [aberto, setAberto] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [pendentes, setPendentes] = useState(0);
  const pathname = usePathname();
  const { userData } = useAuth();
  const { naoLidas } = useNotificacoes();

  useEffect(() => {
    if (!userData || !(isSuperOrMaster(userData) || isAssessorOuExecutivo(userData))) return;
    return onSnapshot(
      query(collection(db, "usuarios"), where("status", "==", "pendente"), ...escopoEquipe(userData)),
      (s) => setPendentes(s.size), () => {}
    );
  }, [userData]);

  if (!userData) return null;

  const grupos = menuDe(userData);
  const cargo = isPolitico(userData) ? nomeCargo(normalizarCargo(userData.cargoCampanha) || "politico") : ROLE_CONFIG[userData.role]?.label;
  const contador = (href: string) => (href === "/notificacoes" ? naoLidas : href === "/solicitacoes" ? pendentes : 0);
  const ativo = (href: string) => pathname === href;
  const avisosForaDaBarra = !grupos[0].itens.some((i) => i.href === "/notificacoes") ? naoLidas + pendentes : pendentes;

  async function handleSair() {
    setSaindo(true);
    if ((await sair()) === "pendente") {
      setSaindo(false);
      toast.error("Há cadastros esperando internet. Conecte-se antes de sair para não perder nada.", { duration: 7000 });
    }
  }

  const linha = ({ href, nome, icone: Icone }: ItemMenu) => (
    <Link key={href} href={href} data-testid={`sidebar-item${href.replace(/\//g, "-")}`} onClick={() => setAberto(false)}
      aria-current={ativo(href) ? "page" : undefined}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${ativo(href) ? "bg-emerald-500/15 text-emerald-300" : "text-white/65 hover:text-white hover:bg-white/5"}`}>
      <Icone size={19} />
      <span className="flex-1">{nome}</span>
      <Bolinha n={contador(href)} />
    </Link>
  );

  const semBarra = pathname === "/cadastro-rapido";

  return (
    <>
      <aside data-testid="sidebar"
        className={`fixed inset-y-0 left-0 z-50 w-[280px] lg:w-[260px] bg-[#0d0e14] border-r border-white/8 flex flex-col transition-transform duration-200
          ${aberto ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className="flex items-start gap-3 px-5 pt-5 pb-4">
          <div className="min-w-0 flex-1">
            <p className="text-white font-bold truncate">{userData.gabineteNome || "Eleitores"}</p>
            <p className="text-xs text-white/50 truncate mt-0.5">{userData.nome} · {cargo}</p>
          </div>
          <button aria-label="Fechar menu" onClick={() => setAberto(false)} className="lg:hidden -mr-2 -mt-2 w-11 flex items-center justify-center text-white/60"><X size={20} /></button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {grupos.map((g, i) => (
            <div key={i} className="space-y-0.5 mb-5">
              {g.titulo && <p className="px-3 pb-1 text-xs text-white/40">{g.titulo}</p>}
              {g.itens.map(linha)}
            </div>
          ))}
        </nav>
        <button onClick={handleSair} disabled={saindo} data-testid="btn-sair"
          className="flex items-center gap-3 mx-3 mb-4 px-3 py-2.5 rounded-xl text-sm text-white/50 hover:text-red-300 hover:bg-red-500/10">
          <LogOut size={19} /> {saindo ? "Saindo..." : "Sair"}
        </button>
      </aside>

      {aberto && <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={() => setAberto(false)} />}

      {!semBarra && (
        <nav aria-label="Principal" className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-[#0d0e14]/95 backdrop-blur border-t border-white/10 grid grid-cols-5 pb-[env(safe-area-inset-bottom)]">
          {grupos[0].itens.slice(0, 4).map(({ href, nome, icone: Icone }) => (
            <Link key={href} href={href} aria-current={ativo(href) ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 h-16 text-[11px] font-medium ${ativo(href) ? "text-emerald-300" : "text-white/55"}`}>
              <Icone size={21} />
              <span className="truncate max-w-full px-1">{nome.replace("Meus eleitores", "Eleitores")}</span>
              <Bolinha n={contador(href)} className="absolute top-1.5 right-3" />
            </Link>
          ))}
          <button onClick={() => setAberto(true)} className="relative flex flex-col items-center justify-center gap-1 h-16 text-[11px] font-medium text-white/55">
            <Menu size={21} /> Menu
            <Bolinha n={avisosForaDaBarra} className="absolute top-1.5 right-3" />
          </button>
        </nav>
      )}
    </>
  );
}
