import toast from "react-hot-toast";

/*
 * O Firestore guarda a gravação no aparelho na hora, mas a resposta só chega
 * quando o servidor confirma. Sem internet, esperar essa resposta travaria a
 * tela para sempre. Aqui esperamos no máximo alguns segundos: depois disso o
 * dado já está salvo no aparelho e será enviado sozinho quando houver sinal.
 */
export async function gravar(operacao: Promise<unknown>, esperaMs = 4000): Promise<"enviado" | "no_aparelho"> {
  let entregueATela = false;
  const vigiada = operacao.then(
    () => "enviado" as const,
    (erro) => {
      if (entregueATela) {
        console.error("Envio posterior recusado:", erro?.code || "erro");
        toast.error("Um registro salvo no aparelho foi recusado pelo servidor. Confira a lista.", { duration: 8000 });
        return "no_aparelho" as const;
      }
      throw erro;
    }
  );
  const limite = typeof navigator !== "undefined" && !navigator.onLine ? 0 : esperaMs;
  const espera = new Promise<"no_aparelho">((ok) =>
    setTimeout(() => { entregueATela = true; ok("no_aparelho"); }, limite)
  );
  return Promise.race([vigiada, espera]);
}
