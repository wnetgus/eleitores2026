"use client";

import { MessageCircle } from "lucide-react";
import { Linha } from "@/lib/pesquisa";
import { linkWhatsApp, Situacao, SITUACOES } from "@/lib/painel";

export const n = (v: number) => v.toLocaleString("pt-BR");

export function Bloco({ titulo, acao, children, className = "" }: { titulo?: string; acao?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-white/[0.04] border border-white/8 p-5 ${className}`}>
      {titulo && (
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="font-semibold text-white">{titulo}</h2>
          {acao}
        </div>
      )}
      {children}
    </section>
  );
}

export function Selo({ s }: { s: Situacao }) {
  const c = SITUACOES[s];
  return (
    <span title={c.ajuda} className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${c.texto}`}>
      <span className={`w-2 h-2 rounded-full ${c.ponto}`} /> {c.nome}
    </span>
  );
}

export function BotaoWhats({ telefone, texto, nome }: { telefone?: string; texto?: string; nome: string }) {
  const href = linkWhatsApp(telefone, texto);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Chamar ${nome} no WhatsApp`}
      className="shrink-0 w-11 h-11 rounded-xl flex items-center justify-center text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20">
      <MessageCircle size={19} />
    </a>
  );
}

export function Votos({ linhas, max = 6 }: { linhas: Linha[]; max?: number }) {
  return (
    <ul className="space-y-3">
      {linhas.slice(0, max).map((l) => (
        <li key={l.id}>
          <div className="flex items-baseline justify-between gap-3 text-sm mb-1.5">
            <span className={l.nosso ? "font-semibold text-white" : l.candidato ? "text-white/85" : "text-white/55"}>
              {l.nome}{l.partido ? <span className="text-white/45 font-normal"> {l.partido}</span> : null}
            </span>
            <span className="tabular-nums text-white/60"><b className={l.nosso ? "text-emerald-300 text-base" : "text-white/85"}>{l.pct}%</b> · {n(l.total)}</span>
          </div>
          <div className="h-2 rounded-full bg-white/8 overflow-hidden">
            <div className={`h-full rounded-full ${l.nosso ? "bg-emerald-400" : l.candidato ? "bg-sky-400/80" : "bg-white/25"}`} style={{ width: `${Math.max(l.pct, 1)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Dias({ serie }: { serie: { dia: Date; total: number }[] }) {
  const max = Math.max(1, ...serie.map((d) => d.total));
  return (
    <div role="img" aria-label={`Cadastros por dia nas últimas duas semanas: ${serie.map((d) => d.total).join(", ")}`} className="flex items-end gap-1 h-16">
      {serie.map((d, i) => (
        <div key={i} title={`${d.dia.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}: ${d.total}`} className="flex-1 h-full flex items-end">
          <div className={`w-full rounded-t ${i === serie.length - 1 ? "bg-emerald-400" : d.total ? "bg-emerald-400/45" : "bg-white/10"}`} style={{ height: d.total ? `${Math.max(10, (d.total / max) * 100)}%` : "3px" }} />
        </div>
      ))}
    </div>
  );
}

export function Meta({ feito, meta, texto }: { feito: number; meta: number; texto: string }) {
  if (!meta) return null;
  const pct = Math.min(100, Math.round((feito / meta) * 100));
  return (
    <div>
      <div className="h-2.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-emerald-400" style={{ width: `${pct}%` }} /></div>
      <p className="text-sm text-white/60 mt-2"><b className="text-white">{pct}%</b> {texto} de {n(meta)}{feito < meta ? ` · faltam ${n(meta - feito)}` : " · meta batida!"}</p>
    </div>
  );
}

export function Carregando() {
  return (
    <div className="animate-pulse space-y-4" aria-label="Carregando">
      <div className="h-8 w-56 bg-white/5 rounded-xl" />
      <div className="h-44 bg-white/5 rounded-2xl" />
      <div className="grid lg:grid-cols-2 gap-4"><div className="h-56 bg-white/5 rounded-2xl" /><div className="h-56 bg-white/5 rounded-2xl" /></div>
    </div>
  );
}

export function Falhou() {
  return (
    <Bloco>
      <p className="text-white font-medium">Não foi possível carregar os dados.</p>
      <button onClick={() => window.location.reload()} className="mt-2 text-sm text-emerald-300">Tentar de novo</button>
    </Bloco>
  );
}

export const saudacao = () => { const h = new Date().getHours(); return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; };
