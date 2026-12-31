export function formatDate(date: Date | any): string {
  if (!date) return "-";
  const d = date.toDate ? date.toDate() : new Date(date);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function formatDateShort(date: Date | any): string {
  if (!date) return "-";
  const d = date.toDate ? date.toDate() : new Date(date);
  return d.toLocaleDateString("pt-BR");
}

export function classNames(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function parseDate(date: any): Date {
  if (!date) return new Date();
  if (typeof date.toDate === "function") return date.toDate();
  if (date instanceof Date) return date;
  return new Date(date);
}

export function mascaraCPF(valor: string): string {
  const digits = valor.replace(/\D/g, "").slice(0, 11);
  return digits
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1-$2");
}

export function mascaraTelefone(valor: string): string {
  const digits = valor.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 10) {
    return digits.replace(/^(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d)/, "$1-$2");
  }
  return digits.replace(/^(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2");
}

export function mascaraCEP(valor: string): string {
  const digits = valor.replace(/\D/g, "").slice(0, 8);
  return digits.replace(/^(\d{5})(\d)/, "$1-$2");
}

export function validarCPF(cpf: string): boolean {
  const digits = cpf.replace(/\D/g, "");
  if (digits.length !== 11) return false;
  if (/^(\d)\1+$/.test(digits)) return false; // sequências iguais: 111.111.111-11
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(digits[i]) * (10 - i);
  let r = (sum * 10) % 11;
  if (r === 10 || r === 11) r = 0;
  if (r !== parseInt(digits[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(digits[i]) * (11 - i);
  r = (sum * 10) % 11;
  if (r === 10 || r === 11) r = 0;
  return r === parseInt(digits[10]);
}

export function mascaraDocumento(tipo: string, valor: string): string {
  if (tipo === "cpf") return mascaraCPF(valor);
  return valor.replace(/\D/g, "");
}

/*
 * Domínio dos acessos sem e-mail próprio. Tem de ser nosso: num domínio de terceiros,
 * o dono dele receberia o link de "esqueci minha senha" da equipe.
 */
export const DOMINIO_ACESSO = "eleitores2026.vercel.app";

export function sugerirEmail(nome: string): string {
  const partes = nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, "").trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "";
  return `${partes.length > 1 ? `${partes[0]}.${partes[partes.length - 1]}` : partes[0]}@${DOMINIO_ACESSO}`;
}

/** Na entrada, basta "maria.silva": o domínio é completado. */
export const completarAcesso = (v: string) => { const t = v.trim().toLowerCase(); return !t || t.includes("@") ? t : `${t}@${DOMINIO_ACESSO}`; };
/** O que a pessoa precisa digitar para entrar. */
export const acessoCurto = (email: string) => email.replace(`@${DOMINIO_ACESSO}`, "");

/** Senha inicial sorteada: fácil de ditar, diferente para cada pessoa. */
export function senhaInicial(): string {
  return String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)) + "ab";
}
