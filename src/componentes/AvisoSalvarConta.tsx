import { useContaStore } from "../stores/conta";
import { useFeedStore } from "../stores/feed";
import { useNavegacaoStore } from "../stores/navegacao";

/**
 * Aviso discreto e persistente (SPEC §5.4): aparece depois da primeira publicação da pessoa
 * e some quando a conta é salva.
 */
export function AvisoSalvarConta() {
  const pubkey = useContaStore((s) => s.pubkey);
  const contaSalva = useContaStore((s) => s.contaSalva);
  const usandoExtensao = useContaStore((s) => s.usandoExtensao);
  const publicou = useFeedStore((s) =>
    pubkey ? s.publicacoes.some((p) => p.pubkey === pubkey) : false,
  );
  const irPara = useNavegacaoStore((s) => s.irPara);

  if (!pubkey || contaSalva || usandoExtensao || !publicou) return null;

  return (
    <button
      type="button"
      data-testid="aviso-salvar-conta"
      onClick={() => irPara("conta")}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl bg-warning-bg px-3.5 py-2.5 text-left text-sm font-medium text-foreground"
    >
      <span>Salve sua conta para não perder o acesso</span>
      <span className="shrink-0 font-semibold text-warning">Salvar ›</span>
    </button>
  );
}
