/* =================================
   1. ARMAZENAMENTO DOS OBJETIVOS
================================= */

// Nome usado para identificar os dados no navegador
const CHAVE_ARMAZENAMENTO = "nexora_objetivos";
const CHAVE_PREFERENCIAS = "nexora_preferencias";

// Array que receberá os objetivos
let objetivos = [];
let armazenamentoPronto = false;
let preferencias = {
    name: "",
    promptDismissed: false
};
let objetivoEmEdicaoId = null;
let estadoVazioAntesFormulario = false;
let jornadaAbertaId = null;
let etapaEmEdicaoId = null;
let proximaAcaoEmEdicao = false;
let exclusaoEtapaPendenteId = null;

// Dados fictícios utilizados na primeira execução
const dadosIniciais = [

    {
        id: "objetivo-001",
        title: "Aprender desenvolvimento web",
        status: "active",

        stages: [
            {
                id: "etapa-001",
                title: "HTML e CSS",
                completedAt: "2026-11-20T15:00:00.000Z"
            },
            {
                id: "etapa-002",
                title: "JavaScript",
                completedAt: null
            },
            {
                id: "etapa-003",
                title: "Git e GitHub",
                completedAt: null
            }
        ],

        nextAction: {
            text: "Estudar arrays e objetos",
            stageId: "etapa-002"
        },

        history: []
    },

    {
        id: "objetivo-002",
        title: "Criar meu primeiro portfólio",
        status: "active",

        stages: [],

        nextAction: null,

        history: []
    },

    {
        id: "objetivo-003",
        title: "Estudar banco de dados",
        status: "paused",

        stages: [
            {
                id: "etapa-004",
                title: "Revisar comandos SQL",
                completedAt: null
            }
        ],

        nextAction: null,

        history: []
    }

];


/* =================================
   2. INICIALIZAÇÃO DA APLICAÇÃO
================================= */
document.addEventListener("DOMContentLoaded", function () {

    console.log("NEXORA iniciado com sucesso!");

    if (carregarObjetivos()) {
        apresentarObjetivos();
    }

    carregarPreferencias();
    configurarPersonalizacao();
    apresentarBoasVindas();
    configurarFormularioObjetivo();
    configurarJornada();

});

function obterSaudacao(horaLocal = new Date().getHours()) {

    if (horaLocal >= 5 && horaLocal < 12) {
        return "Bom dia";
    }

    if (horaLocal >= 12 && horaLocal < 18) {
        return "Boa tarde";
    }

    return "Boa noite";

}


function carregarPreferencias() {

    try {

        const dadosSalvos = localStorage.getItem(CHAVE_PREFERENCIAS);

        if (dadosSalvos === null) {
            preferencias = {
                name: "",
                promptDismissed: false
            };
            return true;
        }

        const dadosConvertidos = JSON.parse(dadosSalvos);

        if (dadosConvertidos === null ||
            typeof dadosConvertidos !== "object" ||
            Array.isArray(dadosConvertidos) ||
            typeof dadosConvertidos.name !== "string" ||
            typeof dadosConvertidos.promptDismissed !== "boolean") {
            throw new Error("Preferências salvas em formato inválido.");
        }

        preferencias = {
            name: dadosConvertidos.name.trim(),
            promptDismissed: dadosConvertidos.promptDismissed
        };

        return true;

    } catch (erro) {

        console.error("Erro ao carregar preferências:", erro);
        preferencias = {
            name: "",
            promptDismissed: true
        };
        mostrarFeedbackPreferencias(
            "Não foi possível carregar a personalização. " +
            "Você pode continuar usando suas jornadas sem nome.",
            "error"
        );

        return false;

    }

}


function apresentarBoasVindas() {

    const saudacao = obterSaudacao();
    const mensagemSaudacao = preferencias.name
        ? `${saudacao}, ${preferencias.name}.`
        : `${saudacao}.`;

    document.querySelector("#welcome-greeting").textContent =
        mensagemSaudacao;
    document.querySelector("#welcome-message").textContent =
        "Que bom ter você por aqui. Siga no seu ritmo.";
    document.querySelector("#btn-personalizar-saudacao").textContent =
        preferencias.name
            ? "Editar saudação"
            : "Personalizar saudação";

    const formulario = document.querySelector("#form-preferencias");
    const botaoAbrir = document.querySelector(
        "#btn-personalizar-saudacao"
    );
    const botaoAgoraNao = document.querySelector("#btn-agora-nao");
    const botaoApagar = document.querySelector("#btn-apagar-nome");
    const botaoCancelar = document.querySelector(
        "#btn-cancelar-personalizacao"
    );

    formulario.hidden = preferencias.promptDismissed;
    botaoAbrir.hidden = !formulario.hidden;
    botaoAbrir.setAttribute(
        "aria-expanded",
        String(!formulario.hidden)
    );
    botaoAgoraNao.hidden = preferencias.promptDismissed;
    botaoCancelar.hidden = !preferencias.promptDismissed;
    botaoApagar.hidden = !preferencias.name;

    document.querySelector("#preferencias-nome").value =
        preferencias.name;

}


function configurarPersonalizacao() {

    const botaoAbrir = document.querySelector(
        "#btn-personalizar-saudacao"
    );
    const botaoAgoraNao = document.querySelector("#btn-agora-nao");
    const botaoApagar = document.querySelector("#btn-apagar-nome");
    const botaoCancelar = document.querySelector(
        "#btn-cancelar-personalizacao"
    );
    const formulario = document.querySelector("#form-preferencias");
    const campoNome = document.querySelector("#preferencias-nome");

    botaoAbrir.addEventListener("click", function () {
        limparFeedbackPreferencias();
        campoNome.value = preferencias.name;
        formulario.hidden = false;
        botaoAbrir.hidden = true;
        botaoAbrir.setAttribute("aria-expanded", "true");
        botaoAgoraNao.hidden = true;
        botaoCancelar.hidden = false;
        botaoApagar.hidden = !preferencias.name;
        campoNome.focus();
    });

    formulario.addEventListener("submit", function (evento) {
        evento.preventDefault();
        salvarPersonalizacao(campoNome.value.trim());
    });

    botaoAgoraNao.addEventListener("click", function () {
        const salvo = persistirPreferencias({
            name: preferencias.name,
            promptDismissed: true
        });

        if (salvo) {
            apresentarBoasVindas();
            mostrarFeedbackPreferencias(
                "Tudo bem. Você pode personalizar a saudação quando quiser.",
                "success"
            );
        } else {
            preferencias.promptDismissed = true;
            fecharFormularioPersonalizacao();
        }

        botaoAbrir.focus();
    });

    botaoCancelar.addEventListener("click", function () {
        limparFeedbackPreferencias();
        fecharFormularioPersonalizacao();
        botaoAbrir.focus();
    });

    botaoApagar.addEventListener("click", function () {
        const salvo = persistirPreferencias({
            name: "",
            promptDismissed: true
        });

        if (salvo) {
            apresentarBoasVindas();
            mostrarFeedbackPreferencias(
                "Nome apagado. A saudação continuará sem nome.",
                "success"
            );
            botaoAbrir.focus();
        }
    });

}


function salvarPersonalizacao(nome) {

    const salvo = persistirPreferencias({
        name: nome,
        promptDismissed: true
    });

    if (!salvo) {
        return false;
    }

    apresentarBoasVindas();
    mostrarFeedbackPreferencias(
        nome
            ? "Saudação personalizada salva neste navegador."
            : "Personalização salva. A saudação continuará sem nome.",
        "success"
    );
    document.querySelector("#btn-personalizar-saudacao").focus();

    return true;

}


function persistirPreferencias(preferenciasAtualizadas) {

    const preferenciasNormalizadas = {
        name: preferenciasAtualizadas.name.trim(),
        promptDismissed: preferenciasAtualizadas.promptDismissed
    };

    try {
        localStorage.setItem(
            CHAVE_PREFERENCIAS,
            JSON.stringify(preferenciasNormalizadas)
        );
    } catch (erro) {
        console.error("Erro ao salvar preferências:", erro);
        mostrarFeedbackPreferencias(
            "Não foi possível salvar a personalização. " +
            "Suas jornadas continuam disponíveis; tente novamente.",
            "error"
        );
        return false;
    }

    preferencias = preferenciasNormalizadas;
    return true;

}


function fecharFormularioPersonalizacao() {

    const formulario = document.querySelector("#form-preferencias");
    const botaoAbrir = document.querySelector(
        "#btn-personalizar-saudacao"
    );

    formulario.hidden = true;
    botaoAbrir.hidden = false;
    botaoAbrir.setAttribute("aria-expanded", "false");

}


function limparFeedbackPreferencias() {

    const feedback = document.querySelector("#feedback-preferencias");
    feedback.textContent = "";
    feedback.hidden = true;
    feedback.classList.remove(
        "welcome-panel__feedback--success",
        "welcome-panel__feedback--error"
    );

}


