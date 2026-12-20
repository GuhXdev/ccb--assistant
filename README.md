# CCB Assistent 2.29.0

Extensão Chrome que importa CSV ou texto e preenche as abas MTS, MSA, Prova, Método, Hinário e Escalas no Sistema de Administração Musical. Opções de lista recebem eventos de mouse. A revisão e o clique em **Salvar** continuam manuais.

## Instalar sem modo desenvolvedor

A instalação sem modo desenvolvedor depende da Chrome Web Store. A extensão ainda não foi publicada/aprovada; por enquanto não existe link oficial de instalação.

## Instalar para teste com modo desenvolvedor

1. Na página do repositório no GitHub, clique em **Code > Download ZIP** e extraia o arquivo. Também pode baixar `ccb-assistent-v2.28.0.zip` e extraí-lo.
2. Abra a pasta extraída e localize `manifest.json`. Se estiver dentro de uma pasta interna, use essa pasta interna.
3. No Chrome, abra `chrome://extensions`.
4. Ative **Modo do desenvolvedor**.
5. Clique em **Carregar sem compactação** e escolha a pasta que contém `manifest.json`.
6. Acesse https://musical.congregacao.org.br/, entre na sua conta e atualize a página.

## Usar CSV ou texto

No painel CCB Assistent, abra **Planilha**. Escolha **Carregar CSV** ou cole os cadastros e clique em **Prosseguir**. O tipo pode vir na coluna `tipo`/linha `Tipo`; quando faltar, a extensão infere pelos campos. O arquivo `modelo.csv` mostra as colunas aceitas.

Para lançar o mesmo hino em várias vozes, separe os nomes na coluna `voz` por espaço ou `|`. Exemplo: `Principal Alternativa`. A extensão repete Hino, Voz e o botão **+** para cada voz. Confira os hinos adicionados antes de clicar em **Salvar**.

## Privacidade

Os dados dos cadastros são processados no navegador e guardados localmente pelo Chrome para manter a fila. A extensão atua em `musical.congregacao.org.br` e não envia a fila a outros servidores.
