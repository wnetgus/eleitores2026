"use client";

import { useMemo, useState } from "react";
import { FileSpreadsheet, FileText } from "lucide-react";
import toast from "react-hot-toast";
import { useCampanha } from "@/hooks/useCampanha";
import { comFuncao } from "@/lib/cargos";
import { montarLugares, nomesLugar } from "@/lib/lugares";
import { montarEquipe } from "@/lib/painel";
import { isAssessor, isAssessorExecutivo, isCoordenador, isPolitico } from "@/lib/permissions";
import { montarRelatorio, Periodo, PERIODOS } from "@/lib/relatorio/dados";
import { ALT, baixarPDF, desenhar, LARG } from "@/lib/relatorio/folhas";
import { baixarPlanilha } from "@/lib/relatorio/planilha";
import { AppUser } from "@/types";
import { Button } from "@/components/ui/Button";
import { Carregando, Falhou } from "./pecas";

const ANCORA = { left: "start", center: "middle", right: "end" } as const;
const campo = "h-12 w-full rounded-xl bg-zinc-900 border border-white/10 px-3 text-white";

export function RelatorioCampanha({ eu }: { eu: AppUser }) {
  const { eleitores, equipe, candidatos, carregando, erro } = useCampanha();
  const [escopo, setEscopo] = useState("");
  const [periodo, setPeriodo] = useState<Periodo>(30);
  const [baixando, setBaixando] = useState("");
  const [grande, setGrande] = useState(false);
  const dados = useMemo(() => (carregando || erro ? null : montarRelatorio({ eu, eleitores, equipe, candidatos, escopo, periodo })), [carregando, erro, eu, eleitores, equipe, candidatos, escopo, periodo]);
  const folhas = useMemo(() => (dados ? desenhar(dados) : []), [dados]);
  const lugares = useMemo(() => montarLugares(eu, eleitores, equipe, montarEquipe(eleitores, equipe)).filter((l) => l.total), [eu, eleitores, equipe]);
  if (erro) return <Falhou />;
  if (!dados) return <Carregando />;

  const direcao = isPolitico(eu) || isAssessorExecutivo(eu), nomes = nomesLugar(eu);
  const de = (role: string) => equipe.filter((u) => u.role === role && u.ativo !== false).sort((a, b) => a.nome.localeCompare(b.nome));
  async function baixar(tipo: string, fazer: () => Promise<void>) {
    setBaixando(tipo);
    try { await fazer(); toast.success(tipo === "pdf" ? "PDF pronto" : "Planilha pronta"); } catch (e) { console.error(e); toast.error("Não foi possível gerar. Tente de novo."); } finally { setBaixando(""); }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-in" data-testid="pagina-relatorios">
      <header><h1 className="text-2xl font-bold">Relatórios</h1><p className="text-sm text-white/55 mt-0.5">Escolha o que quer ver. O que aparece aqui é o que sai no papel.</p></header>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-sm text-white/70 space-y-1.5"><span>O que mostrar</span>
          <select value={escopo} onChange={(e) => setEscopo(e.target.value)} className={campo} style={{ colorScheme: "dark" }}>
            <option value="">{direcao ? "Toda a campanha" : "Toda a minha equipe"}</option>
            {lugares.length > 1 && <optgroup label={`Um ${nomes.um}`.replace("Um cidade", "Uma cidade")}>{lugares.map((l) => <option key={l.nome} value={`l:${l.nome}`}>{l.nome}</option>)}</optgroup>}
            {direcao && de("assessor").length > 0 && <optgroup label="A equipe de um assessor">{de("assessor").map((u) => <option key={u.uid} value={`p:${u.uid}`}>{comFuncao(u)}</option>)}</optgroup>}
            {(direcao || isAssessor(eu)) && !isCoordenador(eu) && de("coordenador").length > 0 && <optgroup label="A equipe de um coordenador">{de("coordenador").map((u) => <option key={u.uid} value={`p:${u.uid}`}>{comFuncao(u)}{u.bairro ? ` · ${u.bairro}` : ""}</option>)}</optgroup>}
          </select>
        </label>
        <label className="text-sm text-white/70 space-y-1.5"><span>Período</span>
          <select value={periodo} onChange={(e) => setPeriodo(Number(e.target.value) as Periodo)} className={campo} style={{ colorScheme: "dark" }}>
            {([7, 30, 0] as Periodo[]).map((p) => <option key={p} value={p}>{PERIODOS[p]}</option>)}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button data-testid="btn-exportar-pdf" className="h-12" loading={baixando === "pdf"} disabled={!!baixando} onClick={() => baixar("pdf", () => baixarPDF(dados))}><FileText size={18} /> Baixar PDF</Button>
        <Button data-testid="btn-exportar-xlsx" variant="secondary" className="h-12" loading={baixando === "xlsx"} disabled={!!baixando} onClick={() => baixar("xlsx", () => baixarPlanilha(dados))}><FileSpreadsheet size={18} /> Baixar planilha</Button>
      </div>
      <p className="sm:hidden text-xs text-white/55 text-center">Toque na folha para {grande ? "diminuir" : "aumentar"}</p>
      <div className="overflow-x-auto rounded-xl" onClick={() => setGrande(!grande)}>
        <div className={`space-y-4 ${grande ? "w-[210%] sm:w-full" : "w-full"}`}>
          {folhas.map((folha, i) => (
            <svg key={i} data-testid="folha" role="img" aria-label={`Folha ${i + 1} do relatório`} viewBox={`0 0 ${LARG} ${ALT}`} className="block w-full bg-white rounded-md shadow-2xl" fontFamily="Helvetica, Arial, sans-serif">
              {folha.map((s, k) => s.t === "ret"
                ? <rect key={k} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r} fill={s.cor} />
                : <text key={k} x={s.x} y={s.y} fontSize={s.pt * 0.3528} fontWeight={s.b ? 700 : 400} fill={s.cor} textAnchor={ANCORA[s.al || "left"]}>{s.s}</text>)}
            </svg>
          ))}
        </div>
      </div>
    </div>
  );
}