function mostrarFeedbackPreferencias(mensagem, tipo) {

    const feedback = document.querySelector("#feedback-preferencias");
    feedback.textContent = mensagem;
    feedback.classList.remove(
        "welcome-panel__feedback--success",
        "welcome-panel__feedback--error"
    );
    feedback.classList.add(`welcome-panel__feedback--${tipo}`);
    feedback.hidden = false;

}


function configurarFormularioObjetivo() {

    const botaoAbrir = document.querySelector(
        "#btn-novo-objetivo"
    );

    const botaoCancelar = document.querySelector(
        "#btn-cancelar-objetivo"
    );

    const formulario = document.querySelector(
        "#formulario-objetivo"
    );

    const formObjetivo = document.querySelector(
        "#form-objetivo"
    );

    const campoTitulo = document.querySelector(
        "#objetivo-titulo"
    );

    const campoDescricao = document.querySelector(
        "#objetivo-descricao"
    );

    botaoAbrir.addEventListener("click", function () {

        if (!formulario.hidden) {
            campoTitulo.focus();
            return;
        }

        abrirFormularioObjetivo();

    });

    botaoCancelar.addEventListener("click", function () {

        if (objetivoEmEdicaoId !== null) {
            fecharFormularioObjetivo(objetivoEmEdicaoId, "edit");
        } else {
            fecharFormularioObjetivo();
        }

    });

    campoTitulo.addEventListener("input", function () {

        if (campoTitulo.value.trim()) {
            campoTitulo.removeAttribute("aria-invalid");
            limparFeedbackObjetivo();
        }

    });

    formObjetivo.addEventListener("submit", function (evento) {

        evento.preventDefault();
        limparFeedbackObjetivo();

        if (!armazenamentoPronto) {
            mostrarFeedbackObjetivo(
                "Não foi possível carregar e validar os dados existentes. " +
                "O cadastro está bloqueado para preservar seus dados.",
                "error"
            );
            return;
        }

        const titulo = campoTitulo.value.trim();
        const descricao = campoDescricao.value.trim();

        if (!titulo) {
            campoTitulo.setAttribute("aria-invalid", "true");
            mostrarFeedbackObjetivo(
                "Informe um título que contenha letras ou números.",
                "error"
            );
            campoTitulo.focus();
            return;
        }

        campoTitulo.removeAttribute("aria-invalid");

        const agora = new Date().toISOString();
        let objetivosAtualizados;
        let mensagemSucesso;

        if (objetivoEmEdicaoId !== null) {
            const objetivoExistente = objetivos.find(function (objetivo) {
                return objetivo.id === objetivoEmEdicaoId;
            });

            if (!objetivoExistente) {
                mostrarFeedbackObjetivo(
                    "O objetivo não foi encontrado. Seus dados foram mantidos.",
                    "error"
                );
                return;
            }

            const objetivoAtualizado = Object.assign({}, objetivoExistente, {
                title: titulo,
                updatedAt: agora
            });

            if (descricao) {
                objetivoAtualizado.description = descricao;
            } else {
                delete objetivoAtualizado.description;
            }

            objetivosAtualizados = objetivos.map(function (objetivo) {
                return objetivo.id === objetivoEmEdicaoId
                    ? objetivoAtualizado
                    : objetivo;
            });
            mensagemSucesso = `Objetivo "${titulo}" atualizado com sucesso.`;
        } else {
            const novoObjetivo = {
                id: gerarIdObjetivo(),
                title: titulo,
                status: "active",
                stages: [],
                nextAction: null,
                history: [],
                completedAt: null,
                updatedAt: agora
            };

            if (descricao) {
                novoObjetivo.description = descricao;
            }

            objetivosAtualizados = objetivos.concat(novoObjetivo);
            mensagemSucesso = `Objetivo "${titulo}" cadastrado com sucesso.`;
        }

        if (!salvarObjetivos(objetivosAtualizados)) {
            mostrarFeedbackObjetivo(
                "Não foi possível salvar as alterações. " +
                "Seus dados foram mantidos; tente novamente.",
                "error"
            );
            return;
        }

        objetivos = objetivosAtualizados;
        apresentarObjetivos();

        if (objetivoEmEdicaoId !== null) {
            fecharFormularioObjetivo(objetivoEmEdicaoId, "title");
        } else {
            fecharFormularioObjetivo();
        }

        mostrarFeedbackObjetivo(mensagemSucesso, "success");

    });

}


function configurarJornada() {

    document.querySelector("#btn-voltar-visao-geral")
        .addEventListener("click", fecharJornada);

    document.querySelector("#btn-adicionar-etapa")
        .addEventListener("click", function () {
            abrirFormularioEtapa();
        });

    document.querySelector("#btn-cancelar-etapa")
        .addEventListener("click", function () {
            fecharFormularioEtapa();
        });

    document.querySelector("#btn-definir-proxima-acao")
        .addEventListener("click", function () {
            abrirFormularioProximaAcao();
        });

    document.querySelector("#btn-editar-proxima-acao")
        .addEventListener("click", function () {
            abrirFormularioProximaAcao();
        });

    document.querySelector("#btn-remover-proxima-acao")
        .addEventListener("click", removerProximaAcao);

    document.querySelector("#btn-cancelar-proxima-acao")
        .addEventListener("click", function () {
            fecharFormularioProximaAcao();
        });

    document.querySelector("#form-proxima-acao")
        .addEventListener("submit", function (evento) {
            evento.preventDefault();
            limparFeedbackJornada();

            const campoTexto = document.querySelector("#proxima-acao-texto");
            const seletorEtapa = document.querySelector("#proxima-acao-etapa");

            if (!salvarProximaAcao(campoTexto.value, seletorEtapa.value)) {
                if (!textoValido(campoTexto.value.trim())) {
                    campoTexto.setAttribute("aria-invalid", "true");
                    campoTexto.focus();
                }
                return;
            }

            campoTexto.removeAttribute("aria-invalid");
            fecharFormularioProximaAcao(false);
        });

    document.querySelector("#proxima-acao-texto")
        .addEventListener("input", function (evento) {
            if (evento.target.value.trim()) {
                evento.target.removeAttribute("aria-invalid");
                limparFeedbackJornada();
            }
        });

    document.querySelectorAll("[data-delete-resolution]")
        .forEach(function (botao) {
            botao.addEventListener("click", function () {
                resolverExclusaoEtapa(
                    botao.getAttribute("data-delete-resolution")
                );
            });
        });

    document.querySelector("#btn-cancelar-exclusao-etapa")
        .addEventListener("click", cancelarResolucaoExclusaoEtapa);

    document.querySelector("#etapa-titulo")
        .addEventListener("input", function (evento) {
            if (evento.target.value.trim()) {
                evento.target.removeAttribute("aria-invalid");
                limparFeedbackJornada();
            }
        });

    document.querySelector("#form-etapa")
        .addEventListener("submit", function (evento) {
            evento.preventDefault();
            limparFeedbackJornada();

            const titulo = document.querySelector("#etapa-titulo");
            if (!salvarEtapa(etapaEmEdicaoId, titulo.value)) {
                if (!textoValido(titulo.value.trim())) {
                    titulo.setAttribute("aria-invalid", "true");
                    titulo.focus();
                }
                return;
            }

            titulo.removeAttribute("aria-invalid");
            fecharFormularioEtapa(false);
        });

    document.querySelector("#form-historico-nota")
        .addEventListener("submit", function (evento) {
            evento.preventDefault();
            limparFeedbackJornada();

            const campoNota = document.querySelector("#historico-nota-texto");
            if (!adicionarNotaProgresso(campoNota.value)) {
                if (!textoValido(campoNota.value.trim())) {
                    campoNota.setAttribute("aria-invalid", "true");
                    campoNota.focus();
                }
                return;
            }

            campoNota.removeAttribute("aria-invalid");
            campoNota.value = "";
        });

    document.querySelector("#historico-nota-texto")
        .addEventListener("input", function (evento) {
            if (evento.target.value.trim()) {
                evento.target.removeAttribute("aria-invalid");
                limparFeedbackJornada();
            }
        });

}


function abrirJornada(idObjetivo) {

    const objetivo = objetivos.find(function (item) {
        return item.id === idObjetivo;
    });

    if (!objetivo) {
        return false;
    }

    jornadaAbertaId = idObjetivo;
    document.querySelector("#overview-view").hidden = true;
    document.querySelector("#journey-detail").hidden = false;
    apresentarDetalheJornada();
    document.querySelector("#journey-title").focus();

    return true;

}


function fecharJornada() {

    const idObjetivo = jornadaAbertaId;
    document.querySelector("#journey-detail").hidden = true;
    document.querySelector("#overview-view").hidden = false;
    fecharFormularioEtapa(false);
    fecharFormularioProximaAcao(false);
    fecharPainelResolucaoExclusao();
    jornadaAbertaId = null;

    const cartao = localizarCartaoObjetivo(idObjetivo);
    const linkJornada = cartao
        ? cartao.querySelector("[data-objective-link]")
        : null;

    if (linkJornada) {
        linkJornada.focus();
    } else {
        document.querySelector("#btn-novo-objetivo").focus();
    }

}


