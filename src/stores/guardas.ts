import type { RotaTela } from "./navegacao";

export interface EstadoParaGuarda {
  inicializado: boolean;
  temConta: boolean;
  aprovado: boolean;
  pedidoEnviado: boolean;
  semConexao: boolean;
  processandoEntrada: boolean;
  ehAdmin: boolean;
  temPublicacaoAberta: boolean;
}

const TELAS_DE_ENTRADA: ReadonlyArray<RotaTela> = ["boas-vindas", "espera"];

/**
 * Guardas de rota: devolve a tela que a pessoa pode ver no estado atual.
 * Se for diferente da pedida (por exemplo, digitada na barra de endereço), a tela pedida
 * é trocada pela devolvida.
 */
export function resolverTelaPermitida(
  tela: RotaTela,
  e: EstadoParaGuarda,
): RotaTela {
  // Antes de ler a conta do aparelho não dá para decidir nada
  if (!e.inicializado) return tela;

  if (!e.temConta) return "boas-vindas";

  if (e.aprovado) {
    if (TELAS_DE_ENTRADA.includes(tela)) return "feed";
    if (tela === "pedidos" && !e.ehAdmin) return "feed";
    if (tela === "publicacao" && !e.temPublicacaoAberta) return "feed";
    return tela;
  }

  // Tem conta, mas ainda não foi aprovada
  if (tela === "boas-vindas") {
    // Enquanto o pedido está sendo enviado a tela precisa continuar visível
    if (e.processandoEntrada || !e.pedidoEnviado) return tela;
    return "espera";
  }
  // Sem conexão não dá para saber: quem compartilhou de outro app mantém o compositor
  if (e.semConexao && tela === "compositor") return tela;
  return e.pedidoEnviado ? "espera" : "boas-vindas";
}
