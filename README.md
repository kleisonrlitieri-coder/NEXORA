# NEXORA

## Transforme intenção em realização.

O NEXORA é um projeto de portfólio para organizar objetivos pessoais em jornadas práticas. Ele ajuda a transformar uma intenção ampla em etapas acompanháveis, definir uma próxima ação e registrar a evolução ao longo do caminho.

## O problema

Objetivos podem parecer difíceis de começar quando não estão divididos em passos claros. O NEXORA reúne objetivos, etapas e registros de progresso em uma interface simples, para facilitar a organização e a retomada de cada jornada.

## Funcionalidades

- Criar, editar e excluir objetivos.
- Pausar, retomar, concluir e reabrir objetivos.
- Criar, editar, reordenar, concluir, reabrir e excluir etapas de uma jornada.
- Definir uma próxima ação por objetivo, vinculada a uma etapa ou sem vínculo.
- Registrar notas de progresso e consultar o histórico da jornada.
- Consultar objetivos ativos, pausados e concluídos na visão geral.
- Receber mensagens de boas-vindas e personalizar opcionalmente como o sistema chama você.
- Validar os dados e informar falhas de persistência.

## Tecnologias

- HTML
- CSS
- JavaScript puro

O projeto não requer frameworks, bibliotecas ou serviços externos.

## Experiência visual

O NEXORA usa uma identidade Dark Premium Futurista, com detalhes em azul elétrico e violeta. A interface se adapta a computadores, tablets e smartphones, com foco visível, suporte à navegação por teclado e respeito à preferência por movimento reduzido do sistema.

## Executar localmente

Não é necessário instalar dependências. Abra o arquivo `index.html` em um navegador moderno.

## Executar os testes

Com o Node.js instalado, execute na raiz do projeto:

```powershell
node --test .\tests\app.test.js
```

Para verificar a sintaxe dos arquivos JavaScript:

```powershell
node --check .\js\app.js
node --check .\tests\app.test.js
```

## Armazenamento e privacidade

Os objetivos e as preferências são armazenados localmente no `localStorage` do navegador. O projeto não possui contas nem sincronização entre dispositivos; os dados não são compartilhados automaticamente entre navegadores ou equipamentos. Não há envio do nome ou dos dados das jornadas para um servidor pelo aplicativo.

## Estrutura do projeto

```text
NEXORA/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── app.js
├── tests/
│   └── app.test.js
├── .gitignore
├── LICENSE
└── README.md
```

## Licença

Distribuído sob a [Licença MIT](LICENSE).