function apresentarDetalheJornada() {

    const objetivo = objetivos.find(function (item) {
        return item.id === jornadaAbertaId;
    });

    if (!objetivo) {
        return false;
    }

    const nomesEstados = {
        active: "Em andamento",
        paused: "Pausado",
        completed: "Concluído"
    };
    const titulo = document.querySelector("#journey-title");
    const descricao = document.querySelector("[data-journey-description]");
    const lista = document.querySelector("#journey-stage-list");
    const estadoVazio = document.querySelector("[data-stages-empty]");
    const etapaAtual = obterEtapaAtual(objetivo);

    titulo.textContent = objetivo.title;
    document.querySelector("[data-journey-status]").textContent =
        nomesEstados[objetivo.status];
    descricao.textContent = objetivo.description || "";
    descricao.hidden = !objetivo.description;

    const resumoEtapaAtual = document.querySelector("[data-current-stage]");
    resumoEtapaAtual.hidden = !etapaAtual;
    document.querySelector("[data-current-stage-title]").textContent =
        etapaAtual ? etapaAtual.title : "";

    apresentarProximaAcao(objetivo);
    apresentarHistorico(objetivo);

    lista.replaceChildren();
    estadoVazio.hidden = objetivo.stages.length > 0;
    lista.hidden = objetivo.stages.length === 0;

    objetivo.stages.forEach(function (etapa, indice) {
        lista.appendChild(criarCartaoEtapa(etapa, indice, objetivo));
    });

    return true;

}


function apresentarProximaAcao(objetivo) {

    const possuiAcao = objetivo.nextAction !== null;
    const acaoVazia = document.querySelector("[data-next-action-empty]");
    const resumo = document.querySelector("[data-next-action-summary]");
    const botaoDefinir = document.querySelector("#btn-definir-proxima-acao");

    acaoVazia.hidden = possuiAcao;
    resumo.hidden = !possuiAcao;
    botaoDefinir.hidden = possuiAcao;

    if (!possuiAcao) {
        return;
    }

    document.querySelector("[data-next-action-text]").textContent =
        objetivo.nextAction.text;

    const etapa = objetivo.nextAction.stageId === null
        ? null
        : objetivo.stages.find(function (item) {
            return item.id === objetivo.nextAction.stageId;
        });
    document.querySelector("[data-next-action-stage]").textContent = etapa
        ? `Etapa vinculada: ${etapa.title}`
        : "Sem etapa vinculada";

}


function apresentarHistorico(objetivo) {

    const lista = document.querySelector("#journey-history-list");
    const estadoVazio = document.querySelector("[data-history-empty]");
    const nomesTipos = {
        note: "Nota de progresso",
        stage_completed: "Etapa concluída",
        objective_completed: "Objetivo concluído",
        objective_reopened: "Objetivo reaberto"
    };
    const registrosOrdenados = objetivo.history
        .map(function (registro, indice) {
            return { registro, indice };
        })
        .sort(function (a, b) {
            const diferenca = Date.parse(b.registro.createdAt) -
                Date.parse(a.registro.createdAt);
            return diferenca || a.indice - b.indice;
        });

    lista.replaceChildren();
    estadoVazio.hidden = registrosOrdenados.length > 0;
    lista.hidden = registrosOrdenados.length === 0;

    registrosOrdenados.forEach(function (item) {
        const registro = item.registro;
        const entrada = document.createElement("li");
        const artigo = document.createElement("article");
        const tipo = document.createElement("p");
        const data = document.createElement("time");
        const texto = document.createElement("p");

        entrada.className = "journey-history__item";
        artigo.className =
            `journey-history__entry journey-history__entry--${registro.type}`;
        tipo.className = "journey-history__type";
        tipo.textContent = nomesTipos[registro.type];
        data.className = "journey-history__date";
        data.setAttribute("datetime", registro.createdAt);
        data.textContent = new Date(registro.createdAt).toLocaleString("pt-BR");
        texto.className = "journey-history__text";
        texto.textContent = registro.text;

        artigo.appendChild(tipo);
        artigo.appendChild(data);
        artigo.appendChild(texto);
        entrada.appendChild(artigo);
        lista.appendChild(entrada);
    });

}


function preencherSeletorEtapas(seletor, objetivo, etapaSelecionadaId) {

    const opcoes = [];
    const opcaoSemEtapa = document.createElement("option");
    opcaoSemEtapa.value = "";
    opcaoSemEtapa.textContent = "Sem etapa vinculada";
    opcoes.push(opcaoSemEtapa);

    objetivo.stages.forEach(function (etapa) {
        const opcao = document.createElement("option");
        opcao.value = etapa.id;
        opcao.textContent = etapa.title;
        opcoes.push(opcao);
    });

    seletor.replaceChildren.apply(seletor, opcoes);
    seletor.value = etapaSelecionadaId === null ? "" : etapaSelecionadaId;

}


function abrirFormularioProximaAcao() {

    const formulario = document.querySelector("#formulario-proxima-acao");
    const campoTexto = document.querySelector("#proxima-acao-texto");
    const objetivo = objetivos.find(function (item) {
        return item.id === jornadaAbertaId;
    });

    if (!armazenamentoPronto || !objetivo) {
        return false;
    }

    if (exclusaoEtapaPendenteId !== null) {
        mostrarFeedbackJornada(
            "Conclua ou cancele a exclusão pendente antes de editar a próxima ação.",
            "error"
        );
        document.querySelector(
            "#journey-stage-delete-resolution-title"
        ).focus();
        return false;
    }

    if (!document.querySelector("#formulario-etapa").hidden) {
        mostrarFeedbackJornada(
            "Salve ou cancele a edição da etapa antes de editar a próxima ação.",
            "error"
        );
        document.querySelector("#etapa-titulo").focus();
        return false;
    }

    if (!formulario.hidden) {
        campoTexto.focus();
        return false;
    }

    proximaAcaoEmEdicao = objetivo.nextAction !== null;
    document.querySelector("#form-proxima-acao").reset();
    campoTexto.value = objetivo.nextAction
        ? objetivo.nextAction.text
        : "";
    preencherSeletorEtapas(
        document.querySelector("#proxima-acao-etapa"),
        objetivo,
        objetivo.nextAction ? objetivo.nextAction.stageId : null
    );
    document.querySelector("#formulario-proxima-acao-title").textContent =
        proximaAcaoEmEdicao
            ? "Editar próxima ação"
            : "Criar próxima ação";
    document.querySelector("#btn-salvar-proxima-acao").textContent =
        proximaAcaoEmEdicao
            ? "Salvar alterações"
            : "Salvar próxima ação";
    campoTexto.removeAttribute("aria-invalid");
    formulario.hidden = false;
    document.querySelector(
        proximaAcaoEmEdicao
            ? "#btn-editar-proxima-acao"
            : "#btn-definir-proxima-acao"
    ).setAttribute("aria-expanded", "true");
    limparFeedbackJornada();
    campoTexto.focus();

    return true;

}


function fecharFormularioProximaAcao(devolverFoco = true) {

    const formulario = document.querySelector("#formulario-proxima-acao");
    const campoTexto = document.querySelector("#proxima-acao-texto");
    const estavaEditando = proximaAcaoEmEdicao;

    formulario.hidden = true;
    document.querySelector("#form-proxima-acao").reset();
    campoTexto.removeAttribute("aria-invalid");
    document.querySelector("#formulario-proxima-acao-title").textContent =
        "Criar próxima ação";
    document.querySelector("#btn-salvar-proxima-acao").textContent =
        "Salvar próxima ação";
    document.querySelectorAll(
        "#btn-definir-proxima-acao, #btn-editar-proxima-acao"
    ).forEach(function (botao) {
        botao.setAttribute("aria-expanded", "false");
    });
    proximaAcaoEmEdicao = false;

    if (!devolverFoco) {
        return;
    }

    document.querySelector(
        estavaEditando
            ? "#btn-editar-proxima-acao"
            : "#btn-definir-proxima-acao"
    ).focus();

}


function salvarProximaAcao(texto, stageId) {

    if (!armazenamentoPronto || jornadaAbertaId === null) {
        return false;
    }

    const objetivo = objetivos.find(function (item) {
        return item.id === jornadaAbertaId;
    });
    const textoNormalizado = typeof texto === "string" ? texto.trim() : "";
    const idEtapa = stageId === "" || stageId === null
        ? null
        : stageId;

    if (!objetivo || !textoValido(textoNormalizado)) {
        mostrarFeedbackJornada(
            "Informe uma descrição válida para a próxima ação.",
            "error"
        );
        return false;
    }

    if (idEtapa !== null &&
        !objetivo.stages.some(function (etapa) {
            return etapa.id === idEtapa;
        })) {
        mostrarFeedbackJornada(
            "A etapa selecionada não pertence a este objetivo.",
            "error"
        );
        return false;
    }

    const proximaAcao = Object.assign({}, objetivo.nextAction || {}, {
        text: textoNormalizado,
        stageId: idEtapa
    });
    const objetivoAtualizado = Object.assign({}, objetivo, {
        nextAction: proximaAcao,
        updatedAt: new Date().toISOString()
    });

    return persistirAlteracaoJornada(
        substituirObjetivo(objetivoAtualizado),
        "Próxima ação salva.",
        null,
        null,
        "next-action"
    );

}


