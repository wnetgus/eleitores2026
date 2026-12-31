"use client";

import { useMemo, useState } from "react";
import { doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { MessageCircle, Pencil } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useCampanha } from "@/hooks/useCampanha";
import { useMetaLugares, useMetas } from "@/hooks/useMetas";
import { funcaoDe, logoAbaixo } from "@/lib/cargos";
import { db } from "@/lib/firebase";
import { idMetaLugar, Lugar, montarLugares, nomesLugar } from "@/lib/lugares";
import { montarEquipe } from "@/lib/painel";
import { isAssessorExecutivo, isCoordenador, isPolitico } from "@/lib/permissions";
import { AppUser } from "@/types";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { MensagemRapida } from "./MensagemRapida";
import { Bloco, Carregando, Falhou, Meta, n, Nome } from "./pecas";

interface Edicao { titulo: string; ajuda: string; valor: number; salvar: (v: number) => Promise<unknown> }

function Editar({ e, onClose }: { e: Edicao; onClose: () => void }) {
  const [v, setV] = useState(e.valor ? String(e.valor) : "");
  const [salvando, setSalvando] = useState(false);
  async function salvar() {
    const num = parseInt(v.replace(/\D/g, ""), 10);
    if (!num) { toast.error("Informe um número"); return; }
    setSalvando(true);
    try { await e.salvar(num); toast.success("Meta salva"); onClose(); } catch { toast.error("Não foi possível salvar"); } finally { setSalvando(false); }
  }
  return (
    <Modal open onClose={onClose} title={e.titulo} size="sm">
      <p className="text-sm text-white/65 mb-4">{e.ajuda}</p>
      <Input inputMode="numeric" aria-label="Meta" value={v} onChange={(x) => setV(x.target.value)} placeholder="Ex.: 100" autoFocus />
      <Button className="w-full h-12 mt-4" loading={salvando} onClick={salvar}>Salvar meta</Button>
    </Modal>
  );
}

const Mudar = ({ onClick, texto = "Mudar" }: { onClick: () => void; texto?: string }) => <button onClick={onClick} className="flex items-center gap-1.5 text-sm font-medium text-emerald-300 whitespace-nowrap"><Pencil size={14} /> {texto}</button>;

