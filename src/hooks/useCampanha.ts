"use client";

import { useEffect, useSyncExternalStore } from "react";
import { collection, onSnapshot, query, QuerySnapshot, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { escopoEleitores, escopoEquipe } from "@/lib/escopo";
import { isColaborador, isSuperOrMaster } from "@/lib/permissions";
import { parseDate } from "@/lib/utils";
import { AppUser, Candidato, Eleitor } from "@/types";

/*
 * Dados ao vivo da campanha, já no limite do que a pessoa pode ver.
 * As escutas ficam abertas entre as telas: trocar de página é instantâneo.
 */
interface Dados {
  eleitores: Eleitor[]; equipe: AppUser[]; candidatos: Candidato[];
  carregando: boolean; equipeCompleta: boolean; erro: boolean; esperandoEnvio: Set<string>;
}
const vazio = (): Dados => ({ eleitores: [], equipe: [], candidatos: [], carregando: true, equipeCompleta: false, erro: false, esperandoEnvio: new Set() });

let dono = "";
let dados = vazio();
let escutas: (() => void)[] = [];
const ouvintes = new Set<() => void>();
const publicar = (p: Partial<Dados>) => { dados = { ...dados, ...p }; ouvintes.forEach((f) => f()); };

function ligar(u: AppUser) {
  const chave = `${u.uid}:${u.role}:${u.campanhaId || ""}`;
  if (chave === dono) return;
  escutas.forEach((f) => f());
  dono = chave;
  publicar(vazio());
  const falhou = (e: { code?: string }) => {
    console.error("Leitura da campanha:", e.code || "erro");
    publicar({ carregando: false, erro: true });
    dono = ""; // a próxima tela tenta de novo
  };
  // O painel só aparece quando tudo chegou: nada de "nenhum coordenador" por um instante
  const temCandidatos = !isSuperOrMaster(u) && !!u.campanhaId;
  const faltam = new Set(["eleitores", ...(isColaborador(u) ? [] : ["equipe"]), ...(temCandidatos ? ["candidatos"] : [])]);
  const chegou = (parte: string, p: Partial<Dados>) => { faltam.delete(parte); publicar(faltam.size ? p : { ...p, carregando: false }); };
  const aindaVazio = (s: QuerySnapshot) => s.empty && s.metadata.fromCache && navigator.onLine;
  escutas = [
    onSnapshot(query(collection(db, "eleitores"), ...escopoEleitores(u)), { includeMetadataChanges: true }, (s) => {
      // Aparelho novo e sem cache: espera o servidor antes de afirmar que não há ninguém
      if (aindaVazio(s)) return;
      chegou("eleitores", {
        eleitores: s.docs
          .map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }) as Eleitor)
          .sort((a, b) => parseDate(b.criadoEm).getTime() - parseDate(a.criadoEm).getTime()),
        esperandoEnvio: new Set(s.docs.filter((d) => d.metadata.hasPendingWrites).map((d) => d.id)),
      });
    }, falhou),
  ];
  if (!isColaborador(u)) {
    escutas.push(onSnapshot(query(collection(db, "usuarios"), ...escopoEquipe(u)), { includeMetadataChanges: true }, (s) =>
      !aindaVazio(s) && chegou("equipe", { equipe: s.docs.map((d) => ({ uid: d.id, ...d.data() }) as AppUser), equipeCompleta: !s.metadata.fromCache }), falhou));
  }
  if (temCandidatos) {
    escutas.push(onSnapshot(query(collection(db, "candidatos"), where("gabineteId", "==", u.campanhaId)), { includeMetadataChanges: true }, (s) =>
      !aindaVazio(s) && chegou("candidatos", { candidatos: s.docs.map((d) => ({ id: d.id, ...d.data() }) as Candidato) }), () => chegou("candidatos", {})));
  }
}

const inicial = vazio();
export function useCampanha(): Dados {
  const { userData } = useAuth();
  useEffect(() => { if (userData) ligar(userData); }, [userData]);
  return useSyncExternalStore(
    (f) => { ouvintes.add(f); return () => ouvintes.delete(f); },
    () => dados,
    () => inicial
  );
}