function adicionarNotaProgresso(texto) {

    if (!armazenamentoPronto || jornadaAbertaId === null) {
        return false;
    }

    const objetivo = objetivos.find(function (item) {
        return item.id === jornadaAbertaId;
    });
    const textoNormalizado = typeof texto === "string" ? texto.trim() : "";

    if (!objetivo || !textoValido(textoNormalizado)) {
        mostrarFeedbackJornada(
            "Escreva uma nota antes de salvar.",
            "error"
        );
        return false;
    }

    const agora = new Date().toISOString();
    const registro = criarRegistroHistorico(
        objetivo,
        "note",
        textoNormalizado,
        agora
    );
    const objetivoAtualizado = Object.assign({}, objetivo, {
        history: objetivo.history.concat(registro),
        updatedAt: agora
    });

    return persistirAlteracaoJornada(
        substituirObjetivo(objetivoAtualizado),
        "Nota adicionada ao histórico.",
        null,
        null,
        "history-note"
    );

}


function removerProximaAcao() {

    const objetivo = objetivos.find(function (item) {
        return item.id === jornadaAbertaId;
    });

    if (!armazenamentoPronto || !objetivo || !objetivo.nextAction) {
        return false;
    }

    if (!document.querySelector("#formulario-proxima-acao").hidden ||
        !document.querySelector("#formulario-etapa").hidden ||
        exclusaoEtapaPendenteId !== null) {
        mostrarFeedbackJornada(
            "Salve ou cancele as edições abertas antes de remover a próxima ação.",
            "error"
        );
        if (!document.querySelector("#formulario-proxima-acao").hidden) {
            document.querySelector("#proxima-acao-texto").focus();
        } else if (exclusaoEtapaPendenteId !== null) {
            document.querySelector(
                "#journey-stage-delete-resolution-title"
            ).focus();
        } else {
            document.querySelector("#etapa-titulo").focus();
        }
        return false;
    }

    if (!confirm("Remover a próxima ação deste objetivo?")) {
        return false;
    }

    const objetivoAtualizado = Object.assign({}, objetivo, {
        nextAction: null,
        updatedAt: new Date().toISOString()
    });

    return persistirAlteracaoJornada(
        substituirObjetivo(objetivoAtualizado),
        "Próxima ação removida.",
        null,
        null,
        "next-action"
    );

}


function criarCartaoEtapa(etapa, indice, objetivo) {

    const modelo = document.querySelector("#journey-stage-template");
    const cartao = modelo.content.cloneNode(true);
    const item = cartao.querySelector("[data-stage-item]");
    const titulo = cartao.querySelector("[data-stage-title]");
    const estado = cartao.querySelector("[data-stage-status]");
    const concluida = etapa.completedAt !== null;
    const acoes = {
        edit: true,
        "move-up": indice > 0,
        "move-down": indice < objetivo.stages.length - 1,
        complete: !concluida,
        reopen: concluida,
        delete: true
    };
    const nomesAcoes = {
        edit: "Editar etapa",
        "move-up": "Mover etapa para cima",
        "move-down": "Mover etapa para baixo",
        complete: "Concluir etapa",
        reopen: "Reabrir etapa",
        delete: "Excluir etapa"
    };

    item.setAttribute("data-stage-id", etapa.id);
    titulo.textContent = etapa.title;
    estado.textContent = concluida ? "Concluída" : "Pendente";

    cartao.querySelectorAll("[data-stage-action]").forEach(function (botao) {
        const acao = botao.getAttribute("data-stage-action");
        botao.hidden = !acoes[acao];
        botao.disabled =
            (acao === "move-up" && indice === 0) ||
            (acao === "move-down" && indice === objetivo.stages.length - 1);
        botao.setAttribute(
            "aria-label",
            `${nomesAcoes[acao]}: ${etapa.title}`
        );
        botao.addEventListener("click", function () {
            executarAcaoEtapa(objetivo.id, etapa.id, acao);
        });
    });

    return cartao;

}


function abrirFormularioEtapa(idEtapa = null) {

    const formulario = document.querySelector("#formulario-etapa");
    const campoTitulo = document.querySelector("#etapa-titulo");

    if (!armazenamentoPronto || jornadaAbertaId === null) {
        return false;
    }

    if (!document.querySelector("#formulario-proxima-acao").hidden ||
        exclusaoEtapaPendenteId !== null) {
        mostrarFeedbackJornada(
            "Salve ou cancele a próxima ação antes de alterar as etapas.",
            "error"
        );
        if (exclusaoEtapaPendenteId !== null) {
            document.querySelector(
                "#journey-stage-delete-resolution-title"
            ).focus();
        } else {
            document.querySelector("#proxima-acao-texto").focus();
        }
        return false;
    }

    if (!formulario.hidden) {
        mostrarFeedbackJornada(
            "Salve ou cancele a etapa aberta antes de iniciar outra edição.",
            "error"
        );
        campoTitulo.focus();
        return false;
    }

    const objetivo = objetivos.find(function (item) {
        return item.id === jornadaAbertaId;
    });
    if (!objetivo) {
        return false;
    }

    const etapa = idEtapa === null
        ? null
        : objetivo.stages.find(function (item) {
            return item.id === idEtapa;
        });

    if (idEtapa !== null && !etapa) {
        return false;
    }

    etapaEmEdicaoId = etapa ? etapa.id : null;
    document.querySelector("#form-etapa").reset();
    campoTitulo.value = etapa ? etapa.title : "";
    document.querySelector("#formulario-etapa-titulo").textContent =
        etapa ? "Editar etapa" : "Criar etapa";
    document.querySelector("#btn-salvar-etapa").textContent =
        etapa ? "Salvar alterações" : "Salvar etapa";
    campoTitulo.removeAttribute("aria-invalid");
    formulario.hidden = false;
    document.querySelector("#btn-adicionar-etapa").setAttribute(
        "aria-expanded",
        "true"
    );
    limparFeedbackJornada();
    campoTitulo.focus();

    return true;

}


function fecharFormularioEtapa(devolverFoco = true) {

    const idEtapa = etapaEmEdicaoId;
    const formulario = document.querySelector("#formulario-etapa");
    const campoTitulo = document.querySelector("#etapa-titulo");

    formulario.hidden = true;
    document.querySelector("#form-etapa").reset();
    campoTitulo.removeAttribute("aria-invalid");
    document.querySelector("#formulario-etapa-titulo").textContent =
        "Criar etapa";
    document.querySelector("#btn-salvar-etapa").textContent = "Salvar etapa";
    document.querySelector("#btn-adicionar-etapa").setAttribute(
        "aria-expanded",
        "false"
    );
    etapaEmEdicaoId = null;

    if (!devolverFoco) {
        return;
    }

    if (idEtapa !== null) {
        focarEtapa(idEtapa, "edit");
    } else {
        document.querySelector("#btn-adicionar-etapa").focus();
    }

}


function limparFeedbackJornada() {

    const feedback = document.querySelector("#journey-feedback");
    feedback.textContent = "";
    feedback.hidden = true;
    feedback.classList.remove(
        "journey-feedback--success",
        "journey-feedback--error"
    );

}


function mostrarFeedbackJornada(mensagem, tipo) {

    const feedback = document.querySelector("#journey-feedback");
    feedback.textContent = mensagem;
    feedback.classList.remove(
        "journey-feedback--success",
        "journey-feedback--error"
    );
    feedback.classList.add(`journey-feedback--${tipo}`);
    feedback.hidden = false;

}


function gerarIdEtapa(objetivo) {

    const idBase = `etapa-${Date.now()}`;
    let id = idBase;
    let sufixo = 1;

    while (objetivo.stages.some(function (etapa) {
        return etapa.id === id;
    })) {
        id = `${idBase}-${sufixo}`;
        sufixo += 1;
    }

    return id;

}


function gerarIdHistorico(objetivo) {

    const idBase = `historico-${Date.now()}`;
    let id = idBase;
    let sufixo = 1;

    while (objetivo.history.some(function (registro) {
        return registro.id === id;
    })) {
        id = `${idBase}-${sufixo}`;
        sufixo += 1;
    }

    return id;

}


function criarRegistroHistorico(
    objetivo,
    tipo,
    texto,
    criadoEm,
    etapa = null
) {

    return {
        id: gerarIdHistorico(objetivo),
        type: tipo,
        createdAt: criadoEm,
        text: texto,
        sourceStageId: etapa ? etapa.id : null,
        stageTitle: etapa ? etapa.title : null
    };

}