export function MetasCampanha({ eu }: { eu: AppUser }) {
  const { eleitores, equipe, carregando, erro } = useCampanha();
  const { atualizar } = useAuth();
  const [editar, setEditar] = useState<Edicao | null>(null);
  const [falar, setFalar] = useState("");
  const coord = isCoordenador(eu), politico = isPolitico(eu), direcao = politico || isAssessorExecutivo(eu);
  const time = useMemo(() => montarEquipe(eleitores, equipe), [eleitores, equipe]);
  const lugares = useMemo(() => (coord ? [] : montarLugares(eu, eleitores, equipe, time)), [coord, eu, eleitores, equipe, time]);
  const metas = useMetaLugares(eu, lugares);
  const individuais = useMetas(eu);
  if (carregando) return <Carregando />;
  if (erro) return <Falhou />;

  const nomes = nomesLugar(eu), campanhaId = eu.campanhaId || "";
  const fortes = eleitores.filter((e) => e.grauApoio === "forte").length;
  const feito = (x: { l: Lugar; meta: number }) => (x.meta ? x.l.forte / x.meta : 1);
  const somaMetas = metas.reduce((s, x) => s + x.meta, 0);
  const media = somaMetas ? metas.reduce((s, x) => s + (x.meta ? x.l.forte : 0), 0) / somaMetas : 0;
  const abaixo = logoAbaixo(eu, equipe);
  const contato = (l: Lugar) => [...l.assessores, ...l.coordenadores.map((c) => c.u)].find((u) => abaixo.some((a) => a.uid === u.uid)) || (politico ? abaixo[0] : undefined);
  const editarLugar = (l: Lugar, meta: number) => setEditar({
    titulo: `Meta: ${l.nome}`, ajuda: "Quantos votos fortes conquistar aqui até a eleição.", valor: meta,
    salvar: (v) => setDoc(doc(db, "metas", idMetaLugar(campanhaId, l.nome)), { tipo: "lugar", lugar: l.nome, gabineteId: campanhaId, campanhaId, meta: v, atualizadoEm: serverTimestamp() }, { merge: true }),
  });

  if (coord) {
    const padrao = eu.metaPadraoEquipe || 0;
    const metaDe = (uid: string) => individuais.find((d) => d.colaboradorId === uid);
    return (
      <div className="max-w-3xl mx-auto space-y-4 animate-in" data-testid="pagina-metas">
        <header><h1 className="text-2xl font-bold">Metas</h1><p className="text-sm text-white/55 mt-0.5">Quantos eleitores cada militante deve cadastrar</p></header>
        <Bloco titulo="Meta de cada militante" acao={<Mudar texto={padrao ? "Mudar" : "Definir"} onClick={() => setEditar({ titulo: "Meta de cada militante", ajuda: "Vale para todos os seus militantes.", valor: padrao, salvar: async (v) => { await updateDoc(doc(db, "usuarios", eu.uid), { metaPadraoEquipe: v }); atualizar({ metaPadraoEquipe: v }); } })} />}>
          {padrao ? <p className="text-3xl font-bold tabular-nums">{n(padrao)} <span className="text-base font-normal text-white/60">cadastros por militante</span></p> : <p className="text-sm text-white/60">Ainda não há meta. Toque em Definir para dar um número à equipe.</p>}
        </Bloco>
        <Bloco titulo="Seus militantes">
          <ul className="divide-y divide-white/8 -my-4">
            {time.militantes.map((m) => {
              const d = metaDe(m.u.uid), meta = d?.meta || padrao;
              return (
                <li key={m.u.uid} className="py-4">
                  <div className="flex items-center justify-between gap-3 mb-2 text-sm font-medium"><Nome nome={m.u.nome} funcao="Militante" />
                    <Mudar onClick={() => setEditar({ titulo: `Meta de ${m.u.nome}`, ajuda: "Uma meta só para esta pessoa.", valor: meta, salvar: (v) => setDoc(doc(db, "metas", d?.id || `${campanhaId}_militante_${m.u.uid}`), { colaboradorId: m.u.uid, colaboradorNome: m.u.nome, coordenadorId: eu.uid, gabineteId: campanhaId, campanhaId, meta: v }, { merge: true }) })} /></div>
                  {meta ? <Meta feito={m.total} meta={meta} texto="da meta" /> : <p className="text-sm text-white/55">{n(m.total)} cadastros · sem meta</p>}
                </li>
              );
            })}
            {!time.militantes.length && <li className="py-4 text-sm text-white/60">Você ainda não tem militantes.</li>}
          </ul>
        </Bloco>
        {editar && <Editar e={editar} onClose={() => setEditar(null)} />}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-in" data-testid="pagina-metas">
      <header><h1 className="text-2xl font-bold">Metas</h1><p className="text-sm text-white/55 mt-0.5">A meta conta só voto forte, para ninguém se iludir</p></header>
      {direcao && (
        <Bloco titulo="Meta da campanha" className="border-emerald-500/25!" acao={<Mudar texto={eu.metaEleitoral ? "Mudar" : "Definir"} onClick={() => setEditar({ titulo: "Meta da campanha", ajuda: "Quantos votos a campanha precisa conquistar.", valor: eu.metaEleitoral || 0, salvar: async (v) => { await updateDoc(doc(db, "campanhas", campanhaId), { metaEleitoral: v }); atualizar({ metaEleitoral: v }); } })} />}>
          {eu.metaEleitoral ? <><p className="text-4xl font-bold tabular-nums mb-4">{n(fortes)} <span className="text-lg font-normal text-white/60">de {n(eu.metaEleitoral)} votos</span></p><Meta feito={fortes} meta={eu.metaEleitoral} texto="da meta" /></>
            : <p className="text-sm text-white/60">Defina quantos votos a campanha precisa. O sistema já divide entre os {nomes.varios}.</p>}
        </Bloco>
      )}
      <Bloco titulo={`Meta por ${nomes.um}`}>
        {metas.some((x) => x.sugerida && x.meta) && <p className="text-xs text-white/55 -mt-2 mb-4">{politico ? "Divisão automática, pelo tamanho de cada bairro. Seus assessores podem ajustar.".replace("bairro", nomes.um) : "Os números sem ajuste são uma divisão automática. Mude o que precisar."}</p>}
        <ul className="divide-y divide-white/8 -my-4">
          {[...metas].sort((a, b) => feito(a) - feito(b)).map(({ l, meta }) => {
            const atrasado = meta > 0 && l.forte / meta < media * 0.85, quem = contato(l), c = l.coordenadores[0]?.u;
            return (
              <li key={l.nome} data-testid="meta-bairro" className="py-4">
                <div className="flex items-start justify-between gap-3 mb-2.5">
                  <div className="min-w-0"><p className="font-medium">{l.nome}{atrasado && <span className="ml-2 text-xs font-semibold text-red-300 whitespace-nowrap">Atrás dos outros</span>}</p>
                    <p className="text-xs text-white/60 mt-0.5">{c ? <Nome nome={c.nome} funcao="Coordenador" /> : "Sem coordenador"}</p></div>
                  {!politico && <Mudar texto={meta ? "Mudar" : "Definir"} onClick={() => editarLugar(l, meta)} />}
                </div>
                {meta ? <Meta feito={l.forte} meta={meta} texto={`(${n(l.forte)} votos)`} /> : <p className="text-sm text-white/55">{n(l.forte)} votos fortes · sem meta</p>}
                {atrasado && quem && <button onClick={() => setFalar(quem.uid)} className="flex items-center gap-1.5 mt-2.5 text-sm font-medium text-emerald-300 text-left"><MessageCircle size={15} className="shrink-0" /> Falar com {quem.nome}, {funcaoDe(quem).toLowerCase()}</button>}
              </li>
            );
          })}
          {!metas.length && <li className="py-4 text-sm text-white/60">Os {nomes.varios} aparecem aqui conforme os militantes cadastram.</li>}
        </ul>
      </Bloco>
      {editar && <Editar e={editar} onClose={() => setEditar(null)} />}
      {falar && <MensagemRapida eu={eu} time={time} equipe={equipe} para={falar} onClose={() => setFalar("")} />}
    </div>
  );
}
