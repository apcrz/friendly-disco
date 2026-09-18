import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /**
   * Em desenvolvimento o Next bloqueia com 403 qualquer requisição a recurso
   * interno (`/_next/*`, `/__nextjs*`) vinda de uma origem que não seja
   * localhost ou o hostname com que o servidor subiu. Abrir `/glance` no
   * celular pelo IP da rede cai exatamente nesse caso: a página responde, mas
   * os chunks e o HMR voltam 403 e a tela fica quebrada.
   *
   * Os padrões casam octeto a octeto, da direita para a esquerda, e `*` vale
   * por um octeto — então `192.168.*.*` sobrevive a uma troca de IP por DHCP.
   * Só vale em `next dev`; `next start` não faz essa checagem.
   */
  allowedDevOrigins: [
    "192.168.*.*", // faixa doméstica mais comum
    "10.*.*.*", // a outra faixa privada que roteador caseiro usa
    "*.local", // acesso por nome mDNS, ex.: allan-possani.local
  ],
};

export default nextConfig;
