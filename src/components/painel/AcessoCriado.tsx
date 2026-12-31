"use client";

import toast from "react-hot-toast";
import { linkWhatsApp } from "@/lib/painel";
import { acessoCurto } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

interface Props { acesso: { nome: string; telefone?: string; email: string; senha: string } | null; onClose: () => void }

/** A senha só aparece aqui: fica na tela até a pessoa fechar. */
export function AcessoCriado({ acesso, onClose }: Props) {
  if (!acesso) return null;
  const texto = `Oi, ${acesso.nome.split(" ")[0]}! Seu acesso está pronto.\n\nEntrar: ${window.location.origin}/login\nUsuário: ${acessoCurto(acesso.email)}\nSenha: ${acesso.senha}`;
  const whats = linkWhatsApp(acesso.telefone, texto);
  return (
    <Modal open onClose={onClose} title={`Acesso de ${acesso.nome}`} size="sm">
      <dl className="space-y-3 text-sm">
        <div><dt className="text-white/55">Usuário</dt><dd data-testid="usuario-criado" className="font-medium break-all">{acessoCurto(acesso.email)}</dd></div>
        <div><dt className="text-white/55">Senha</dt><dd data-testid="senha-criada" className="font-mono text-xl">{acesso.senha}</dd></div>
      </dl>
      <p className="text-sm text-amber-300 mt-4">Envie agora: por segurança, a senha não aparece de novo.</p>
      <div className="flex flex-col gap-2 mt-4">
        {whats && <a href={whats} target="_blank" rel="noopener noreferrer" className="h-12 rounded-xl bg-emerald-600 flex items-center justify-center font-semibold">Enviar pelo WhatsApp</a>}
        <Button variant="secondary" onClick={() => navigator.clipboard.writeText(texto).then(() => toast.success("Copiado"), () => toast.error("Anote a senha acima"))}>Copiar</Button>
      </div>
    </Modal>
  );
}
