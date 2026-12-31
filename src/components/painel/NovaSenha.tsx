"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { auth } from "@/lib/firebase";
import { AppUser } from "@/types";
import { Button } from "@/components/ui/Button";
import { AcessoCriado } from "./AcessoCriado";

/** Para quem esqueceu a senha: gera outra e abre o envio pelo WhatsApp. */
export function NovaSenha({ pessoa }: { pessoa: AppUser }) {
  const [senha, setSenha] = useState("");
  const [gerando, setGerando] = useState(false);

  async function gerar() {
    if (!window.confirm(`Gerar outra senha para ${pessoa.nome}? A atual deixa de funcionar.`)) return;
    setGerando(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch("/api/auth/nova-senha", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ uid: pessoa.uid }),
      });
      const corpo = await res.json();
      if (!res.ok) throw new Error(corpo.error);
      setSenha(corpo.senha);
    } catch (e) { toast.error((e as Error).message || "Não foi possível trocar a senha"); } finally { setGerando(false); }
  }

  return (
    <>
      <Button type="button" variant="secondary" onClick={gerar} loading={gerando}>Esqueceu a senha? Gerar outra</Button>
      <AcessoCriado acesso={senha ? { nome: pessoa.nome, telefone: pessoa.telefone, email: pessoa.email, senha } : null} onClose={() => setSenha("")} />
    </>
  );
}
