import { useInteracoesStore } from "../stores/interacoes";
import { AvisoSemConexao } from "./AvisoSemConexao";

interface AvisoInteracoesProps {
  aoTentarDeNovo: () => void;
}

/** Aviso de falha ao carregar/enviar comentários e reações (mesmo padrão do feed). */
export function AvisoInteracoes({ aoTentarDeNovo }: AvisoInteracoesProps) {
  const erro = useInteracoesStore((s) => s.erro);
  const semConexao = useInteracoesStore((s) => s.semConexao);
  if (semConexao) return <AvisoSemConexao aoTentarDeNovo={aoTentarDeNovo} />;
  if (!erro) return null;
  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-sm font-medium text-destructive"
    >
      {erro}
    </div>
  );
}