function salvarEtapa(idEtapa, titulo) {

    if (!armazenamentoPronto || jornadaAbertaId === null) {
        return false;
    }

    const objetivo = objetivos.find(function (item) {
        return item.id === jornadaAbertaId;
    });
    const tituloNormalizado = typeof titulo === "string"
        ? titulo.trim()
        : "";

    if (!objetivo || !textoValido(tituloNormalizado)) {
        mostrarFeedbackJornada(
            "Informe um título válido para a etapa.",
            "error"
        );
        return false;
    }

    let etapasAtualizadas;

    if (idEtapa === null) {
        etapasAtualizadas = objetivo.stages.concat({
            id: gerarIdEtapa(objetivo),
            title: tituloNormalizado,
            completedAt: null
        });
    } else {
        const etapaExistente = objetivo.stages.find(function (etapa) {
            return etapa.id === idEtapa;
        });

        if (!etapaExistente) {
            mostrarFeedbackJornada(
                "A etapa não foi encontrada. Seus dados foram mantidos.",
                "error"
            );
            return false;
        }

        etapasAtualizadas = objetivo.stages.map(function (etapa) {
            return etapa.id === idEtapa
                ? Object.assign({}, etapa, { title: tituloNormalizado })
                : etapa;
        });
    }

    const etapaParaFocar = idEtapa === null
        ? etapasAtualizadas[etapasAtualizadas.length - 1].id
        : idEtapa;
    const objetivoAtualizado = Object.assign({}, objetivo, {
        stages: etapasAtualizadas,
        updatedAt: new Date().toISOString()
    });

    return persistirAlteracaoJornada(
        substituirObjetivo(objetivoAtualizado),
        `Etapa "${tituloNormalizado}" salva.`,
        etapaParaFocar,
        "title"
    );

}


function executarAcaoEtapa(idObjetivo, idEtapa, acao) {

    if (!armazenamentoPronto || idObjetivo !== jornadaAbertaId) {
        return false;
    }

    if (exclusaoEtapaPendenteId !== null) {
        mostrarFeedbackJornada(
            "Conclua ou cancele a exclusão pendente antes de alterar as etapas.",
            "error"
        );
        document.querySelector(
            "#journey-stage-delete-resolution-title"
        ).focus();
        return false;
    }

    if (!document.querySelector("#formulario-proxima-acao").hidden) {
        mostrarFeedbackJornada(
            "Salve ou cancele a próxima ação antes de alterar as etapas.",
            "error"
        );
        document.querySelector("#proxima-acao-texto").focus();
        return false;
    }

    if (acao === "delete" &&
        !document.querySelector("#formulario-etapa").hidden) {
        mostrarFeedbackJornada(
            "Salve ou cancele a edição da etapa antes de excluí-la.",
            "error"
        );
        document.querySelector("#etapa-titulo").focus();
        return false;
    }

    const objetivo = objetivos.find(function (item) {
        return item.id === idObjetivo;
    });
    const indiceEtapa = objetivo
        ? objetivo.stages.findIndex(function (etapa) {
            return etapa.id === idEtapa;
        })
        : -1;

    if (indiceEtapa < 0) {
        return false;
    }

    if (acao === "edit") {
        return abrirFormularioEtapa(idEtapa);
    }

    const etapa = objetivo.stages[indiceEtapa];

    if (acao === "delete") {
        if (objetivo.nextAction &&
            objetivo.nextAction.stageId === etapa.id) {
            abrirResolucaoExclusaoEtapa(objetivo, etapa);
            return false;
        }

        if (!confirm(`Excluir a etapa "${etapa.title}"? Esta ação não pode ser desfeita.`)) {
            return false;
        }
    }

    let etapasAtualizadas = objetivo.stages.slice();
    let historicoAtualizado = objetivo.history;
    let mensagem;
    let focoEtapaId = etapa.id;
    const agora = new Date().toISOString();

    if (acao === "move-up" && indiceEtapa > 0) {
        etapasAtualizadas.splice(indiceEtapa, 1);
        etapasAtualizadas.splice(indiceEtapa - 1, 0, etapa);
        mensagem = `Etapa "${etapa.title}" movida para cima.`;
    } else if (acao === "move-down" &&
        indiceEtapa < etapasAtualizadas.length - 1) {
        etapasAtualizadas.splice(indiceEtapa, 1);
        etapasAtualizadas.splice(indiceEtapa + 1, 0, etapa);
        mensagem = `Etapa "${etapa.title}" movida para baixo.`;
    } else if (acao === "complete" && etapa.completedAt === null) {
        etapasAtualizadas[indiceEtapa] = Object.assign({}, etapa, {
            completedAt: agora
        });
        historicoAtualizado = objetivo.history.concat(
            criarRegistroHistorico(
                objetivo,
                "stage_completed",
                `Etapa concluída: ${etapa.title}`,
                agora,
                etapa
            )
        );
        mensagem = `Muito bem — etapa concluída: "${etapa.title}".`;
    } else if (acao === "reopen" && etapa.completedAt !== null) {
        etapasAtualizadas[indiceEtapa] = Object.assign({}, etapa, {
            completedAt: null
        });
        mensagem = `Etapa "${etapa.title}" reaberta.`;
    } else if (acao === "delete") {
        etapasAtualizadas.splice(indiceEtapa, 1);
        const etapaParaFoco = etapasAtualizadas[
            Math.min(indiceEtapa, etapasAtualizadas.length - 1)
        ];
        focoEtapaId = etapaParaFoco ? etapaParaFoco.id : null;
        mensagem = `Etapa "${etapa.title}" excluída.`;
    } else {
        return false;
    }

    const objetivoAtualizado = Object.assign({}, objetivo, {
        stages: etapasAtualizadas,
        history: historicoAtualizado,
        updatedAt: agora
    });

    return persistirAlteracaoJornada(
        substituirObjetivo(objetivoAtualizado),
        mensagem,
        focoEtapaId,
        acao === "complete" ? "reopen" : "title"
    );

}


function abrirResolucaoExclusaoEtapa(objetivo, etapa) {

    exclusaoEtapaPendenteId = etapa.id;

    const seletor = document.querySelector("#etapa-substituta-proxima-acao");
    const etapasAlternativas = objetivo.stages.filter(function (item) {
        return item.id !== etapa.id;
    });
    const opcoes = [];

    etapasAlternativas.forEach(function (etapaAlternativa) {
        const opcao = document.createElement("option");
        opcao.value = etapaAlternativa.id;
        opcao.textContent = etapaAlternativa.title;
        opcoes.push(opcao);
    });

    seletor.replaceChildren.apply(seletor, opcoes);
    document.querySelector(
        '[data-delete-resolution="reassign"]'
    ).disabled = etapasAlternativas.length === 0;
    document.querySelector(
        "#journey-stage-delete-resolution"
    ).hidden = false;
    limparFeedbackJornada();
    document.querySelector(
        "#journey-stage-delete-resolution-title"
    ).focus();

}


function fecharPainelResolucaoExclusao() {

    document.querySelector("#journey-stage-delete-resolution").hidden = true;
    exclusaoEtapaPendenteId = null;

}


function cancelarResolucaoExclusaoEtapa() {

    const idEtapa = exclusaoEtapaPendenteId;
    fecharPainelResolucaoExclusao();

    if (idEtapa !== null) {
        focarEtapa(idEtapa, "delete");
    }

}


function resolverExclusaoEtapa(resolucao) {

    if (!armazenamentoPronto ||
        jornadaAbertaId === null ||
        exclusaoEtapaPendenteId === null) {
        return false;
    }

    const objetivo = objetivos.find(function (item) {
        return item.id === jornadaAbertaId;
    });
    const indiceEtapa = objetivo
        ? objetivo.stages.findIndex(function (etapa) {
            return etapa.id === exclusaoEtapaPendenteId;
        })
        : -1;

    if (indiceEtapa < 0 ||
        !objetivo.nextAction ||
        objetivo.nextAction.stageId !== exclusaoEtapaPendenteId) {
        mostrarFeedbackJornada(
            "A etapa ou a próxima ação mudou. Nenhum dado foi alterado.",
            "error"
        );
        return false;
    }

    const etapa = objetivo.stages[indiceEtapa];
    let proximaAcao;
    let mensagem;

    if (resolucao === "reassign") {
        const idEtapaSubstituta = document.querySelector(
            "#etapa-substituta-proxima-acao"
        ).value;
        const etapaSubstituta = objetivo.stages.find(function (item) {
            return item.id === idEtapaSubstituta &&
                item.id !== etapa.id;
        });

        if (!etapaSubstituta) {
            mostrarFeedbackJornada(
                "Selecione outra etapa deste objetivo para reatribuir a ação.",
                "error"
            );
            document.querySelector(
                "#etapa-substituta-proxima-acao"
            ).focus();
            return false;
        }

        proximaAcao = Object.assign({}, objetivo.nextAction, {
            stageId: etapaSubstituta.id
        });
        mensagem =
            `Próxima ação vinculada a "${etapaSubstituta.title}" e ` +
            `etapa "${etapa.title}" excluída.`;
    } else if (resolucao === "remove-action") {
        proximaAcao = null;
        mensagem =
            `Próxima ação removida e etapa "${etapa.title}" excluída.`;
    } else {
        return false;
    }

    const etapasAtualizadas = objetivo.stages.filter(function (item) {
        return item.id !== etapa.id;
    });
    const etapaParaFocar = etapasAtualizadas[
        Math.min(indiceEtapa, etapasAtualizadas.length - 1)
    ];
    const objetivoAtualizado = Object.assign({}, objetivo, {
        stages: etapasAtualizadas,
        nextAction: proximaAcao,
        updatedAt: new Date().toISOString()
    });
    const salvo = persistirAlteracaoJornada(
        substituirObjetivo(objetivoAtualizado),
        mensagem,
        etapaParaFocar ? etapaParaFocar.id : null,
        "title"
    );

    if (salvo) {
        fecharPainelResolucaoExclusao();
    }

    return salvo;

}


