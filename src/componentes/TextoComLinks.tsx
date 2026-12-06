import { Fragment } from "react";
import { ehUrlHttp } from "../nostr/links";

const REGEX_URL_TEXTO = /(https?:\/\/[^\s<>"'`]+)/gi;

function separarPontuacaoFinal(bruto: string): { url: string; cauda: string } {
  let url = bruto;
  let cauda = "";
  for (;;) {
    const ultimo = url[url.length - 1];
    if (!ultimo) break;
    if (/[.,;:!?'"\]}]/.test(ultimo)) {
      url = url.slice(0, -1);
      cauda = ultimo + cauda;
    } else if (ultimo === ")" && !url.includes("(")) {
      url = url.slice(0, -1);
      cauda = ultimo + cauda;
    } else {
      break;
    }
  }
  return { url, cauda };
}

/**
 * Renderiza texto puro destacando URLs http(s) clicáveis em `--accent` (IDENTIDADE.md §6.3),
 * sem nunca usar HTML bruto nem `dangerouslySetInnerHTML` (SPEC §7).
 */
export function TextoComLinks({ texto }: { texto: string }) {
  const partes = texto.split(REGEX_URL_TEXTO);
  return (
    <>
      {partes.map((parte, indice) => {
        if (indice % 2 === 0) {
          return <Fragment key={indice}>{parte}</Fragment>;
        }
        const { url, cauda } = separarPontuacaoFinal(parte);
        if (!ehUrlHttp(url)) {
          return <Fragment key={indice}>{parte}</Fragment>;
        }
        return (
          <Fragment key={indice}>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent underline underline-offset-[3px] hover:opacity-85"
            >
              {url}
            </a>
            {cauda}
          </Fragment>
        );
      })}
    </>
  );
}
