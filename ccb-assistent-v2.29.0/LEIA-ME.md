# CCB Assistent (v2.29)

Extensão Chrome para importar cadastros por CSV ou texto colado, localizar os alunos e preencher o formulário **Lançar Lições**. A pessoa confere e clica em **Salvar**; a extensão nunca salva sozinha.

## Instalar ou atualizar

1. Extraia a pasta da extensão do ZIP.
2. Abra `chrome://extensions` no Chrome e ative **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e selecione a pasta que contém `manifest.json`.
4. Para atualizar uma extensão já carregada dessa pasta, clique em **Recarregar** e atualize a página do sistema com `Ctrl+Shift+R`.

## Usar

Na aba **Planilha**, há somente duas entradas:

- **Carregar CSV:** escolha um arquivo com cabeçalho e os campos obrigatórios completos. Se estiver válido, ele substitui a fila atual e inicia o preenchimento.
- **Colar texto:** cole todos os cadastros de uma vez. Cada bloco começa com `Nome`; revise o conteúdo e clique em **Prosseguir** para validar e iniciar o preenchimento. Use **Apagar texto** para limpar a caixa.

A extensão navega até **G.E.M. > Alunos** se necessário, pesquisa cada aluno pelo nome completo, seleciona sua linha, abre **Adicionar Lições** e preenche a aba correspondente ao tipo. Confira cada ficha e clique em **Salvar**. Se não quiser salvar uma ficha, use **Pular sem salvar e ir para o próximo**.

O nome do aluno pode ser informado de forma parcial. Se a busca resultar em um único aluno, a extensão continua automaticamente. Se houver dois ou mais nomes parecidos, a extensão mostra uma lista para você escolher o aluno correto; após essa seleção única, ela abre a ficha e continua preenchendo as lições sozinha.

## Campos e tipos

Campos aceitos: Nome, Tipo, Data, Módulo, Lição, Página, Fase, Clave, Método, Nota, Hino, Voz, Escala, Observações e Autorizante. Intervalos podem ser escritos como `4 a 7`, `12 e 12` ou `4-7`. No texto colado, a data pode ser omitida e será usada a data de hoje.

O tipo pode ser informado ou inferido pelos campos: Nota indica Prova; Fase/Página/Clave indica MSA; Módulo indica MTS; Hino/Voz indica Hinário; Escala indica Escalas. Também aceita colunas de intervalo no CSV (`Fases` com `1 a 3`) ou colunas separadas (`fase_de`, `fase_ate`).

- **Prova:** data, método MSA/MTS, fases, nota, observações e autorizante.
- **Método:** data, método, páginas, lições, observações e autorizante.
- **Hinário:** data, hino, voz, observações e autorizante. Preenche Hino/Voz e aciona o botão `+`; confira se o hino apareceu na lista.
- **Escalas:** data, escala (se informada), observações e autorizante. O campo Escala não aparece como obrigatório na captura da ficha.
- **MSA/MTS:** preenche os campos definidos no CSV/texto e exibidos na ficha correspondente.

O autorizante precisa constar no texto ou CSV e corresponder a uma opção do sistema. A extensão não inventa esse dado.

## Limites e privacidade

- Confira cada ficha antes de salvar. O clique em **Salvar** é manual.
- Se o site alterar os campos ou o botão `+`, atualize a extensão e teste novamente antes de lançar dados.
- Os dados ficam em armazenamento local do Chrome. Compartilhe CSVs somente com quem pode ver esses nomes.
- A seleção de listas usa eventos de mouse seguidos de input/change; confira a opção destacada antes de salvar. No CSV, várias vozes podem ser separadas por espaço ou `|` (por exemplo, `Principal Alternativa`); a extensão repete Hino + Voz + `+` para cada voz.