function persistirAlteracaoJornada(
    objetivosAtualizados,
    mensagem,
    etapaParaFocar,
    acaoParaFocar,
    tipoFoco = "stage"
) {

    if (!salvarObjetivos(objetivosAtualizados)) {
        mostrarFeedbackJornada(
            "Não foi possível salvar as alterações. " +
            "Seus dados foram mantidos; tente novamente.",
            "error"
        );
        return false;
    }

    objetivos = objetivosAtualizados;
    apresentarObjetivos();
    apresentarDetalheJornada();

    if (tipoFoco === "next-action") {
        const objetivoAtualizado = objetivos.find(function (objetivo) {
            return objetivo.id === jornadaAbertaId;
        });
        document.querySelector(
            objetivoAtualizado.nextAction
                ? "#btn-editar-proxima-acao"
                : "#btn-definir-proxima-acao"
        ).focus();
    } else if (tipoFoco === "history-note") {
        document.querySelector("#historico-nota-texto").focus();
    } else if (etapaParaFocar !== null) {
        focarEtapa(etapaParaFocar, acaoParaFocar);
    } else {
        document.querySelector("#btn-adicionar-etapa").focus();
    }

    mostrarFeedbackJornada(mensagem, "success");

    return true;

}


function focarEtapa(idEtapa, acao) {

    let itemEncontrado = null;

    document.querySelectorAll("[data-stage-item]").forEach(
        function (item) {
            if (item.getAttribute("data-stage-id") === idEtapa) {
                itemEncontrado = item;
            }
        }
    );

    if (itemEncontrado) {
        const controle = acao === "title"
            ? itemEncontrado.querySelector("[data-stage-title]")
            : itemEncontrado.querySelector(
                `[data-stage-action="${acao}"]`
            );

        if (controle && !controle.hidden && !controle.disabled) {
            controle.focus();
            return;
        }

        const titulo = itemEncontrado.querySelector("[data-stage-title]");
        if (titulo) {
            titulo.focus();
            return;
        }
    }

    document.querySelector("#btn-adicionar-etapa").focus();

}


function limparFeedbackObjetivo() {

    const feedback = document.querySelector("#feedback-objetivo");
    feedback.textContent = "";
    feedback.hidden = true;
    feedback.classList.remove(
        "objective-feedback--success",
        "objective-feedback--error"
    );

}


function mostrarFeedbackObjetivo(mensagem, tipo) {

    const feedback = document.querySelector("#feedback-objetivo");
    feedback.textContent = mensagem;
    feedback.classList.remove(
        "objective-feedback--success",
        "objective-feedback--error"
    );
    feedback.classList.add(`objective-feedback--${tipo}`);
    feedback.hidden = false;

}


function abrirFormularioObjetivo(objetivo = null) {

    const formulario = document.querySelector("#formulario-objetivo");
    const formObjetivo = document.querySelector("#form-objetivo");
    const campoTitulo = document.querySelector("#objetivo-titulo");
    const campoDescricao = document.querySelector("#objetivo-descricao");
    const estadoVazio = document.querySelector("[data-overview-empty]");

    if (!formulario.hidden) {
        campoTitulo.focus();
        return false;
    }

    estadoVazioAntesFormulario = estadoVazio.hidden;
    estadoVazio.hidden = true;
    formulario.hidden = false;
    formObjetivo.reset();

    objetivoEmEdicaoId = objetivo ? objetivo.id : null;

    if (objetivo) {
        campoTitulo.value = objetivo.title;
        campoDescricao.value = objetivo.description || "";
    }

    document.querySelector("#formulario-objetivo-titulo").textContent =
        objetivo ? "Editar objetivo" : "Criar novo objetivo";
    document.querySelector("#btn-salvar-objetivo").textContent =
        objetivo ? "Salvar alterações" : "Salvar objetivo";
    campoTitulo.removeAttribute("aria-invalid");
    document.querySelector("#btn-novo-objetivo").setAttribute(
        "aria-expanded",
        "true"
    );
    limparFeedbackObjetivo();
    campoTitulo.focus();

    return true;

}


function fecharFormularioObjetivo(idObjetivoParaFocar = null, tipoFoco = "novo") {

    const formulario = document.querySelector("#formulario-objetivo");
    const formObjetivo = document.querySelector("#form-objetivo");
    const campoTitulo = document.querySelector("#objetivo-titulo");
    const estadoVazio = document.querySelector("[data-overview-empty]");
    const botaoAbrir = document.querySelector("#btn-novo-objetivo");

    formulario.hidden = true;
    estadoVazio.hidden = estadoVazioAntesFormulario;
    formObjetivo.reset();
    campoTitulo.removeAttribute("aria-invalid");
    objetivoEmEdicaoId = null;
    document.querySelector("#formulario-objetivo-titulo").textContent =
        "Criar novo objetivo";
    document.querySelector("#btn-salvar-objetivo").textContent =
        "Salvar objetivo";
    limparFeedbackObjetivo();
    botaoAbrir.setAttribute("aria-expanded", "false");

    if (tipoFoco === "title" && idObjetivoParaFocar !== null) {
        focarCartaoObjetivo(idObjetivoParaFocar);
    } else if (tipoFoco === "edit" && idObjetivoParaFocar !== null) {
        focarAcaoCartaoObjetivo(idObjetivoParaFocar, "edit");
    } else {
        botaoAbrir.focus();
    }

}


function iniciarEdicaoObjetivo(id) {

    const objetivo = objetivos.find(function (item) {
        return item.id === id;
    });

    if (!objetivo || !armazenamentoPronto) {
        return false;
    }

    if (!document.querySelector("#formulario-objetivo").hidden) {
        mostrarFeedbackObjetivo(
            "Salve ou cancele o formulário aberto antes de editar outro objetivo.",
            "error"
        );
        document.querySelector("#objetivo-titulo").focus();
        return false;
    }

    return abrirFormularioObjetivo(objetivo);

}


function persistirAlteracaoObjetivos(
    objetivosAtualizados,
    mensagem,
    objetivoParaFocar = null
) {

    if (!salvarObjetivos(objetivosAtualizados)) {
        mostrarFeedbackObjetivo(
            "Não foi possível salvar as alterações. " +
            "Seus dados foram mantidos; tente novamente.",
            "error"
        );
        return false;
    }

    objetivos = objetivosAtualizados;
    apresentarObjetivos();

    if (objetivoParaFocar === null) {
        document.querySelector("#btn-novo-objetivo").focus();
    } else {
        focarCartaoObjetivo(objetivoParaFocar);
    }

    mostrarFeedbackObjetivo(mensagem, "success");

    return true;

}


function focarCartaoObjetivo(id) {

    const cartao = localizarCartaoObjetivo(id);
    const tituloObjetivo = cartao
        ? cartao.querySelector(".objective-card__title")
        : null;

    if (tituloObjetivo) {
        tituloObjetivo.focus();
        return;
    }

    document.querySelector("#btn-novo-objetivo").focus();

}


function focarAcaoCartaoObjetivo(id, acao) {

    const cartao = localizarCartaoObjetivo(id);
    const botao = cartao
        ? cartao.querySelector(`[data-objective-action="${acao}"]`)
        : null;

    if (botao && !botao.hidden) {
        botao.focus();
        return;
    }

    document.querySelector("#btn-novo-objetivo").focus();

}


function localizarCartaoObjetivo(id) {

    let cartaoEncontrado = null;

    document.querySelectorAll("[data-objective-card]").forEach(
        function (cartao) {
            if (cartao.getAttribute("data-objective-id") === id) {
                cartaoEncontrado = cartao;
            }
        }
    );

    return cartaoEncontrado;

}


