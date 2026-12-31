"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { User, onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc, onSnapshot, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { AppUser } from "@/types";

interface AuthContextType {
  user: User | null;
  userData: AppUser | null;
  loading: boolean;
  /** Reflete na hora uma mudança já gravada (ex.: meta da campanha) */
  atualizar: (p: Partial<AppUser>) => void;
}

// Completa o perfil com os dados da campanha e do superior. Falhar aqui não impede o acesso.
async function completarPerfil(uid: string, dados: Record<string, any>): Promise<AppUser> {
  const perfil = { uid, ...dados, ativo: dados.ativo ?? true } as AppUser;
  const campanhaId = dados.campanhaId || dados.gabineteId;
  if (campanhaId) {
    perfil.campanhaId = campanhaId;
    perfil.gabineteId = campanhaId;
  }
  // Prefeito e vereador usam a mesma visão completa do político; o que muda é o título.
  if (perfil.role === "prefeito" || perfil.role === "vereador") {
    perfil.cargoCampanha = perfil.role;
    perfil.role = "politico";
  }
  const [campanha, coordenador] = await Promise.all([
    campanhaId ? getDoc(doc(db, "campanhas", campanhaId)).catch(() => null) : null,
    perfil.role === "colaborador" && perfil.coordenadorId
      ? getDoc(doc(db, "usuarios", perfil.coordenadorId)).catch(() => null)
      : null,
  ]);
  const c = campanha?.data();
  if (c) {
    perfil.gabineteNome = c.nome || "";
    perfil.politicoNome = c.politicoNome || "";
    perfil.cargoCampanha = c.cargo || perfil.cargoCampanha;
    perfil.nivelCampanha = c.nivelPolitico;
    perfil.metaEleitoral = Number(c.metaEleitoral) || 0;
    perfil.campanhaEstado = c.estado || "";
    perfil.campanhaCidade = c.cidade || "";
  }
  if (coordenador?.exists()) perfil.assessorId = coordenador.data().assessorId || "";
  return perfil;
}

const semInternet = (e: any) => e?.code === "unavailable" || (typeof navigator !== "undefined" && !navigator.onLine);

const AuthContext = createContext<AuthContextType>({
  user: null,
  userData: null,
  loading: true,
  atualizar: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userData, setUserData] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Conta desativada ou com cargo alterado: encerra ou recarrega na hora
  useEffect(() => {
    if (!user) return;
    let cargo: string | undefined;
    return onSnapshot(doc(db, "usuarios", user.uid), (snap) => {
      const d = snap.data();
      if (!d) return;
      if (d.ativo === false) { signOut(auth); return; }
      if (cargo && d.role !== cargo) window.location.reload();
      cargo = d.role;
    }, () => {});
  }, [user]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        // Retry getDoc once to handle auth-token propagation race on mobile (Android/slow connections)
        const loadDoc = async () => {
          try {
            return await getDoc(doc(db, "usuarios", firebaseUser.uid));
          } catch (e: any) {
            console.error("getDoc tentativa 1:", e?.code || e?.message);
            await new Promise(r => setTimeout(r, 1000));
            return await getDoc(doc(db, "usuarios", firebaseUser.uid));
          }
        };

        let docSnap;
        try {
          docSnap = await loadDoc();
        } catch (e: any) {
          console.error("Erro definitivo ao carregar perfil:", e?.code || e?.message);
          // Falta de internet não é motivo para expulsar ninguém: tenta de novo quando voltar
          if (semInternet(e)) {
            window.addEventListener("online", () => window.location.reload(), { once: true });
            return;
          }
          signOut(auth);
          return;
        }

        if (firebaseUser.email === "wnetgus@gmail.com") {
          // Ensure Firestore document exists so security rules can evaluate isAdmin()
          if (!docSnap.exists()) {
            try {
              await setDoc(doc(db, "usuarios", firebaseUser.uid), {
                email: firebaseUser.email,
                nome: "Weyne Souza",
                role: "super_admin",
                ativo: true,
                criadoEm: serverTimestamp(),
              });
            } catch {}
          }
          setUserData({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            nome: docSnap.exists() ? (docSnap.data().nome || "Weyne Souza") : "Weyne Souza",
            role: "super_admin",
            campanhaId: docSnap.exists() ? docSnap.data().campanhaId : undefined,
            criadoEm: new Date(),
            ativo: true,
          });
          setLoading(false);
        } else if (docSnap.exists()) {
          if (docSnap.data().ativo === false) {
            signOut(auth);
            return;
          }
          setUserData(await completarPerfil(firebaseUser.uid, docSnap.data()));
          setLoading(false);
        } else {
          // Authenticated but no Firestore profile
          signOut(auth);
        }
      } else {
        setUserData(null);
        setLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const atualizar = useCallback((p: Partial<AppUser>) => setUserData((u) => (u ? { ...u, ...p } : u)), []);

  return (
    <AuthContext.Provider value={{ user, userData, loading, atualizar }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
