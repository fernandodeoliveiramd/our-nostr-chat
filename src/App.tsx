import { useEffect } from "react";
import { BannerAdminNaoConfigurado } from "./componentes/BannerAdminNaoConfigurado";
import { CabecalhoApp, telaTemCabecalho } from "./componentes/CabecalhoApp";
import { ehContaAdmin, useContaStore } from "./stores/conta";
import { resolverTelaPermitida } from "./stores/guardas";
import { useNavegacaoStore } from "./stores/navegacao";
import { TelaBoasVindas } from "./telas/boas-vindas/TelaBoasVindas";
import { TelaCompositor } from "./telas/compositor/TelaCompositor";
import { TelaConta } from "./telas/conta/TelaConta";
import { TelaEspera } from "./telas/espera/TelaEspera";
import { TelaFeed } from "./telas/feed/TelaFeed";
import { TelaPedidos } from "./telas/pedidos/TelaPedidos";
import { TelaPublicacao } from "./telas/publicacao/TelaPublicacao";

export function App() {
  const telaPedida = useNavegacaoStore((s) => s.telaAtual);
  const tema = useNavegacaoStore((s) => s.tema);
  const publicacaoAtualId = useNavegacaoStore((s) => s.publicacaoAtualId);
  const substituirPara = useNavegacaoStore((s) => s.substituirPara);
  const inicializar = useContaStore((s) => s.inicializar);

  const inicializado = useContaStore((s) => s.inicializado);
  const pubkey = useContaStore((s) => s.pubkey);
  const aprovado = useContaStore((s) => s.aprovado);
  const pedidoEnviado = useContaStore((s) => s.pedidoEnviado);
  const semConexao = useContaStore((s) => s.semConexao);
  const processandoEntrada = useContaStore((s) => s.processandoEntrada);

  useEffect(() => {
    void inicializar();
  }, [inicializar]);

  const telaAtual = resolverTelaPermitida(telaPedida, {
    inicializado,
    temConta: Boolean(pubkey),
    aprovado,
    pedidoEnviado,
    semConexao,
    processandoEntrada,
    ehAdmin: ehContaAdmin(pubkey),
    temPublicacaoAberta: Boolean(publicacaoAtualId),
  });

  // Corrige a barra de endereço quando a tela pedida não é permitida
  useEffect(() => {
    if (telaAtual !== telaPedida) {
      if (telaPedida === "compositor") {
        useNavegacaoStore.getState().limparTextoCompartilhado();
      }
      substituirPara(telaAtual);
    }
  }, [telaAtual, telaPedida, substituirPara]);

  // Atualiza <meta name="theme-color"> conforme tela e tema (IDENTIDADE.md §2.3)
  useEffect(() => {
    if (typeof document === "undefined") return;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    const telaEntrada =
      !inicializado || telaAtual === "boas-vindas" || telaAtual === "espera";
    const cor = telaEntrada
      ? "#FF4278"
      : tema === "escuro"
        ? "#111113"
        : "#FFFFFF";
    meta.setAttribute("content", cor);
  }, [inicializado, telaAtual, tema]);

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <BannerAdminNaoConfigurado />
      {inicializado && telaTemCabecalho(telaAtual) && (
        <CabecalhoApp tela={telaAtual} />
      )}
      <main>
        {!inicializado ? (
          <div className="flex min-h-dvh items-center justify-center px-4 text-sm text-muted-foreground">
            Carregando...
          </div>
        ) : (
          <>
            {telaAtual === "boas-vindas" && <TelaBoasVindas />}
            {telaAtual === "espera" && <TelaEspera />}
            {telaAtual === "feed" && <TelaFeed />}
            {telaAtual === "compositor" && <TelaCompositor />}
            {telaAtual === "publicacao" && <TelaPublicacao />}
            {telaAtual === "conta" && <TelaConta />}
            {telaAtual === "pedidos" && <TelaPedidos />}
          </>
        )}
      </main>
    </div>
  );
}