function executarAcaoObjetivo(id, acao) {

    if (!armazenamentoPronto) {
        return false;
    }

    if (objetivoEmEdicaoId !== null && acao !== "edit") {
        mostrarFeedbackObjetivo(
            "Salve ou cancele a edição aberta antes de executar outra ação.",
            "error"
        );
        return false;
    }

    const objetivo = objetivos.find(function (item) {
        return item.id === id;
    });

    if (!objetivo) {
        return false;
    }

    if (acao === "edit") {
        return iniciarEdicaoObjetivo(id);
    }

    if (acao === "delete") {
        if (!confirm(`Excluir "${objetivo.title}"? Esta ação não pode ser desfeita.`)) {
            return false;
        }

        const objetivosAtualizados = objetivos.filter(function (item) {
            return item.id !== id;
        });

        return persistirAlteracaoObjetivos(
            objetivosAtualizados,
            `Objetivo "${objetivo.title}" excluído.`
        );
    }

    if (acao === "complete") {
        if (objetivo.status === "completed" ||
            !confirm(`Concluir "${objetivo.title}"?`)) {
            return false;
        }

        const agora = new Date().toISOString();
        const objetivoAtualizado = Object.assign({}, objetivo, {
            status: "completed",
            completedAt: agora,
            updatedAt: agora,
            history: objetivo.history.concat(
                criarRegistroHistorico(
                    objetivo,
                    "objective_completed",
                    "Objetivo concluído",
                    agora
                )
            )
        });

        return persistirAlteracaoObjetivos(
            substituirObjetivo(objetivoAtualizado),
            `Parabéns por concluir "${objetivo.title}".`,
            objetivo.id
        );
    }

    if (acao === "reopen" && objetivo.status === "completed") {
        const agora = new Date().toISOString();
        const objetivoAtualizado = Object.assign({}, objetivo, {
            status: "active",
            completedAt: null,
            updatedAt: agora,
            history: objetivo.history.concat(
                criarRegistroHistorico(
                    objetivo,
                    "objective_reopened",
                    "Objetivo reaberto",
                    agora
                )
            )
        });

        return persistirAlteracaoObjetivos(
            substituirObjetivo(objetivoAtualizado),
            `Que bom ver "${objetivo.title}" de volta à sua jornada.`,
            objetivo.id
        );
    }

    if (acao === "pause" && objetivo.status === "active") {
        const objetivoAtualizado = Object.assign({}, objetivo, {
            status: "paused",
            completedAt: null,
            updatedAt: new Date().toISOString()
        });

        return persistirAlteracaoObjetivos(
            substituirObjetivo(objetivoAtualizado),
            `Objetivo "${objetivo.title}" pausado.`,
            objetivo.id
        );
    }

    if (acao === "resume" && objetivo.status === "paused") {
        const objetivoAtualizado = Object.assign({}, objetivo, {
            status: "active",
            completedAt: null,
            updatedAt: new Date().toISOString()
        });

        return persistirAlteracaoObjetivos(
            substituirObjetivo(objetivoAtualizado),
            `Que bom ter "${objetivo.title}" de volta à sua jornada. Siga no seu ritmo.`,
            objetivo.id
        );
    }

    return false;

}


function substituirObjetivo(objetivoAtualizado) {

    return objetivos.map(function (objetivo) {
        return objetivo.id === objetivoAtualizado.id
            ? objetivoAtualizado
            : objetivo;
    });

}

function gerarIdObjetivo() {

    const idBase = `objetivo-${Date.now()}`;
    let id = idBase;
    let sufixo = 1;

    while (objetivos.some(function (objetivo) {
        return objetivo.id === id;
    })) {
        id = `${idBase}-${sufixo}`;
        sufixo += 1;
    }

    return id;

}



/* =================================
   3. PERSISTÊNCIA DOS DADOS
================================= */
function exigir(condicao, mensagem) {

    if (!condicao) {
        throw new Error(mensagem);
    }

}


function textoValido(valor, tamanhoMaximo) {

    return typeof valor === "string" &&
        valor.trim().length > 0 &&
        (tamanhoMaximo === undefined || valor.length <= tamanhoMaximo);

}


function dataIsoValida(valor) {

    if (typeof valor !== "string") {
        return false;
    }

    const partes = valor.match(
        /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/
    );

    if (!partes || !Number.isFinite(Date.parse(valor))) {
        return false;
    }

    const ano = Number(partes[1]);
    const mes = Number(partes[2]);
    const dia = Number(partes[3]);
    const hora = Number(partes[4]);
    const minuto = Number(partes[5]);
    const segundo = Number(partes[6]);
    const diasNoMes = [
        31,
        ano % 4 === 0 && (ano % 100 !== 0 || ano % 400 === 0) ? 29 : 28,
        31,
        30,
        31,
        30,
        31,
        31,
        30,
        31,
        30,
        31
    ];

    return mes >= 1 &&
        mes <= 12 &&
        dia >= 1 &&
        dia <= diasNoMes[mes - 1] &&
        hora <= 23 &&
        minuto <= 59 &&
        segundo <= 59;

}


function normalizarEValidarObjetivos(dados) {

    exigir(Array.isArray(dados), "A lista de objetivos não é válida.");

    const idsObjetivos = new Set();

    return dados.map(function (objetivo, indiceObjetivo) {

        const contextoObjetivo = `Objetivo ${indiceObjetivo + 1}`;

        exigir(
            objetivo !== null &&
            typeof objetivo === "object" &&
            !Array.isArray(objetivo),
            `${contextoObjetivo}: registro inválido.`
        );
        exigir(
            textoValido(objetivo.id),
            `${contextoObjetivo}: identificador inválido.`
        );
        exigir(
            !idsObjetivos.has(objetivo.id),
            `${contextoObjetivo}: identificador duplicado.`
        );
        idsObjetivos.add(objetivo.id);

        exigir(
            textoValido(objetivo.title, 100),
            `${contextoObjetivo}: título inválido.`
        );
        exigir(
            ["active", "paused", "completed"].includes(objetivo.status),
            `${contextoObjetivo}: estado inválido.`
        );
        const completedAt = objetivo.completedAt === undefined
            ? null
            : objetivo.completedAt;

        exigir(
            objetivo.status === "completed"
                ? dataIsoValida(completedAt)
                : completedAt === null,
            objetivo.status === "completed"
                ? `${contextoObjetivo}: objetivo concluído exige data de conclusão válida.`
                : `${contextoObjetivo}: objetivo não concluído não pode ter data de conclusão.`
        );
        exigir(
            objetivo.updatedAt === undefined ||
            dataIsoValida(objetivo.updatedAt),
            `${contextoObjetivo}: data de atualização inválida.`
        );
        exigir(
            objetivo.description === undefined ||
            (typeof objetivo.description === "string" &&
                objetivo.description.length <= 500),
            `${contextoObjetivo}: descrição inválida.`
        );

        const etapas = objetivo.stages === undefined
            ? []
            : objetivo.stages;

        exigir(
            Array.isArray(etapas),
            `${contextoObjetivo}: lista de etapas inválida.`
        );

        const idsEtapas = new Set();

        etapas.forEach(function (etapa, indiceEtapa) {

            const contextoEtapa =
                `${contextoObjetivo}, etapa ${indiceEtapa + 1}`;

            exigir(
                etapa !== null &&
                typeof etapa === "object" &&
                !Array.isArray(etapa),
                `${contextoEtapa}: registro inválido.`
            );
            exigir(
                textoValido(etapa.id),
                `${contextoEtapa}: identificador inválido.`
            );
            exigir(
                !idsEtapas.has(etapa.id),
                `${contextoEtapa}: identificador duplicado.`
            );
            idsEtapas.add(etapa.id);

            exigir(
                textoValido(etapa.title),
                `${contextoEtapa}: título inválido.`
            );
            exigir(
                etapa.completedAt === null ||
                dataIsoValida(etapa.completedAt),
                `${contextoEtapa}: data de conclusão inválida.`
            );

        });

        const proximaAcao = objetivo.nextAction === undefined
            ? null
            : objetivo.nextAction;

        exigir(
            proximaAcao === null ||
            (proximaAcao !== null &&
                typeof proximaAcao === "object" &&
                !Array.isArray(proximaAcao)),
            `${contextoObjetivo}: próxima ação inválida.`
        );

        if (proximaAcao !== null) {
            exigir(
                textoValido(proximaAcao.text),
                `${contextoObjetivo}: texto da próxima ação inválido.`
            );
            exigir(
                proximaAcao.stageId === null ||
                (textoValido(proximaAcao.stageId) &&
                    idsEtapas.has(proximaAcao.stageId)),
                `${contextoObjetivo}: referência da próxima ação inválida.`
            );
        }

        const historicoLegado = objetivo.progressHistory === undefined
            ? []
            : objetivo.progressHistory;

        exigir(
            Array.isArray(historicoLegado),
            `${contextoObjetivo}: histórico legado inválido.`
        );

        const historicoAtual = objetivo.history === undefined
            ? []
            : objetivo.history;

        exigir(
            Array.isArray(historicoAtual),
            `${contextoObjetivo}: histórico inválido.`
        );

        const historicoMigrado = historicoLegado.map(
            function (registro, indiceRegistro) {

                const contextoRegistro =
                    `${contextoObjetivo}, registro legado ${indiceRegistro + 1}`;

                exigir(
                    registro !== null &&
                    typeof registro === "object" &&
                    !Array.isArray(registro),
                    `${contextoRegistro}: registro inválido.`
                );

                const idEtapa = registro.sourceStageId === undefined
                    ? (registro.stageId === undefined ? null : registro.stageId)
                    : registro.sourceStageId;

                const etapaReferenciada = idEtapa === null
                    ? null
                    : etapas.find(function (etapa) {
                        return etapa.id === idEtapa;
                    });

                return Object.assign({}, registro, {
                    type: registro.type === undefined ? "note" : registro.type,
                    sourceStageId: idEtapa,
                    stageTitle: registro.stageTitle === undefined
                        ? (etapaReferenciada ? etapaReferenciada.title : null)
                        : registro.stageTitle
                });

            }
        );

        const historico = historicoAtual.concat(historicoMigrado);

        const idsRegistrosHistorico = new Set();
        const tiposHistorico = [
            "note",
            "stage_completed",
            "objective_completed",
            "objective_reopened"
        ];

        historico.forEach(function (registro, indiceRegistro) {

            const contextoRegistro =
                `${contextoObjetivo}, registro de histórico ${indiceRegistro + 1}`;

            exigir(
                registro !== null &&
                typeof registro === "object" &&
                !Array.isArray(registro),
                `${contextoRegistro}: registro inválido.`
            );
            exigir(
                textoValido(registro.id),
                `${contextoRegistro}: identificador inválido.`
            );
            exigir(
                !idsRegistrosHistorico.has(registro.id),
                `${contextoRegistro}: identificador duplicado.`
            );
            idsRegistrosHistorico.add(registro.id);

            exigir(
                tiposHistorico.includes(registro.type),
                `${contextoRegistro}: tipo inválido.`
            );
            exigir(
                textoValido(registro.text),
                `${contextoRegistro}: texto inválido.`
            );
            exigir(
                dataIsoValida(registro.createdAt),
                `${contextoRegistro}: data de criação inválida.`
            );
            exigir(
                (registro.sourceStageId === null) ===
                    (registro.stageTitle === null),
                `${contextoRegistro}: referência e título da etapa devem estar juntos.`
            );
            exigir(
                registro.sourceStageId === null ||
                textoValido(registro.sourceStageId),
                `${contextoRegistro}: identificador da etapa de origem inválido.`
            );
            exigir(
                registro.stageTitle === null ||
                textoValido(registro.stageTitle),
                `${contextoRegistro}: título da etapa de origem inválido.`
            );
            exigir(
                registro.type !== "stage_completed" ||
                registro.sourceStageId !== null,
                `${contextoRegistro}: conclusão de etapa exige uma etapa de origem.`
            );
            exigir(
                !["objective_completed", "objective_reopened"].includes(
                    registro.type
                ) ||
                (registro.sourceStageId === null &&
                    registro.stageTitle === null),
                `${contextoRegistro}: eventos de objetivo não podem referenciar uma etapa.`
            );

        });

        // Campos opcionais ausentes em dados antigos recebem valores neutros;
        // os demais campos são mantidos para não descartar dados existentes.
        const objetivoNormalizado = Object.assign({}, objetivo, {
            stages: etapas,
            nextAction: proximaAcao,
            history: historico,
            completedAt: completedAt
        });

        delete objetivoNormalizado.progressHistory;

        return objetivoNormalizado;

    });

}


