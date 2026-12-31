// Sobe a plataforma com banco e contas SIMULADOS neste computador.
// O projeto "demo-*" garante que nada alcança o banco verdadeiro.
import { spawn } from "node:child_process";

const env = {
  ...process.env,
  NEXT_PUBLIC_EMULADOR: "1",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-eleitores",
  NEXT_PUBLIC_FIREBASE_API_KEY: "demo",
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
};
const filhos = [];
const rodar = (cmd) => {
  const p = spawn(cmd, { shell: true, stdio: "inherit", env });
  filhos.push(p);
  return p;
};
const pronto = async (url) => {
  for (let i = 0; i < 90; i++) {
    try { await fetch(url); return; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error("Não subiu: " + url);
};

rodar("firebase emulators:start --only auth,firestore --project demo-eleitores");
await Promise.all([pronto("http://127.0.0.1:8080"), pronto("http://127.0.0.1:9099")]);
await new Promise((r) => rodar("node scripts/teste/semear.mjs").on("exit", r));
rodar(process.argv.includes("--producao") ? "npx next start" : "npx next dev");
process.on("SIGINT", () => { filhos.forEach((p) => p.kill()); process.exit(); });
