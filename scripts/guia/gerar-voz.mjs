// Grava as falas do guia com a ElevenLabs. Só regrava o que mudou, para não gastar créditos à toa.
// Precisa de ELEVENLABS_API_KEY no .env.local. A voz é a do Paulo, salvo se ELEVENLABS_VOICE_ID disser outra.
//   node --env-file=.env.local scripts/guia/gerar-voz.mjs --conta      mostra quanto falta gravar, sem gastar
//   node --env-file=.env.local scripts/guia/gerar-voz.mjs --amostra    grava só a primeira fala
//   node --env-file=.env.local scripts/guia/gerar-voz.mjs              grava tudo que falta
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const { falas } = JSON.parse(readFileSync("src/lib/guia.json", "utf8"));
const lista = "src/lib/guia-audios.json", feitos = JSON.parse(readFileSync(lista, "utf8"));
const { ELEVENLABS_API_KEY: chave, ELEVENLABS_VOICE_ID: voz = "Qrdut83w0Cr152Yb4Xn3" /* Paulo */, ELEVENLABS_MODEL: modelo = "eleven_multilingual_v2" } = process.env;
const ajuste = { stability: 0.4, similarity_boost: 0.8, style: 0.3, use_speaker_boost: true };
const versao = (t) => createHash("sha256").update(JSON.stringify([t, voz, modelo, ajuste])).digest("hex").slice(0, 10);
let falta = Object.entries(falas).filter(([id, f]) => feitos[id] !== versao(f.texto) || !existsSync(`public/guia/${id}.mp3`));
if (process.argv.includes("--amostra")) falta = falta.slice(0, 1);
console.log(`${falta.length} de ${Object.keys(falas).length} falas para gravar, ${falta.reduce((s, [, f]) => s + f.texto.length, 0)} letras.`);
if (process.argv.includes("--conta")) process.exit(0);
if (!chave || !voz) { console.error("Falta ligar a ElevenLabs: chave não preenchida."); process.exit(1); }

mkdirSync("public/guia", { recursive: true });
for (const [id, f] of falta) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voz)}?output_format=mp3_44100_64`, {
    method: "POST", headers: { "xi-api-key": chave, "Content-Type": "application/json" },
    body: JSON.stringify({ text: f.texto, model_id: modelo, voice_settings: ajuste }),
  });
  if (!r.ok) { console.error(`Parou em "${id}": ${r.status} ${(await r.text()).slice(0, 200)}`); process.exit(1); }
  writeFileSync(`public/guia/${id}.mp3`, Buffer.from(await r.arrayBuffer()));
  feitos[id] = versao(f.texto);
  writeFileSync(lista, JSON.stringify(feitos, null, 2) + "\n");
  console.log("gravada:", id);
}