// Carrega os objetivos salvos no navegador
function carregarObjetivos() {

    try {

        const dadosSalvos = localStorage.getItem(
            CHAVE_ARMAZENAMENTO
        );

        // Se ainda não existem dados salvos,
        // utiliza os dados iniciais
        if (dadosSalvos === null) {

            const objetivosIniciais =
                normalizarEValidarObjetivos(dadosIniciais);

            objetivos = [];
            armazenamentoPronto = false;

            if (!salvarObjetivos(objetivosIniciais)) {
                alert(
                    "Não foi possível salvar os dados do NEXORA."
                );
                document.querySelector(
                    "[data-overview-empty]"
                ).hidden = true;
                return false;
            }

            objetivos = objetivosIniciais;
            armazenamentoPronto = true;

            return true;

        }

        // Converte o texto armazenado em JavaScript
        const dadosConvertidos = JSON.parse(dadosSalvos);
        objetivos = normalizarEValidarObjetivos(dadosConvertidos);
        armazenamentoPronto = true;

        return true;

    } catch (erro) {

        armazenamentoPronto = false;
        console.error("Erro ao carregar objetivos:", erro);

        alert(
            "Não foi possível carregar ou validar os dados do NEXORA. " +
            "Os dados armazenados foram preservados e nenhum novo dado " +
            "será gravado até que o problema seja corrigido."
        );

        objetivos = [];

        document.querySelector("[data-overview-empty]").hidden = true;

        return false;

    }

}


// Salva os objetivos no navegador
function salvarObjetivos(objetivosParaSalvar = objetivos) {

    try {

        const dadosValidados =
            normalizarEValidarObjetivos(objetivosParaSalvar);
        const dadosConvertidos = JSON.stringify(dadosValidados);

        localStorage.setItem(
            CHAVE_ARMAZENAMENTO,
            dadosConvertidos
        );

        return true;

    } catch (erro) {

        console.error("Erro ao salvar objetivos:", erro);

        return false;

    }

}

/* =================================
   4. APRESENTAÇÃO DOS OBJETIVOS
================================= */

function apresentarObjetivos() {

    const estadoVazio = document.querySelector(
        "[data-overview-empty]"
    );

    const categorias = [
        "active",
        "paused",
        "completed"
    ];

    // Verifica se existe algum objetivo cadastrado
    const existeObjetivo = objetivos.length > 0;

    // Controla o estado vazio global
    estadoVazio.hidden = existeObjetivo;

    // Percorre as três categorias
    categorias.forEach(function (categoria) {

        const secao = document.querySelector(
            `[data-objective-group="${categoria}"]`
        );

        const lista = secao.querySelector(".objective-list");

        const mensagemVazia = secao.querySelector(
            ".objective-group__empty"
        );

        // Filtra os objetivos da categoria atual
        const objetivosDaCategoria = objetivos.filter(
            function (objetivo) {
                return objetivo.status === categoria;
            }
        );

        const categoriaPossuiObjetivos =
            objetivosDaCategoria.length > 0;

        // Exibe as categorias quando existe algum objetivo
        secao.hidden = !existeObjetivo;

        // Controla a lista e a mensagem vazia
        lista.hidden = !categoriaPossuiObjetivos;
        mensagemVazia.hidden = categoriaPossuiObjetivos;

        // Limpa cartões anteriores
        lista.replaceChildren();

        // Cria os cartões da categoria
        objetivosDaCategoria.forEach(function (objetivo) {

            const cartao = criarCartao(objetivo);

            lista.appendChild(cartao);

        });

    });

}


/* =================================
   5. IDENTIFICAÇÃO DA ETAPA ATUAL
================================= */

function obterEtapaAtual(objetivo) {

    return objetivo.stages.find(function (etapa) {

        return etapa.completedAt === null;

    });

}


/* =================================
   6. CRIAÇÃO DOS CARTÕES
================================= */

function criarCartao(objetivo) {

    const modelo = document.querySelector(
        "#objective-card-template"
    );

    // Copia a estrutura HTML do template
    const cartao = modelo.content.cloneNode(true);

    // Localiza os campos do cartão
    const titulo = cartao.querySelector(
        '[data-field="title"]'
    );

    const estado = cartao.querySelector(
        '[data-field="status"]'
    );

    const etapa = cartao.querySelector(
        '[data-optional="stage"]'
    );

    const proximaAcao = cartao.querySelector(
        '[data-optional="next-action"]'
    );

    const link = cartao.querySelector(
        "[data-objective-link]"
    );

    cartao.querySelector(
        "[data-objective-card]"
    ).setAttribute("data-objective-id", objetivo.id);


    // Preenche o título
    titulo.textContent = objetivo.title;


    // Traduz o estado para apresentação
    const nomesEstados = {
        active: "Em andamento",
        paused: "Pausado",
        completed: "Concluído"
    };

    estado.textContent = nomesEstados[objetivo.status];


    // Identifica a primeira etapa não concluída
    const etapaAtual = obterEtapaAtual(objetivo);

    if (etapaAtual) {

        etapa.querySelector(
            '[data-field="stage"]'
        ).textContent = etapaAtual.title;

        etapa.hidden = false;

    }


    // Apresenta a próxima ação, quando existir
    if (objetivo.nextAction) {

        proximaAcao.querySelector(
            '[data-field="next-action"]'
        ).textContent = objetivo.nextAction.text;

        proximaAcao.hidden = false;

    }


    link.hidden = false;
    link.setAttribute("aria-label", `Abrir jornada: ${objetivo.title}`);
    link.addEventListener("click", function (evento) {
        evento.preventDefault();
        abrirJornada(objetivo.id);
    });

    const acoesVisiveis = {
        edit: true,
        delete: true,
        pause: objetivo.status === "active",
        resume: objetivo.status === "paused",
        complete: objetivo.status !== "completed",
        reopen: objetivo.status === "completed"
    };

    const nomesAcoes = {
        edit: "Editar objetivo",
        delete: "Excluir objetivo",
        pause: "Pausar objetivo",
        resume: "Retomar objetivo",
        complete: "Concluir objetivo",
        reopen: "Reabrir objetivo"
    };

    cartao.querySelectorAll(
        "[data-objective-action]"
    ).forEach(function (botao) {

        const acao = botao.getAttribute("data-objective-action");
        botao.hidden = !acoesVisiveis[acao];
        botao.setAttribute(
            "aria-label",
            `${nomesAcoes[acao]}: ${objetivo.title}`
        );
        botao.addEventListener("click", function () {
            executarAcaoObjetivo(objetivo.id, acao);
        });

    });


    return cartao;

}