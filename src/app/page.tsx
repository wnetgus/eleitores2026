"use client";

import { useEffect, useState } from "react";
import Image, { StaticImageData } from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Mail, Menu, MessageCircle, Shield, WifiOff, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import assessorCel from "@/assets/inicio/assessor-cel.webp";
import bairrosCel from "@/assets/inicio/bairros-cel.webp";
import bairrosPc from "@/assets/inicio/bairros-pc.webp";
import cadastroCel from "@/assets/inicio/cadastro-cel.webp";
import coordenadorCel from "@/assets/inicio/coordenador-cel.webp";
import folha from "@/assets/inicio/folha.webp";
import militanteCel from "@/assets/inicio/militante-cel.webp";
import painelCel from "@/assets/inicio/painel-cel.webp";
import painelPc from "@/assets/inicio/painel-pc.webp";

// As fotos são telas reais com dados fictícios. Para refazer: scripts/teste/fotos-inicio.mjs

const LINKS = [["Equipe", "equipe"], ["Bairros", "bairros"], ["Na rua", "rua"], ["Relatórios", "relatorios"], ["Contato", "contato"]] as const;

const CARGOS: { nome: string; total: number; ve: string; texto: string; foto: StaticImageData }[] = [
  { nome: "Prefeito ou vereador", total: 320, ve: "a campanha inteira", texto: "Abre o painel e já sabe como está a campanha: quanto cresceu, quem está trabalhando e o que precisa de atenção.", foto: painelCel },
  { nome: "Assessor", total: 142, ve: "os bairros dele", texto: "Acompanha seus coordenadores, aprova militantes novos e resolve os pedidos que chegam de cima.", foto: assessorCel },
  { nome: "Coordenador", total: 61, ve: "o bairro dele", texto: "Vê na hora quem está cadastrando e quem parou. Fala com cada militante com um toque.", foto: coordenadorCel },
  { nome: "Militante", total: 28, ve: "só quem cadastrou", texto: "Um botão grande para cadastrar, a meta dele e a lista de quem vale visitar de novo.", foto: militanteCel },
];

const WHATS = "https://wa.me/5587996666667", EMAIL = "wnetgus@gmail.com";
const area = "mx-auto w-full max-w-6xl px-5 md:px-8";
const h2 = "text-[2rem] md:text-5xl font-bold leading-[1.08] tracking-tight text-balance";

function Celular({ foto, alt, className = "", sizes = "280px" }: { foto: StaticImageData; alt: string; className?: string; sizes?: string }) {
  return (
    <div className={`rounded-[2.2rem] bg-zinc-800 p-[7px] shadow-2xl shadow-black/50 ring-1 ring-white/15 ${className}`}>
      <Image src={foto} alt={alt} sizes={sizes} className="w-full h-auto rounded-[1.8rem]" />
    </div>
  );
}

function Marca() {
  return <Link href="/" className="flex items-center gap-2.5 font-bold text-lg text-white"><span className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center"><Shield size={18} aria-hidden /></span>Eleitores 2026</Link>;
}

