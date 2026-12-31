import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {},
  // Telas que viraram outras: links e avisos antigos continuam funcionando
  redirects: async () => [
    { source: "/sala-situacao", destination: "/bairros", permanent: false },
    { source: "/missoes", destination: "/pedidos", permanent: false },
    { source: "/memoria-mandato", destination: "/pedidos", permanent: false },
  ],
  env: {
    NEXT_PUBLIC_BUILD_ID: String(Date.now()),
  },
};

export default nextConfig;
