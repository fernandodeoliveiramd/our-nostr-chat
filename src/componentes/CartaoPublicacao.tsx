import { useMemo } from "react";
import { CONFIG } from "../config";
import {
  type InteracoesDaPublicacao,
  type PublicacaoFeed,
  listarComentarios,
  resumirReacoes,
} from "../nostr";
import { decidirCartaoLink, hostsImagemPermitidos } from "../nostr/links";
import { useContaStore } from "../stores/conta";
import { NOME_CARREGANDO_PERFIL, useFeedStore } from "../stores/feed";
import { useInteracoesStore } from "../stores/interacoes";
import { useNavegacaoStore } from "../stores/navegacao";
import { AvatarIniciais } from "./AvatarIniciais";
import { BarraReacoes } from "./BarraReacoes";
import { CartaoLinkPublicacao } from "./CartaoLinkPublicacao";
import { MenuApagar } from "./MenuApagar";
import { TextoComLinks } from "./TextoComLinks";

const HOSTS_IMAGEM = hostsImagemPermitidos(CONFIG.previewUrl);

export function formatarTempoRelativoFeed(timestampSegundos: number): string {
  const agora = Math.floor(Date.now() / 1000);
  const diff = Math.max(0, agora - timestampSegundos);
  if (diff < 60) return "agora mesmo";
  const minutos = Math.floor(diff / 60);
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  return `há ${dias} d`;
}

interface CartaoPublicacaoProps {
  post: PublicacaoFeed;
  interacoes?: InteracoesDaPublicacao;
  /** Na tela "Publicação": sem botão de abrir; o contador de comentários não é um link. */
  detalhe?: boolean;
}

/**
 * Item de publicação em lista contínua (IDENTIDADE.md §6.3):
 * sem caixa/borda externa no post; apenas o link recebe forma de cartão.
 */
export function CartaoPublicacao({
  post,
  interacoes,
  detalhe = false,
}: CartaoPublicacaoProps) {
  const pubkeyLocal = useContaStore((s) => s.pubkey)?.trim().toLowerCase() ?? "";
  const nomeAutor =
    useFeedStore((s) => s.perfis[post.pubkey])?.trim() || NOME_CARREGANDO_PERFIL;
  const apagarPublicacao = useFeedStore((s) => s.apagarPublicacao);
  const tentarNovamentePublicacao = useFeedStore(
    (s) => s.tentarNovamentePublicacao,
  );
  const abrirPublicacao = useNavegacaoStore((s) => s.abrirPublicacao);
  const membros = useInteracoesStore((s) => s.membros);
  const apagados = useInteracoesStore((s) => s.apagados);
  const bloqueada = useInteracoesStore((s) => s.reacaoEmAndamento[post.id]);
  const alternarReacao = useInteracoesStore((s) => s.alternarReacao);

  const resumo = useMemo(
    () => resumirReacoes(interacoes?.reacoes ?? [], post.id, membros, apagados),
    [interacoes?.reacoes, post.id, membros, apagados],
  );
  const totalComentarios = useMemo(
    () =>
      listarComentarios(interacoes?.comentarios ?? [], post.id, membros, apagados)
        .length,
    [interacoes?.comentarios, post.id, membros, apagados],
  );

  const ehAutor = Boolean(pubkeyLocal) && post.pubkey.toLowerCase() === pubkeyLocal;
  const comErroEnvio = post.statusEnvio === "erro";
  const cartaoLink = decidirCartaoLink(post.tags, HOSTS_IMAGEM);
  const minhaReacao = resumo.porAutor.get(pubkeyLocal)?.emoji ?? null;
  const textoComentarios =
    totalComentarios === 0
      ? "Comentar"
      : totalComentarios === 1
        ? "1 comentário"
        : `${totalComentarios} comentários`;

  return (
    <article
      data-testid="cartao-publicacao"
      className={detalhe ? "border-b border-border pb-4" : "border-b border-border py-5 first:pt-2"}
    >
      <div className="flex items-center gap-2.5">
        <AvatarIniciais nome={nomeAutor} semente={post.pubkey} tamanho="feed" />
        <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
          <span
            data-testid="autor-publicacao"
            className="truncate text-sm font-semibold text-foreground"
          >
            {nomeAutor}
          </span>
          <span aria-hidden="true" className="text-xs text-muted-foreground">
            ·
          </span>
          <time className="shrink-0 text-xs text-muted-foreground">
            {formatarTempoRelativoFeed(post.created_at)}
          </time>
        </div>

        {ehAutor && (
          <MenuApagar
            pergunta="Apagar esta publicação?"
            aoApagar={() => void apagarPublicacao(post.id)}
          />
        )}
      </div>

      <p className="mt-2 whitespace-pre-wrap break-words text-message text-foreground [overflow-wrap:anywhere]">
        <TextoComLinks texto={post.content} />
      </p>

      {cartaoLink && <CartaoLinkPublicacao cartao={cartaoLink} />}

      {comErroEnvio && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => void tentarNovamentePublicacao(post.id)}
            className="flex min-h-11 items-center text-left text-xs font-medium text-destructive hover:underline"
          >
            Não enviado. Toque para tentar de novo.
          </button>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-start justify-between gap-2">
        <BarraReacoes
          contagens={resumo.contagens}
          minhaReacao={minhaReacao}
          bloqueada={Boolean(bloqueada)}
          aoAlternar={(emoji) =>
            void alternarReacao({ id: post.id, pubkey: post.pubkey }, emoji)
          }
        />
        {detalhe ? (
          <span
            data-testid="contador-comentarios"
            className="inline-flex min-h-11 items-center px-2 text-xs font-medium text-muted-foreground"
          >
            {textoComentarios}
          </span>
        ) : (
          <button
            type="button"
            data-testid="contador-comentarios"
            onClick={() => abrirPublicacao(post.id)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            {textoComentarios}
          </button>
        )}
      </div>
    </article>
  );
}
