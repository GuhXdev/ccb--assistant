# CCB Assistent

Extensão para Chrome que importa CSV ou texto e preenche fichas de lições no Sistema de Administração Musical.

## Instalar sem modo desenvolvedor

A instalação sem modo desenvolvedor é feita pela **Chrome Web Store**. O ZIP deste repositório está preparado para envio à loja, mas a extensão ainda não foi publicada nem aprovada. Até existir um link oficial da loja, não há instalação sem modo desenvolvedor disponível. Não instale pacotes enviados por terceiros.

Quando a publicação estiver aprovada:

1. Abra o link oficial da Chrome Web Store fornecido pelo publicador.
2. Confira que o nome é **CCB Assistent** e que o publicador é confiável.
3. Clique em **Usar no Chrome** e confirme em **Adicionar extensão**.
4. Acesse https://musical.congregacao.org.br/ e entre na sua conta.
5. Abra a página de alunos e use o painel **CCB Assistent** para importar um CSV ou colar o texto.
6. Revise os campos preenchidos. O clique em **Salvar** continua manual.

## Instalar para teste com modo desenvolvedor

Use estes passos para instalar a versão deste repositório manualmente. O modo desenvolvedor precisa permanecer ligado para essa instalação.

1. Baixe `ccb-assistent-v2.19.0.zip` deste repositório. Na página do arquivo no GitHub, clique em **Download raw** (ou em **Code > Download ZIP** para baixar o repositório inteiro).
2. No Windows, clique com o botão direito no ZIP baixado e escolha **Extrair tudo...**. No Mac, dê dois cliques no ZIP.
3. Abra a pasta extraída. Se baixou o repositório inteiro, entre na pasta `ccb-assistent-github`. Localize o ZIP `ccb-assistent-v2.19.0.zip`, extraia-o também e abra a pasta resultante.
4. Confira que `manifest.json` está diretamente dentro da pasta que você vai carregar. Se houver uma pasta dentro da outra, escolha a pasta interna que contém `manifest.json`.
5. No Chrome, digite `chrome://extensions` na barra de endereço e pressione Enter.
6. Ligue **Modo do desenvolvedor** no canto superior direito.
7. Clique em **Carregar sem compactação**.
8. Selecione a pasta que contém `manifest.json` e confirme em **Selecionar pasta**.
9. A extensão **CCB Assistent** deve aparecer na lista. Fixe-a pela peça de quebra-cabeça do Chrome, se quiser acesso rápido.
10. Acesse https://musical.congregacao.org.br/, entre na sua conta e atualize a página.

Para atualizar uma instalação manual, baixe e extraia a nova versão. Em `chrome://extensions`, remova a versão antiga ou carregue a pasta atualizada, depois atualize a página do sistema musical.

## Arquivos

- `ccb-assistent-v2.19.0.zip`: pacote para envio à Chrome Web Store, com `manifest.json` na raiz.

## Privacidade e uso

A extensão atua em `https://musical.congregacao.org.br/`. Os dados inseridos são processados no navegador e podem ser guardados localmente pelo Chrome para manter a fila. A extensão não clica em Salvar; revise cada ficha e salve no próprio sistema.

Antes de distribuir pela Chrome Web Store, o publicador deve completar os dados da loja, publicar uma política de privacidade acessível e enviar a extensão para revisão.

## Versão

2.19.0