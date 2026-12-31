"use client";

import { Disputa, SEM_CANDIDATO, votoNosso } from "@/lib/pesquisa";

export type Grau = "forte" | "medio" | "indeciso" | "fraco";
export const GRAUS: { id: Grau; nome: string; ajuda: string; marcado: string }[] = [
  { id: "forte", nome: "Forte", ajuda: "Voto certo", marcado: "bg-emerald-500 border-emerald-400 text-white" },
  { id: "medio", nome: "Médio", ajuda: "Simpatiza", marcado: "bg-blue-500 border-blue-400 text-white" },
  { id: "indeciso", nome: "Indeciso", ajuda: "Dá para ganhar", marcado: "bg-amber-500 border-amber-400 text-black" },
  { id: "fraco", nome: "Fraco", ajuda: "Difícil", marcado: "bg-red-500 border-red-400 text-white" },
];

interface Props {
  disputas: Disputa[];
  votos: Record<string, string>;
  grau: Grau | "";
  onChange: (votos: Record<string, string>, grau: Grau | "") => void;
}

const botao = "px-4 rounded-2xl border text-sm font-semibold transition-all active:scale-95";
const solto = "bg-white/5 border-white/10 text-white/75";

export function PesquisaVotos({ disputas, votos, grau, onChange }: Props) {
  function marcar(d: Disputa, voto: string) {
    const novos = { ...votos };
    if (novos[d.cargo] === voto) delete novos[d.cargo]; else novos[d.cargo] = voto;
    // O voto no nosso cargo já sugere o apoio: um toque a menos. Dá para trocar embaixo.
    let g = grau;
    if (d.nossa && novos[d.cargo] && voto !== "nao_disse") {
      g = votoNosso(d, voto) ? "forte" : voto === "indeciso" ? "indeciso" : "fraco";
    }
    onChange(novos, g);
  }

  const nosso = disputas.find((d) => d.nossa)?.opcoes.find((o) => o.nosso)?.nome || "nosso candidato";

  return (
    <div className="space-y-6">
      {disputas.map((d) => {
        // Retirado só aparece se já era o voto da pessoa
        const opcoes = d.opcoes.filter((o) => !o.retirado || votos[d.cargo] === o.id);
        const muitos = opcoes.length > 8;
        const visiveis = muitos ? opcoes.filter((o) => o.nosso) : opcoes;
        return (
          <fieldset key={d.cargo}>
            <legend className="text-sm font-semibold text-white/80 mb-2.5">Para {d.nome.toLowerCase()}, vai votar em quem?</legend>
            <div className="flex flex-wrap gap-2">
              {visiveis.map((o) => {
                const on = o.nosso ? votoNosso(d, votos[d.cargo]) : votos[d.cargo] === o.id;
                return (
                  <button key={o.id} type="button" aria-pressed={on} onClick={() => marcar(d, on ? votos[d.cargo] : o.id)}
                    className={`${botao} ${on ? "bg-emerald-500 border-emerald-400 text-white" : solto}`}>
                    {o.nome}{o.partido ? <span className="font-normal opacity-60"> {o.partido}</span> : null}
                  </button>
                );
              })}
              {Object.entries(SEM_CANDIDATO).map(([id, nome]) => (
                <button key={id} type="button" aria-pressed={votos[d.cargo] === id} onClick={() => marcar(d, id)}
                  className={`${botao} ${votos[d.cargo] === id ? "bg-white border-white text-black" : solto}`}>
                  {nome}
                </button>
              ))}
            </div>
            {muitos && (
              <select aria-label={`Outro candidato a ${d.nome}`} style={{ colorScheme: "dark" }}
                value={visiveis.some((o) => o.id === votos[d.cargo]) || SEM_CANDIDATO[votos[d.cargo]] ? "" : votos[d.cargo] || ""}
                onChange={(e) => e.target.value && marcar(d, e.target.value)}
                className="mt-2 w-full h-12 rounded-2xl bg-zinc-900 border border-white/10 px-4 text-white">
                <option value="">Outro candidato...</option>
                {opcoes.filter((o) => !o.nosso).map((o) => <option key={o.id} value={o.id}>{o.nome} {o.partido}</option>)}
              </select>
            )}
          </fieldset>
        );
      })}
      <fieldset>
        <legend className="text-sm font-semibold text-white/80 mb-2.5">Apoio a {nosso} *</legend>
        <div className="grid grid-cols-4 gap-2">
          {GRAUS.map((g) => (
            <button key={g.id} type="button" data-testid={`grau-${g.id}`} aria-pressed={grau === g.id} onClick={() => onChange(votos, g.id)}
              className={`py-2 rounded-2xl border transition-all active:scale-95 ${grau === g.id ? g.marcado : solto}`}>
              <span className="block text-sm font-semibold">{g.nome}</span>
              <span className="block text-[11px] leading-tight opacity-75">{g.ajuda}</span>
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
