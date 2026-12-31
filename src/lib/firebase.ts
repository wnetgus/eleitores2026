import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  browserSessionPersistence,
  setPersistence,
} from "firebase/auth";
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentSingleTabManager } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const auth = getAuth(app);

// Persistent local cache: reads served from IndexedDB when offline,
// pending writes queued locally and synced automatically on reconnect.
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentSingleTabManager({ forceOwnership: true }),
  }),
});

// Modo de teste (npm run teste): banco e contas simulados neste computador.
// Nunca é ligado no site publicado: a variável só existe nesse comando.
if (process.env.NEXT_PUBLIC_EMULADOR === "1") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

// Android Chrome treats http://192.168.x.x as a non-secure context (unlike localhost).
// Firebase Auth's default IndexedDB persistence fails silently on non-secure origins,
// preventing onAuthStateChanged from firing after sign-in.
// Override to sessionStorage persistence for HTTP local network access.
if (typeof window !== "undefined" &&
    window.location.protocol === "http:" &&
    window.location.hostname !== "localhost") {
  setPersistence(auth, browserSessionPersistence).catch(() => {});
}

// Creates a Firebase Auth account server-side via Admin SDK, keeping the current
// session intact. The caller's ID token is forwarded so the API route can enforce
// role-based permission checks.
export async function createAuthUser(
  email: string,
  password: string,
  dados: Record<string, any>
): Promise<string> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("Sessão expirada — faça login novamente");

  const res = await fetch("/api/admin/create-user", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ email, password, dados }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg: string = body.error ?? `Erro ${res.status}`;
    if (res.status === 409) {
      const err: any = new Error(msg);
      err.code = "auth/email-already-in-use";
      throw err;
    }
    throw new Error(msg);
  }

  const { uid } = await res.json();
  return uid as string;
}

// Remove o perfil e o login de alguém da equipe (o servidor confere a hierarquia).
export async function excluirUsuario(uid: string): Promise<void> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("Sessão expirada — faça login novamente");
  const res = await fetch(`/api/auth/delete?uid=${encodeURIComponent(uid)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Erro ${res.status}`);
  }
}

export { app, auth, db };
