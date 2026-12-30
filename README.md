# FailureTools

Revisão local de configurações de projetos e páginas HTML servidas por HTTPS. Cada alerta inclui uma prioridade, um identificador e uma ação sugerida. A ferramenta funciona sem dependências externas, telemetria ou cadastro.

## Interface em português

Baixe o repositório e abra index.html com os arquivos JS e CSS na mesma pasta. Se o navegador restringir arquivos locais, use um servidor local na pasta do FailureTools, por exemplo `python -m http.server 8080 --bind 127.0.0.1`, e abra http://127.0.0.1:8080. Use **Testar com exemplo** para conhecer cada modo.

- **Projeto** — escolha a raiz de uma pasta que você mantém. O navegador enumera os nomes, inclusive de subpastas. O aplicativo compara nomes predefinidos sem ler o conteúdo dos arquivos. Em projetos grandes, prefira a CLI.
- **Site HTTPS** — nas ferramentas do navegador, abra Rede, selecione o documento HTML final do seu site e copie apenas os cabeçalhos de resposta. Remova cookies, tokens e dados pessoais antes de colar. O aplicativo não consulta URLs.
- **Salvar JSON** — exporta controles, prioridades e recomendações sem incluir caminhos de entrada, cabeçalhos originais ou valores privados. Use **Limpar** para descartar a análise na página.

## Terminal

Use Node.js 22 ou superior e execute na pasta do FailureTools.

```bash
node cli.js projeto /caminho/do/projeto
node cli.js projeto . --json
node cli.js site --json < resposta.txt
node --test audit.test.js
```

A saída 0 indica ausência de alertas altos, 1 indica erro de uso ou entrada e 2 indica pelo menos um alerta alto. Em automação, trate 1 e 2 separadamente. O relatório vai para a saída padrão. Limite de entrada HTTP de 65.536 unidades de texto UTF-16.

## Cobertura

| Código | Controle observado |
| --- | --- |
| PR01–PR04 | Política de segurança, .gitignore, arquivos locais de ambiente e configuração de atualizações |
| JS01 | Arquivo de versões fixadas quando há package.json |
| DK01 | Lista de exclusões quando há Dockerfile |
| WEB01 | HSTS com max-age positivo |
| WEB02 | CSP com diretiva script-src ou default-src |
| WEB03 | X-Content-Type-Options com nosniff |
| WEB04 | Referrer-Policy explícita entre as opções recomendadas |
| WEB05 | Diretiva frame-ancestors ou X-Frame-Options restritivo |

A prioridade alta sinaliza revisão de HSTS ou CSP conforme a política desta ferramenta. Não representa CVSS. Uma diretiva presente pode ter valores inadequados. O programa não valida certificados, força das políticas, conteúdo dos arquivos, rastreamento pelo Git ou controles centrais da organização. Cookies são ignorados. A ausência de alertas não certifica a segurança do sistema. Confira o resultado no contexto antes de alterar produção.

Use em materiais próprios ou autorizados. Licença MIT.
