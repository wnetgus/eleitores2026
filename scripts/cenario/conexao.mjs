import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

export function conectar() {
  const simulado = !!process.env.FIRESTORE_EMULATOR_HOST && !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
  if (!simulado && (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST)) throw new Error("Configuração misturada: só metade é simulada");
  const projectId = simulado ? "demo-eleitores" : process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  initializeApp(simulado ? { projectId } : { credential: cert({ projectId, clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL, privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n") }) });
  return { auth: getAuth(), db: getFirestore(), simulado, onde: simulado ? "SIMULADO" : `VERDADEIRO (${projectId})` };
}
