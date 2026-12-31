"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { idMetaLugar, Lugar, sugerirMetas } from "@/lib/lugares";
import { isAssessorExecutivo, isPolitico } from "@/lib/permissions";
import { AppUser } from "@/types";

/** Metas gravadas da campanha: por bairro e por militante. */
export function useMetas(eu: AppUser) {
  const [docs, setDocs] = useState<{ id: string; meta: number; colaboradorId?: string }[]>([]);
  const campanhaId = eu.campanhaId || "";
  useEffect(() => {
    if (!campanhaId) return;
    return onSnapshot(query(collection(db, "metas"), where("gabineteId", "==", campanhaId)),
      (s) => setDocs(s.docs.map((d) => ({ id: d.id, meta: Number(d.data().meta) || 0, colaboradorId: d.data().colaboradorId }))), () => {});
  }, [campanhaId]);
  return docs;
}

/** Meta de cada bairro: a gravada; sem ela, a direção vê uma divisão automática da meta da campanha. */
export function useMetaLugares(eu: AppUser, lugares: Lugar[]) {
  const docs = useMetas(eu);
  return useMemo(() => {
    const direcao = isPolitico(eu) || isAssessorExecutivo(eu), total = direcao ? eu.metaEleitoral || 0 : 0;
    const gravada = (l: Lugar) => docs.find((d) => d.id === idMetaLugar(eu.campanhaId || "", l.nome))?.meta || 0;
    const sem = lugares.filter((l) => !gravada(l));
    const sugestao = sugerirMetas(Math.max(0, total - lugares.reduce((s, l) => s + gravada(l), 0)), sem);
    return lugares.map((l) => ({ l, meta: gravada(l) || sugestao[l.nome] || 0, sugerida: !gravada(l) }));
  }, [docs, eu, lugares]);
}
