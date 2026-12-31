"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Volume2 } from "lucide-react";
import guia from "@/lib/guia.json";
import gravados from "@/lib/guia-audios.json";

type Fala = keyof typeof guia.falas;
const audios = gravados as Record<string, string>;
const quadro = (alvo: string) => (alvo ? document.querySelector<HTMLElement>(`[data-guia="${alvo}"]`) : null);

/** "Me explique esta tela": marca cada quadro e explica com voz gravada e legenda. */
export function Guia({ roteiro }: { roteiro: keyof typeof guia.roteiros }) {
  const [fala, setFala] = useState<Fala | null>(null);
  const [pausado, setPausado] = useState(false);
  const som = useRef<HTMLAudioElement | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const marcado = useRef<HTMLElement | null>(null);
  const fila = useRef<Fala[]>([]);

  function limpar() {
    clearTimeout(espera.current);
    if (som.current) { som.current.onended = som.current.onerror = null; som.current.pause(); }
    if (marcado.current) marcado.current.style.outline = "";
    marcado.current = null;
  }
  useEffect(() => limpar, []);
  // Espaço no fim da página: sem ele a legenda cobriria os últimos quadros
  const aberto = !!fala;
  useEffect(() => {
    const m = document.querySelector("main");
    if (!aberto || !m) return;
    const antes = m.style.paddingBottom;
    m.style.paddingBottom = "70vh";
    return () => { m.style.paddingBottom = antes; };
  }, [aberto]);

  function encerrar() { limpar(); fila.current = []; setFala(null); setPausado(false); }

  function lerSemVoz(id: Fala) {
    clearTimeout(espera.current);
    espera.current = setTimeout(proxima, 2000 + guia.falas[id].texto.length * 60);
  }

  function tocar(id: Fala) {
    const versao = audios[id];
    if (!versao) return lerSemVoz(id);
    const s = (som.current ??= new Audio());
    s.onended = () => { espera.current = setTimeout(proxima, 450); };
    s.onerror = () => lerSemVoz(id); // sem internet: segue só com a legenda
    s.src = `/guia/${id}.mp3?v=${versao}`;
    s.play().catch((e: Error) => { if (e.name === "NotAllowedError") lerSemVoz(id); });
  }

  function proxima() {
    limpar();
    const id = fila.current.shift();
    if (!id) return encerrar();
    const e = quadro(guia.falas[id].alvo);
    if (e) {
      e.style.outline = "3px solid #34d399"; e.style.outlineOffset = "3px"; e.style.scrollMarginTop = "88px";
      e.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      marcado.current = e;
    }
    setFala(id); setPausado(false);
    tocar(id);
  }

  function comecar() {
    // Só fala do que está na tela desta pessoa
    fila.current = (guia.roteiros[roteiro] as Fala[]).filter((id) => !guia.falas[id].alvo || quadro(guia.falas[id].alvo));
    proxima();
  }

  function alternar() {
    if (!fala) return;
    if (pausado) { setPausado(false); if (audios[fala] && som.current?.src) som.current.play().catch(() => lerSemVoz(fala)); else lerSemVoz(fala); }
    else { setPausado(true); clearTimeout(espera.current); som.current?.pause(); }
  }

  return (
    <>
      <button onClick={comecar} disabled={!!fala} className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-white/8 border border-white/12 text-sm font-semibold disabled:opacity-50">
        <Volume2 size={17} className="text-emerald-300" /> Me explique esta tela
      </button>
      {fala && createPortal(
        <div role="dialog" aria-label="Explicação da tela" className="fixed inset-x-3 bottom-24 lg:bottom-6 z-[80] mx-auto max-w-xl rounded-2xl border border-emerald-400/60 bg-[#052e23] p-4 text-white shadow-2xl">
          <p aria-live="polite" className="text-base leading-relaxed">{guia.falas[fala].texto}</p>
          <div className="flex gap-2 mt-3 text-sm font-semibold">
            <button onClick={alternar} className="h-11 px-4 rounded-xl bg-white/15">{pausado ? "Continuar" : "Pausar"}</button>
            <button onClick={proxima} className="h-11 px-4 rounded-xl bg-white/15">Próximo</button>
            <button onClick={encerrar} className="h-11 px-4 rounded-xl text-white/75">Encerrar</button>
          </div>
        </div>, document.body)}
    </>
  );
}
