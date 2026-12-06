import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { AvatarIniciais } from "../../componentes/AvatarIniciais";
import { AvisoInteracoes } from "../../componentes/AvisoInteracoes";
import { MenuApagar } from "../../componentes/MenuApagar";
import {
  CartaoPublicacao,
  formatarTempoRelativoFeed,
} from "../../componentes/CartaoPublicacao";
import { TextoComLinks } from "../../componentes/TextoComLinks";
import { agruparPorPublicacao, listarComentarios } from "../../nostr";
import { useContaStore } from "../../stores/conta";
import { NOME_CARREGANDO_PERFIL, useFeedStore } from "../../stores/feed";
import { useInteracoesStore } from "../../stores/interacoes";
import { useNavegacaoStore } from "../../stores/navegacao";

export function TelaPublicacao() {
  const idPublicacao = useNavegacaoStore((s) => s.publicacaoAtualId);
  const post = useFeedStore((s) =>
    idPublicacao ? s.publicacoes.find((p) => p.id === idPublicacao) : undefined,
  );
  const carregarPublicacaoPorId = useFeedStore(
    (s) => s.carregarPublicacaoPorId,
  );
  const perfis = useFeedStore((s) => s.perfis);
  const membrosFeed = useFeedStore((s) => s.membros);
  const pubkeyLocal = useContaStore((s) => s.pubkey)?.trim().toLowerCase() ?? "";

  const eventos = useInteracoesStore((s) => s.eventos);
  const apagados = useInteracoesStore((s) => s.apagados);
  const membros = useInteracoesStore((s) => s.membros);
  const statusComentarios = useInteracoesStore((s) => s.statusComentarios);
  const enviarComentario = useInteracoesStore((s) => s.enviarComentario);
  const tentarNovamente = useInteracoesStore((s) => s.tentarNovamenteComentario);
  const apagarComentario = useInteracoesStore((s) => s.apagarComentario);
  const sincronizar = useInteracoesStore((s) => s.sincronizar);

  const [texto, setTexto] = useState("");
  const [buscandoPost, setBuscandoPost] = useState(false);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Suporte a F5 / link direto em `/publicacao/<id>`
  useEffect(() => {
    if (!idPublicacao || post) return;
    let ativo = true;
    setBuscandoPost(true);
    void carregarPublicacaoPorId(idPublicacao).finally(() => {
      if (ativo) setBuscandoPost(false);
    });
    return () => {
      ativo = false;
    };
  }, [idPublicacao, post, carregarPublicacaoPorId]);

  useEffect(() => {
    if (!idPublicacao || membrosFeed.length === 0) return;
    void sincronizar([idPublicacao], membrosFeed);
    return () => useInteracoesStore.getState().encerrarAssinatura();
  }, [idPublicacao, membrosFeed, sincronizar]);

  const grupo = useMemo(
    () => agruparPorPublicacao(Object.values(eventos)).get(idPublicacao ?? ""),
    [eventos, idPublicacao],
  );
  const comentarios = useMemo(
    () =>
      idPublicacao
        ? listarComentarios(grupo?.comentarios ?? [], idPublicacao, membros, apagados)
        : [],
    [grupo, idPublicacao, membros, apagados],
  );

  if (!idPublicacao) {
    return (
      <section className="mx-auto max-w-xl px-4 pt-6">
        <p className="text-center text-sm text-muted-foreground">
          Publicação não encontrada.
        </p>
      </section>
    );
  }

  if (!post) {
    return (
      <section className="mx-auto max-w-xl px-4 pt-6">
        <p className="text-center text-sm text-muted-foreground">
          {buscandoPost
            ? "Carregando publicação..."
            : "Publicação não encontrada."}
        </p>
      </section>
    );
  }

  const enviar = () => {
    const conteudo = texto.trim();
    if (!conteudo) return;
    setTexto("");
    enviarComentario({ id: post.id, pubkey: post.pubkey }, conteudo).catch(() =>
      setTexto(conteudo),
    );
  };

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-xl flex-col justify-between px-4 pt-4">
      <div className="space-y-4">
        <CartaoPublicacao post={post} interacoes={grupo} detalhe />

        <AvisoInteracoes
          aoTentarDeNovo={() => void sincronizar([post.id], membrosFeed)}
        />

        <ul aria-label="Comentários" className="pb-4">
          {comentarios.map((c) => {
            const id = c.id.toLowerCase();
            const pk = c.pubkey.toLowerCase();
            const nome = perfis[pk]?.trim() || NOME_CARREGANDO_PERFIL;
            const status = statusComentarios[id];
            const meu = pk === pubkeyLocal;
            return (
              <li
                key={id}
                data-testid="comentario"
                className="flex gap-3 border-b border-border px-1 py-3"
              >
                <AvatarIniciais nome={nome} semente={pk} tamanho="feed" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1.5">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {nome}
                    </span>
                    <span
                      aria-hidden="true"
                      className="text-xs text-muted-foreground"
                    >
                      ·
                    </span>
                    <time className="shrink-0 text-xs text-muted-foreground">
                      {formatarTempoRelativoFeed(c.created_at)}
                    </time>
                  </div>
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-5 text-foreground [overflow-wrap:anywhere]">
                    <TextoComLinks texto={c.content} />
                  </p>
                  {status === "erro" && (
                    <button
                      type="button"
                      onClick={() => void tentarNovamente(id)}
                      className="flex min-h-11 items-center text-left text-xs font-medium text-destructive hover:underline"
                    >
                      Não enviado. Toque para tentar de novo.
                    </button>
                  )}
                  {status === "enviando" && (
                    <span className="text-xs text-muted-foreground">
                      Enviando...
                    </span>
                  )}
                </div>
                {meu && (
                  <MenuApagar
                    pergunta="Apagar este comentário?"
                    aoApagar={() => void apagarComentario(id)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviar();
        }}
        className="sticky bottom-0 z-20 flex items-end gap-2 border-t border-border bg-background/95 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur"
      >
        <input
          type="text"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          aria-label="Escreva um comentário"
          placeholder="Escreva um comentário..."
          className="min-h-11 min-w-0 flex-1 rounded-2xl border border-input bg-background px-3.5 py-2.5 text-base text-foreground placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          disabled={!texto.trim()}
          className="btn-fluor inline-flex min-h-11 shrink-0 items-center justify-center rounded-full px-4 text-sm font-semibold disabled:opacity-40"
        >
          Enviar
        </button>
      </form>
    </section>
  );
}
