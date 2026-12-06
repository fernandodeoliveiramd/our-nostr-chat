import { type FormEvent, useEffect, useMemo, useState } from "react";
import { CartaoLinkPublicacao } from "../../componentes/CartaoLinkPublicacao";
import { CONFIG } from "../../config";
import {
  type PreviewLink,
  construirTagsLink,
  decidirCartaoLink,
  extrairPrimeiraUrl,
  hostsImagemPermitidos,
  resolverPreviewComLimite,
} from "../../nostr/links";
import { useFeedStore } from "../../stores/feed";
import { useNavegacaoStore } from "../../stores/navegacao";

const HOSTS_IMAGEM = hostsImagemPermitidos(CONFIG.previewUrl);

export function TelaCompositor() {
  const publicarOtimista = useFeedStore((s) => s.publicarOtimista);

  // Texto vindo de "Compartilhar" de outro app (SPEC §5.3), usado só na abertura
  const [texto, setTexto] = useState(
    () => useNavegacaoStore.getState().textoCompartilhado ?? "",
  );
  useEffect(() => {
    useNavegacaoStore.getState().limparTextoCompartilhado();
  }, []);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [preview, setPreview] = useState<PreviewLink | null>(null);
  const [linkRemovido, setLinkRemovido] = useState<string | null>(null);

  // Só a primeira URL do texto ganha cartão (§4.2)
  const urlDetectada = useMemo(() => extrairPrimeiraUrl(texto), [texto]);
  const urlAtiva = urlDetectada !== linkRemovido ? urlDetectada : null;

  useEffect(() => {
    if (!urlAtiva) {
      setPreview(null);
      return;
    }
    let ativo = true;
    setPreview((atual) => (atual?.url === urlAtiva ? atual : null));
    void resolverPreviewComLimite(urlAtiva).then((resultado) => {
      if (ativo) setPreview(resultado);
    });
    return () => {
      ativo = false;
    };
  }, [urlAtiva]);

  const cartaoPreview = useMemo(
    () =>
      preview && preview.url === urlAtiva
        ? decidirCartaoLink(construirTagsLink(preview), HOSTS_IMAGEM)
        : null,
    [preview, urlAtiva],
  );

  const podePublicar = texto.trim().length > 0 && !enviando;

  const aoPublicar = async (evento?: FormEvent<HTMLFormElement>) => {
    evento?.preventDefault();
    if (!podePublicar) return;

    setEnviando(true);
    setErro(null);

    try {
      // Nunca espera mais de 3 s pela prévia (§5.2); depois disso, usa o resultado local
      let tagsLink: string[][] = [];
      if (urlAtiva) {
        const resolvido =
          preview && preview.url === urlAtiva
            ? preview
            : await resolverPreviewComLimite(urlAtiva);
        if (resolvido) tagsLink = construirTagsLink(resolvido);
      }
      void publicarOtimista(texto, tagsLink);
      setTexto("");
      setEnviando(false);
    } catch (err) {
      setEnviando(false);
      setErro(
        err instanceof Error
          ? err.message
          : "Não foi possível preparar sua publicação.",
      );
    }
  };

  return (
    <section className="mx-auto max-w-xl px-4 py-4">
      <form
        onSubmit={(e) => void aoPublicar(e)}
        noValidate
        className="space-y-3"
      >
        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={!podePublicar}
            className="btn-fluor inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold disabled:opacity-40"
          >
            Publicar
          </button>
        </div>

        <textarea
          rows={5}
          autoFocus
          aria-label="Texto da publicação"
          value={texto}
          disabled={enviando}
          onChange={(e) => {
            setTexto(e.target.value);
            if (erro) setErro(null);
          }}
          placeholder="Escreva algo ou cole um link..."
          className="min-h-[150px] w-full resize-none rounded-xl border border-input bg-background p-4 text-base text-foreground placeholder:text-muted-foreground disabled:opacity-40"
        />

        {urlAtiva && (
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              {cartaoPreview ? (
                <CartaoLinkPublicacao cartao={cartaoPreview} />
              ) : (
                <div
                  data-testid="esqueleto-link"
                  aria-hidden="true"
                  className="mt-3 w-full space-y-2 rounded-xl border border-border bg-muted p-3"
                >
                  <div className="aspect-video w-full animate-pulse rounded-lg bg-secondary" />
                  <div className="h-3 w-1/3 animate-pulse rounded bg-secondary" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-secondary" />
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label="Remover cartão do link"
              onClick={() => setLinkRemovido(urlAtiva)}
              className="mt-3 inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              ×
            </button>
          </div>
        )}

        {erro && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {erro}
          </p>
        )}
      </form>
    </section>
  );
}
