import { signOut } from "firebase/auth";
import { clearIndexedDbPersistence, terminate, waitForPendingWrites } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

/*
 * Sair apaga do aparelho a cópia dos eleitores (celular emprestado ou perdido).
 * Se ainda houver cadastro esperando internet, não sai: apagar perderia o trabalho.
 */
export async function sair(): Promise<"ok" | "pendente"> {
  const enviado = await Promise.race([
    waitForPendingWrites(db).then(() => true, () => true),
    new Promise<boolean>((ok) => setTimeout(() => ok(false), 3000)),
  ]);
  if (!enviado) return "pendente";
  try { localStorage.removeItem("rascunho_eleitor"); } catch {}
  await signOut(auth);
  try {
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch {}
  window.location.href = "/login";
  return "ok";
}