export default function PaginaInicial() {
  const { user } = useAuth();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [rolou, setRolou] = useState(false);
  const [cargo, setCargo] = useState(3);

  useEffect(() => { if (user) router.push("/dashboard"); }, [user, router]);
  useEffect(() => {
    const ver = () => setRolou(window.scrollY > 24);
    ver();
    window.addEventListener("scroll", ver, { passive: true });
    return () => window.removeEventListener("scroll", ver);
  }, []);
  useEffect(() => {
    if (!menu) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", tecla);
    return () => { document.body.style.overflow = antes; window.removeEventListener("keydown", tecla); };
  }, [menu]);

  const atual = CARGOS[cargo];

  return (
    <div className="bg-[#0a0a0f] text-white">
      <header className={`fixed inset-x-0 top-0 z-50 transition-colors ${menu ? "bg-[#0a0a0f]" : rolou ? "bg-[#053b2d] shadow-lg shadow-black/20" : ""}`}>
        <div className={`${area} h-16 flex items-center justify-between gap-6`}>
          <Marca />
          <nav aria-label="Seções" className="hidden md:flex items-center gap-7 text-[15px] text-white/80">
            {LINKS.map(([nome, id]) => <a key={id} href={`#${id}`} className="py-2 hover:text-white">{nome}</a>)}
          </nav>
          <Link href="/login" className="hidden md:inline-flex items-center h-11 px-5 rounded-xl bg-white text-emerald-950 font-semibold hover:bg-emerald-50">Entrar</Link>
          <button type="button" aria-expanded={menu} aria-controls="menu-celular" aria-label={menu ? "Fechar menu" : "Abrir menu"} onClick={() => setMenu(!menu)} className="md:hidden w-11 h-11 -mr-2 flex items-center justify-center rounded-xl">
            {menu ? <X size={26} /> : <Menu size={26} />}
          </button>
        </div>
        {menu && (
          <div id="menu-celular" className="md:hidden h-[calc(100dvh-4rem)] overflow-y-auto bg-[#0a0a0f] px-5 pb-8 flex flex-col">
            <nav aria-label="Menu" className="divide-y divide-white/10">
              {LINKS.map(([nome, id]) => <a key={id} href={`#${id}`} onClick={() => setMenu(false)} className="flex items-center justify-between py-4 text-xl font-medium text-white">{nome}<ArrowRight size={18} className="text-emerald-400" aria-hidden /></a>)}
            </nav>
            <div className="mt-8 grid gap-3">
              <Link href="/login" className="h-14 rounded-2xl bg-emerald-600 flex items-center justify-center text-lg font-semibold">Entrar na plataforma</Link>
              <a href={WHATS} target="_blank" rel="noopener noreferrer" className="h-14 rounded-2xl border border-white/20 flex items-center justify-center text-lg font-medium">Pedir demonstração</a>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Abertura: a campanha na tela */}
        <section className="bg-[linear-gradient(#064e3b_0_78%,#0a0a0f_78%)] pt-28 md:pt-36">
          <div className={area}>
            <h1 className="max-w-4xl text-[2.6rem] md:text-7xl font-bold leading-[1.04] tracking-tight text-balance">Saiba onde estão seus votos, bairro por bairro</h1>
            <p className="mt-5 max-w-xl text-lg md:text-xl leading-relaxed text-emerald-50/85">Sua equipe cadastra na rua. Você acompanha tudo na hora, do celular ou do computador.</p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Link href="/login" className="h-14 px-7 rounded-2xl bg-white text-emerald-950 text-lg font-semibold flex items-center justify-center gap-2 hover:bg-emerald-50">Entrar na plataforma <ArrowRight size={20} aria-hidden /></Link>
              <a href="#contato" className="h-14 px-7 rounded-2xl border border-white/35 text-lg font-medium flex items-center justify-center hover:bg-white/10">Pedir demonstração</a>
            </div>
            <div className="relative mt-12 md:mt-16 pb-10 md:pr-20">
              <div className="hidden md:block rounded-2xl bg-zinc-800 p-2 shadow-2xl shadow-black/60 ring-1 ring-white/15">
                <Image src={painelPc} alt="Painel da campanha no computador: 320 eleitores, equipe, pesquisa e bairros" preload sizes="(min-width: 1152px) 1010px, 90vw" className="w-full h-auto rounded-xl" />
              </div>
              <Celular foto={painelCel} alt="O mesmo painel no celular" sizes="(min-width: 768px) 230px, 300px" className="mx-auto w-[300px] md:absolute md:bottom-0 md:right-0 md:w-[230px]" />
            </div>
            <p className="pb-14 text-sm text-white/60">Telas reais da plataforma, com pessoas e números fictícios.</p>
          </div>
        </section>

        {/* Equipe: cada um vê a sua parte */}
        <section id="equipe" className="scroll-mt-16 py-16 md:py-24">
          <div className={area}>
            <h2 className={`${h2} max-w-2xl`}>Cada pessoa vê só a parte dela</h2>
            <p className="mt-4 max-w-xl text-lg text-white/70">Da liderança à rua, na mesma campanha. Toque em um cargo para ver a tela dele.</p>
            <div className="mt-10 grid md:grid-cols-[1fr_300px] gap-10 md:gap-16 items-center">
              <div className="grid gap-2">
                {CARGOS.map((c, i) => (
                  <div key={c.nome}>
                  <button type="button" aria-pressed={i === cargo} onClick={() => setCargo(i)} className={`w-full text-left rounded-2xl px-5 py-4 transition-colors ${i === cargo ? "bg-emerald-900/60" : "hover:bg-white/5"}`}>
                    <span className="flex items-baseline justify-between gap-4">
                      <span className={`text-lg md:text-2xl font-semibold ${i === cargo ? "text-white" : "text-white/75"}`}>{c.nome}</span>
                      <span className="text-sm text-white/65 whitespace-nowrap"><b className="text-lg md:text-xl text-white tabular-nums">{c.total}</b> eleitores</span>
                    </span>
                    <span className="mt-3 block h-2 rounded-full bg-white/10" aria-hidden><span className="block h-2 rounded-full bg-emerald-500" style={{ width: `${(c.total / 320) * 100}%` }} /></span>
                    <span className="mt-2 block text-[15px] text-white/70">Vê {c.ve}</span>
                    {i === cargo && <span className="mt-3 block text-base leading-relaxed text-white/90">{c.texto}</span>}
                  </button>
                  {i === cargo && <Celular foto={c.foto} alt={`Tela de ${c.nome.toLowerCase()} no celular`} className="md:hidden mx-auto my-6 w-[280px]" />}
                  </div>
                ))}
              </div>
              <div className="hidden md:block w-[300px]">
                <Celular key={cargo} foto={atual.foto} alt={`Tela de ${atual.nome.toLowerCase()} no celular`} sizes="300px" />
              </div>
            </div>
          </div>
        </section>

        {/* Bairros */}
        <section id="bairros" className="scroll-mt-16 bg-emerald-50 text-emerald-950 py-16 md:py-24">
          <div className={`${area} grid lg:grid-cols-[5fr_7fr] gap-10 lg:gap-14 items-center`}>
            <div>
              <h2 className={h2}>O bairro que precisa de você vem primeiro</h2>
              <p className="mt-5 text-lg leading-relaxed text-emerald-950/80">Cada bairro mostra o voto forte, os indecisos e quem coordena. Bateu o olho, já sabe onde marcar a próxima visita.</p>
              <ul className="mt-7 grid gap-3 text-lg">
                {[["bg-emerald-600", "Voto forte"], ["bg-sky-500", "Apoio médio"], ["bg-amber-500", "Indeciso, ainda dá para ganhar"], ["bg-red-500", "Voto fraco"]].map(([cor, t]) => <li key={t} className="flex items-center gap-3"><span className={`w-8 h-3 rounded-full ${cor}`} aria-hidden />{t}</li>)}
              </ul>
            </div>
            <Celular foto={bairrosCel} alt="Tela Bairros no celular: a situação de cada bairro, do mais fraco ao mais forte" className="md:hidden mx-auto w-[280px]" />
            <div className="hidden md:block rounded-2xl bg-zinc-800 p-2 shadow-2xl shadow-emerald-950/30">
              <Image src={bairrosPc} alt="Tela Bairros: a situação de cada bairro, do mais fraco ao mais forte" sizes="(min-width: 1024px) 620px, 92vw" className="w-full h-auto rounded-xl" />
            </div>
          </div>
        </section>

        {/* Na rua */}
        <section id="rua" className="scroll-mt-16 py-16 md:py-24 overflow-hidden">
          <div className={`${area} grid md:grid-cols-2 gap-12 items-center`}>
            <div className="order-2 md:order-1 flex justify-center">
              <Celular foto={cadastroCel} alt="Cadastro de eleitor no celular" className="w-[280px]" />
            </div>
            <div className="order-1 md:order-2">
              <h2 className={h2}>Cadastrar leva menos que uma conversa</h2>
              <p className="mt-5 text-lg leading-relaxed text-white/75">Nome, bairro e em quem a pessoa vota. As respostas já aparecem prontas: é só tocar.</p>
              <div className="mt-7 flex gap-4 rounded-2xl bg-amber-400 text-zinc-950 p-5">
                <WifiOff size={28} className="shrink-0" aria-hidden />
                <p className="text-lg leading-snug"><b>Sem internet? Continua funcionando.</b> O cadastro fica no celular e segue sozinho quando o sinal voltar.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Relatórios */}
        <section id="relatorios" className="scroll-mt-16 bg-emerald-900 pt-16 md:pt-24 overflow-hidden">
          <div className={`${area} grid md:grid-cols-[5fr_6fr] gap-10 md:gap-16`}>
            <div className="md:pb-24 md:self-center">
              <h2 className={h2}>O relatório que já aponta o problema</h2>
              <p className="mt-5 text-lg leading-relaxed text-emerald-50/85">Escolha a campanha toda, um bairro ou uma equipe. Sai pronto para imprimir, com o que precisa de atenção logo no começo.</p>
              <p className="mt-4 text-lg leading-relaxed text-emerald-50/85">Prefere trabalhar os números? Baixe também em planilha.</p>
            </div>
            <div className="max-h-[440px] md:max-h-[600px]">
              <Image src={folha} alt="Folha do relatório com números, pontos de atenção e gráficos" sizes="(min-width: 768px) 560px, 92vw" className="w-full h-auto rounded-t-xl shadow-2xl shadow-black/40" />
            </div>
          </div>
        </section>

        {/* Contato */}
        <section id="contato" className="scroll-mt-16 py-16 md:py-24">
          <div className={`${area} grid md:grid-cols-2 gap-10 items-center`}>
            <div>
              <h2 className={h2}>Veja com a sua campanha</h2>
              <p className="mt-4 text-lg text-white/75">Chame para uma demonstração ou para tirar dúvidas.</p>
            </div>
            <div className="grid gap-3">
              <a href={WHATS} target="_blank" rel="noopener noreferrer" className="h-16 px-6 rounded-2xl bg-emerald-600 text-lg font-semibold flex items-center gap-3 hover:bg-emerald-700"><MessageCircle size={22} aria-hidden /> Conversar no WhatsApp</a>
              <a href={`mailto:${EMAIL}`} className="h-16 px-6 rounded-2xl border border-white/20 text-lg flex items-center gap-3 hover:bg-white/5"><Mail size={22} aria-hidden /> {EMAIL}</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 py-8">
        <div className={`${area} flex flex-col md:flex-row md:items-center justify-between gap-5`}>
          <Marca />
          <div className="flex items-center gap-6 text-[15px] text-white/70">
            <Link href="/login" className="py-2 hover:text-white">Entrar</Link>
            <Link href="/privacidade" className="py-2 hover:text-white">Privacidade</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
