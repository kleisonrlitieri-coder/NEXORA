const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const assert = require("node:assert/strict");

const appSource = fs.readFileSync(
    path.join(__dirname, "..", "js", "app.js"),
    "utf8"
);

function criarAplicacao(valorInicial, opcoes = {}) {

    const armazenamento = opcoes.armazenamento || new Map();
    const alertas = [];
    const confirmacoes = [];
    const gravacoes = [];
    const elementos = new Map();
    const cartoes = [];

    if (valorInicial !== undefined) {
        armazenamento.set("nexora_objetivos", valorInicial);
    }

    function criarElemento(nome = "div") {

        return {
            tagName: nome.toUpperCase(),
            hidden: false,
            disabled: false,
            required: false,
            value: "",
            textContent: "",
            innerHTML: "",
            className: "",
            children: [],
            attributes: {},
            listeners: {},
            classList: {
                add() {
                    this.values = this.values || new Set();
                    Array.from(arguments).forEach(function (classe) {
                        this.values.add(classe);
                    }, this);
                },
                remove() {
                    this.values = this.values || new Set();
                    Array.from(arguments).forEach(function (classe) {
                        this.values.delete(classe);
                    }, this);
                }
            },
            addEventListener(nome, callback) {
                this.listeners[nome] = callback;
            },
            setAttribute(nomeAtributo, valor) {
                this.attributes[nomeAtributo] = String(valor);
            },
            removeAttribute(nomeAtributo) {
                delete this.attributes[nomeAtributo];
            },
            replaceChildren() {
                this.children = Array.from(arguments);
            },
            appendChild(child) {
                this.children.push(child);
            },
            focus() {
                this.focused = true;
            },
            reset() {}
        };

    }

    const document = {
        addEventListener() {},
        querySelectorAll(seletor) {
            if (seletor === "[data-objective-card]") {
                return cartoes;
            }

            if (seletor === "#btn-definir-proxima-acao, #btn-editar-proxima-acao") {
                return [
                    this.querySelector("#btn-definir-proxima-acao"),
                    this.querySelector("#btn-editar-proxima-acao")
                ];
            }

            return [];
        },
        createElement(nome) {
            return criarElemento(nome);
        },
        querySelector(seletor) {
            if (!elementos.has(seletor)) {
                elementos.set(seletor, criarElemento());
            }

            return elementos.get(seletor);
        }
    };

    const contexto = vm.createContext({
        document,
        localStorage: {
            getItem(chave) {
                if (opcoes.falharLeitura) {
                    throw new Error("Falha de leitura simulada.");
                }

                return armazenamento.has(chave)
                    ? armazenamento.get(chave)
                    : null;
            },
            setItem(chave, valor) {
                if (opcoes.falharGravacao ||
                    (opcoes.falharGravacaoPreferencias &&
                        chave === "nexora_preferencias")) {
                    throw new Error("Falha de gravação simulada.");
                }

                gravacoes.push(valor);
                armazenamento.set(chave, valor);
            }
        },
        alert(mensagem) {
            alertas.push(mensagem);
        },
        confirm(mensagem) {
            confirmacoes.push(mensagem);
            return opcoes.confirmacao !== false;
        },
        console: {
            log() {},
            error() {}
        }
    });

    vm.runInContext(appSource, contexto);

    return {
        contexto,
        armazenamento,
        alertas,
        confirmacoes,
        gravacoes,
        cartoes,
        elementos,
        obterObjetivos() {
            return JSON.parse(
                vm.runInContext("JSON.stringify(objetivos)", contexto)
            );
        },
        obterElemento(seletor) {
            return elementos.get(seletor);
        }
    };

}

function objetivoBase(alteracoes = {}) {

    return Object.assign({
        id: "objetivo-teste",
        title: "Objetivo de teste",
        status: "active",
        stages: [
            {
                id: "etapa-teste",
                title: "Etapa de teste",
                completedAt: null
            }
        ],
        nextAction: null
    }, alteracoes);

}

function iniciarPersonalizacao(app) {

    assert.equal(
        vm.runInContext("carregarPreferencias()", app.contexto),
        true
    );
    vm.runInContext(
        "configurarPersonalizacao(); apresentarBoasVindas();",
        app.contexto
    );

}


function cartaoComAlvosDeFoco(id) {

    const titulo = {
        focused: false,
        focus() {
            this.focused = true;
        }
    };
    const botaoEditar = {
        hidden: false,
        focused: false,
        focus() {
            this.focused = true;
        }
    };

    return {
        titulo,
        botaoEditar,
        getAttribute(nome) {
            return nome === "data-objective-id" ? id : null;
        },
        querySelector(seletor) {
            if (seletor === ".objective-card__title") {
                return titulo;
            }

            if (seletor === '[data-objective-action="edit"]') {
                return botaoEditar;
            }

            return null;
        }
    };

}

function prepararAplicacaoEtapas(objetivo, opcoes = {}) {

    const app = criarAplicacao(JSON.stringify([objetivo]), opcoes);

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );

    app.contexto.apresentarObjetivos = function () {};
    app.contexto.apresentarDetalheJornada = function () {};
    app.contexto.focarEtapa = function () {};
    [
        "#formulario-etapa",
        "#formulario-proxima-acao",
        "#journey-stage-delete-resolution"
    ].forEach(function (seletor) {
        app.contexto.document.querySelector(seletor).hidden = true;
    });
    vm.runInContext(
        `jornadaAbertaId = ${JSON.stringify(objetivo.id)}`,
        app.contexto
    );

    return app;

}

test("inicializa history nos três objetivos de demonstração", function () {

    const app = criarAplicacao();

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );

    const objetivos = app.obterObjetivos();
    const salvos = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    );

    assert.equal(objetivos.length, 3);
    assert.deepEqual(objetivos.map(function (objetivo) {
        return objetivo.history;
    }), [[], [], []]);
    assert.equal(objetivos[0].title, "Aprender desenvolvimento web");
    assert.equal(objetivos[0].nextAction.stageId, "etapa-002");
    assert.ok(salvos.every(function (objetivo) {
        return Array.isArray(objetivo.history) &&
            !Object.hasOwn(objetivo, "progressHistory");
    }));

});

test("só disponibiliza objetivos de demonstração após gravar com sucesso", function () {

    const app = criarAplicacao();
    const setItemOriginal = app.contexto.localStorage.setItem;
    let prontoDuranteGravacao = null;
    let objetivosDuranteGravacao = null;

    app.contexto.localStorage.setItem = function (chave, valor) {
        prontoDuranteGravacao = vm.runInContext(
            "armazenamentoPronto",
            app.contexto
        );
        objetivosDuranteGravacao = app.obterObjetivos();
        return setItemOriginal.call(this, chave, valor);
    };

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    assert.equal(prontoDuranteGravacao, false);
    assert.deepEqual(objetivosDuranteGravacao, []);
    assert.equal(
        vm.runInContext("armazenamentoPronto", app.contexto),
        true
    );
    assert.equal(app.obterObjetivos().length, 3);
    assert.equal(app.gravacoes.length, 1);
    assert.equal(
        JSON.parse(app.armazenamento.get("nexora_objetivos")).length,
        3
    );

});

test("falha na gravação inicial bloqueia os dados de demonstração", function () {

    const app = criarAplicacao(undefined, { falharGravacao: true });

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        false
    );
    assert.equal(
        vm.runInContext("armazenamentoPronto", app.contexto),
        false
    );
    assert.deepEqual(app.obterObjetivos(), []);
    assert.equal(app.armazenamento.has("nexora_objetivos"), false);
    assert.equal(app.gravacoes.length, 0);
    assert.equal(app.alertas.length, 1);
    assert.match(app.alertas[0], /Não foi possível salvar/);

});

test("primeiro acesso mostra convite opcional sem exigir o nome", function () {

    const app = criarAplicacao();
    iniciarPersonalizacao(app);

    assert.equal(
        app.obterElemento("#form-preferencias").hidden,
        false
    );
    assert.equal(
        app.obterElemento("#preferencias-nome").required,
        false
    );
    assert.equal(
        app.obterElemento("#btn-agora-nao").hidden,
        false
    );
    assert.equal(
        app.obterElemento("#btn-personalizar-saudacao").hidden,
        true
    );
    assert.doesNotMatch(
        app.obterElemento("#welcome-greeting").textContent,
        /undefined|null/
    );

});

test("salva o nome em preferências separadas e mantém após recarregar", function () {

    const app = criarAplicacao();
    const objetivosOriginais = JSON.stringify([
        objetivoBase({ id: "objetivo-preservado" })
    ]);
    app.armazenamento.set("nexora_objetivos", objetivosOriginais);
    iniciarPersonalizacao(app);

    app.obterElemento("#preferencias-nome").value = "  Marina  ";
    app.obterElemento("#form-preferencias").listeners.submit({
        preventDefault() {}
    });

    assert.deepEqual(
        JSON.parse(app.armazenamento.get("nexora_preferencias")),
        { name: "Marina", promptDismissed: true }
    );
    assert.equal(
        app.armazenamento.get("nexora_objetivos"),
        objetivosOriginais
    );
    assert.match(
        app.obterElemento("#welcome-greeting").textContent,
        /Marina/
    );

    const recarregada = criarAplicacao(undefined, {
        armazenamento: app.armazenamento
    });
    iniciarPersonalizacao(recarregada);

    assert.equal(
        recarregada.obterElemento("#form-preferencias").hidden,
        true
    );
    assert.match(
        recarregada.obterElemento("#welcome-greeting").textContent,
        /Marina/
    );

});

test("permite alterar e apagar o nome sem modificar objetivos existentes", function () {

    const objetivosOriginais = JSON.stringify([
        objetivoBase({ id: "objetivo-inalterado" })
    ]);
    const armazenamento = new Map([
        ["nexora_objetivos", objetivosOriginais],
        ["nexora_preferencias", JSON.stringify({
            name: "Ana",
            promptDismissed: true
        })]
    ]);
    const app = criarAplicacao(undefined, { armazenamento });
    iniciarPersonalizacao(app);

    app.obterElemento("#btn-personalizar-saudacao").listeners.click();
    assert.equal(
        app.obterElemento("#preferencias-nome").value,
        "Ana"
    );
    app.obterElemento("#preferencias-nome").value = "Joana";
    app.obterElemento("#form-preferencias").listeners.submit({
        preventDefault() {}
    });
    assert.match(
        app.obterElemento("#welcome-greeting").textContent,
        /Joana/
    );

    app.obterElemento("#btn-personalizar-saudacao").listeners.click();
    app.obterElemento("#btn-apagar-nome").listeners.click();

    assert.deepEqual(
        JSON.parse(app.armazenamento.get("nexora_preferencias")),
        { name: "", promptDismissed: true }
    );
    assert.doesNotMatch(
        app.obterElemento("#welcome-greeting").textContent,
        /Joana/
    );
    assert.equal(
        app.armazenamento.get("nexora_objetivos"),
        objetivosOriginais
    );

});

test("dispensar convite persiste a escolha e não o reapresenta", function () {

    const app = criarAplicacao();
    iniciarPersonalizacao(app);
    app.obterElemento("#btn-agora-nao").listeners.click();

    assert.deepEqual(
        JSON.parse(app.armazenamento.get("nexora_preferencias")),
        { name: "", promptDismissed: true }
    );
    assert.equal(
        app.obterElemento("#form-preferencias").hidden,
        true
    );

    const recarregada = criarAplicacao(undefined, {
        armazenamento: app.armazenamento
    });
    iniciarPersonalizacao(recarregada);

    assert.equal(
        recarregada.obterElemento("#form-preferencias").hidden,
        true
    );
    assert.match(
        recarregada.obterElemento("#welcome-greeting").textContent,
        /^(Bom dia|Boa tarde|Boa noite)\.$/
    );

});

test("saudação acompanha a hora local e trata nomes como texto", function () {

    const app = criarAplicacao();
    const nome = '<img src=x onerror=alert(1)> & "Nexora"';

    assert.equal(vm.runInContext("obterSaudacao(4)", app.contexto), "Boa noite");
    assert.equal(vm.runInContext("obterSaudacao(5)", app.contexto), "Bom dia");
    assert.equal(vm.runInContext("obterSaudacao(11)", app.contexto), "Bom dia");
    assert.equal(vm.runInContext("obterSaudacao(12)", app.contexto), "Boa tarde");
    assert.equal(vm.runInContext("obterSaudacao(17)", app.contexto), "Boa tarde");
    assert.equal(vm.runInContext("obterSaudacao(18)", app.contexto), "Boa noite");
    assert.equal(
        vm.runInContext(
            "obterSaudacao()",
            app.contexto
        ),
        vm.runInContext(
            "obterSaudacao(new Date().getHours())",
            app.contexto
        )
    );

    app.armazenamento.set("nexora_preferencias", JSON.stringify({
        name: nome,
        promptDismissed: true
    }));
    iniciarPersonalizacao(app);

    assert.equal(
        app.obterElemento("#welcome-greeting").textContent,
        `${vm.runInContext("obterSaudacao()", app.contexto)}, ${nome}.`
    );
    assert.equal(
        app.obterElemento("#welcome-greeting").innerHTML,
        ""
    );

});

test("falha ao salvar preferências não altera nem bloqueia objetivos", function () {

    const objetivo = objetivoBase({
        id: "objetivo-preferencias",
        updatedAt: "2020-01-01T00:00:00.000Z"
    });
    const dadosObjetivosOriginais = JSON.stringify([objetivo]);
    const app = criarAplicacao(dadosObjetivosOriginais, {
        falharGravacaoPreferencias: true
    });

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    app.contexto.apresentarObjetivos = function () {};
    iniciarPersonalizacao(app);
    app.obterElemento("#preferencias-nome").value = "Pessoa";
    app.obterElemento("#form-preferencias").listeners.submit({
        preventDefault() {}
    });

    assert.equal(
        app.armazenamento.get("nexora_objetivos"),
        dadosObjetivosOriginais
    );
    assert.equal(
        app.armazenamento.has("nexora_preferencias"),
        false
    );
    assert.match(
        app.obterElemento("#feedback-preferencias").textContent,
        /Não foi possível salvar/
    );
    assert.equal(
        app.obterElemento("#form-preferencias").hidden,
        false
    );

    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-preferencias", "pause")',
            app.contexto
        ),
        true
    );
    assert.equal(app.obterObjetivos()[0].status, "paused");

});

test("adiciona history vazio a registros antigos sem campo de histórico", function () {

    const app = criarAplicacao(JSON.stringify([
        objetivoBase({ legacyField: "preservar" })
    ]));

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );

    const objetivo = app.obterObjetivos()[0];

    assert.deepEqual(objetivo.history, []);
    assert.equal(objetivo.legacyField, "preservar");
    assert.equal(Object.hasOwn(objetivo, "progressHistory"), false);

});

test("migra progressHistory sem perder registros ou campos desconhecidos", function () {

    const legado = objetivoBase({
        customGoalField: "preservar",
        progressHistory: [
            {
                id: "nota-legada",
                text: "Nota existente",
                createdAt: "2026-12-01T10:00:00.000Z",
                customNoteField: "também preservar"
            }
        ]
    });
    const valorOriginal = JSON.stringify([legado]);
    const app = criarAplicacao(valorOriginal);

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );

    const migradoEmMemoria = app.obterObjetivos()[0];

    assert.equal(migradoEmMemoria.customGoalField, "preservar");
    assert.equal(Object.hasOwn(migradoEmMemoria, "progressHistory"), false);
    assert.deepEqual(migradoEmMemoria.history, [
        {
            id: "nota-legada",
            text: "Nota existente",
            createdAt: "2026-12-01T10:00:00.000Z",
            customNoteField: "também preservar",
            type: "note",
            sourceStageId: null,
            stageTitle: null
        }
    ]);
    assert.equal(
        app.armazenamento.get("nexora_objetivos"),
        valorOriginal
    );

    assert.equal(
        vm.runInContext("salvarObjetivos()", app.contexto),
        true
    );

    const salvo = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];

    assert.equal(Object.hasOwn(salvo, "progressHistory"), false);
    assert.equal(salvo.history[0].type, "note");
    assert.equal(salvo.history[0].customNoteField, "também preservar");

});

test("combina history e progressHistory sem perder campos ao migrar", function () {

    const objetivo = objetivoBase({
        legacyObjectiveField: "preservar no objetivo",
        history: [{
            id: "registro-atual",
            type: "stage_completed",
            createdAt: "2026-12-02T10:00:00.000Z",
            text: "Etapa concluída",
            sourceStageId: "etapa-removida",
            stageTitle: "Título fotografado",
            currentOnlyField: "preservar no registro atual"
        }],
        progressHistory: [{
            id: "registro-legado",
            text: "Nota legada",
            createdAt: "2026-12-01T10:00:00.000Z",
            legacyOnlyField: "preservar no registro legado"
        }]
    });
    const app = criarAplicacao(JSON.stringify([objetivo]));

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );

    const convertido = app.obterObjetivos()[0];

    assert.equal(convertido.history.length, 2);
    assert.deepEqual(convertido.history.map(function (registro) {
        return registro.id;
    }), ["registro-atual", "registro-legado"]);
    assert.equal(convertido.history[0].currentOnlyField, "preservar no registro atual");
    assert.equal(convertido.history[0].sourceStageId, "etapa-removida");
    assert.equal(convertido.history[0].stageTitle, "Título fotografado");
    assert.equal(convertido.history[1].legacyOnlyField, "preservar no registro legado");
    assert.equal(convertido.legacyObjectiveField, "preservar no objetivo");
    assert.equal(Object.hasOwn(convertido, "progressHistory"), false);

    assert.equal(
        vm.runInContext("salvarObjetivos()", app.contexto),
        true
    );

    const salvo = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];

    assert.equal(salvo.history.length, 2);
    assert.deepEqual(salvo.history.map(function (registro) {
        return registro.id;
    }), ["registro-atual", "registro-legado"]);
    assert.equal(salvo.history[0].currentOnlyField, "preservar no registro atual");
    assert.equal(salvo.history[1].legacyOnlyField, "preservar no registro legado");
    assert.equal(Object.hasOwn(salvo, "progressHistory"), false);

});

test("IDs repetidos entre os dois históricos invalidam sem sobrescrever dados", function () {

    const dadosOriginais = JSON.stringify([
        objetivoBase({
            history: [{
                id: "id-repetido",
                type: "note",
                createdAt: "2026-12-02T10:00:00.000Z",
                text: "Registro atual",
                sourceStageId: null,
                stageTitle: null,
                currentOnlyField: "valor atual"
            }],
            progressHistory: [{
                id: "id-repetido",
                text: "Registro legado",
                createdAt: "2026-12-01T10:00:00.000Z",
                legacyOnlyField: "valor legado"
            }]
        })
    ]);
    const app = criarAplicacao(dadosOriginais);

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        false
    );
    assert.equal(
        app.armazenamento.get("nexora_objetivos"),
        dadosOriginais
    );
    assert.equal(app.gravacoes.length, 0);
    assert.equal(app.alertas.length, 1);

});

test("aceita os quatro tipos aprovados com todos os campos do histórico", function () {

    const registros = [
        {
            id: "historico-1",
            type: "note",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Nota",
            sourceStageId: null,
            stageTitle: null
        },
        {
            id: "historico-2",
            type: "stage_completed",
            createdAt: "2026-12-02T10:00:00.000Z",
            text: "Etapa concluída",
            sourceStageId: "etapa-teste",
            stageTitle: "Etapa de teste"
        },
        {
            id: "historico-3",
            type: "objective_completed",
            createdAt: "2026-12-03T10:00:00.000Z",
            text: "Objetivo concluído",
            sourceStageId: null,
            stageTitle: null
        },
        {
            id: "historico-4",
            type: "objective_reopened",
            createdAt: "2026-12-04T10:00:00.000Z",
            text: "Objetivo reaberto",
            sourceStageId: null,
            stageTitle: null
        }
    ];
    const app = criarAplicacao();
    const objetivos = [objetivoBase({ history: registros })];

    assert.equal(
        vm.runInContext(
            `normalizarEValidarObjetivos(${JSON.stringify(objetivos)}).length`,
            app.contexto
        ),
        1
    );

});

test("migra eventos válidos de objetivo sem vínculo com etapa", function () {

    const eventos = [
        {
            id: "historico-conclusao-legado",
            type: "objective_completed",
            createdAt: "2026-12-03T10:00:00.000Z",
            text: "Objetivo concluído",
            sourceStageId: null,
            stageTitle: null
        },
        {
            id: "historico-reabertura-legado",
            type: "objective_reopened",
            createdAt: "2026-12-04T10:00:00.000Z",
            text: "Objetivo reaberto",
            sourceStageId: null,
            stageTitle: null
        }
    ];
    const app = criarAplicacao();
    const normalizados = JSON.parse(vm.runInContext(
        `JSON.stringify(normalizarEValidarObjetivos(${JSON.stringify([
            objetivoBase({ progressHistory: eventos })
        ])}))`,
        app.contexto
    ));

    assert.deepEqual(normalizados[0].history, eventos);
    assert.equal(
        Object.hasOwn(normalizados[0], "progressHistory"),
        false
    );

});

test("rejeita eventos de objetivo vinculados em históricos atuais e legados sem sobrescrever dados", function () {

    for (const campoHistorico of ["history", "progressHistory"]) {
        for (const tipo of ["objective_completed", "objective_reopened"]) {
            const registro = {
                id: `historico-${campoHistorico}-${tipo}`,
                type: tipo,
                createdAt: "2026-12-05T10:00:00.000Z",
                text: tipo === "objective_completed"
                    ? "Objetivo concluído"
                    : "Objetivo reaberto",
                sourceStageId: "etapa-teste",
                stageTitle: "Etapa de teste"
            };
            const dadosOriginais = JSON.stringify([
                objetivoBase({
                    [campoHistorico]: [registro]
                })
            ]);
            const app = criarAplicacao(dadosOriginais);

            assert.equal(
                vm.runInContext("carregarObjetivos()", app.contexto),
                false
            );
            assert.equal(
                app.armazenamento.get("nexora_objetivos"),
                dadosOriginais
            );
            assert.equal(app.gravacoes.length, 0);
            assert.equal(
                vm.runInContext("armazenamentoPronto", app.contexto),
                false
            );
            assert.deepEqual(app.obterObjetivos(), []);
        }
    }

});

test("mantém histórico válido quando a etapa de origem foi excluída", function () {

    const registro = {
        id: "historico-etapa-removida",
        type: "stage_completed",
        createdAt: "2026-12-05T10:00:00.000Z",
        text: "Etapa concluída",
        sourceStageId: "etapa-ja-excluida",
        stageTitle: "Título original da etapa"
    };
    const valorInicial = JSON.stringify([
        objetivoBase({
            stages: [],
            history: [registro]
        })
    ]);
    const app = criarAplicacao(valorInicial);

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    assert.deepEqual(app.obterObjetivos()[0].history, [registro]);
    assert.equal(
        vm.runInContext("salvarObjetivos()", app.contexto),
        true
    );

    const salvo = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];

    assert.equal(salvo.stages.length, 0);
    assert.equal(salvo.history[0].sourceStageId, "etapa-ja-excluida");
    assert.equal(salvo.history[0].stageTitle, "Título original da etapa");

});

test("rejeita tipos, campos obrigatórios e referências inválidos no histórico", function () {

    const registroValido = {
        id: "historico-1",
        type: "note",
        createdAt: "2026-12-01T10:00:00.000Z",
        text: "Nota",
        sourceStageId: null,
        stageTitle: null
    };
    const casosInvalidos = [
        Object.assign({}, registroValido, { type: "unknown" }),
        Object.assign({}, registroValido, {
            sourceStageId: 42,
            stageTitle: "Etapa"
        }),
        Object.assign({}, registroValido, { createdAt: "data-inválida" }),
        Object.assign({}, registroValido, { stageTitle: undefined }),
        Object.assign({}, registroValido, { sourceStageId: undefined }),
        Object.assign({}, registroValido, {
            sourceStageId: "etapa-teste",
            stageTitle: null
        }),
        Object.assign({}, registroValido, {
            type: "stage_completed"
        })
    ];
    const app = criarAplicacao();

    casosInvalidos.forEach(function (registro) {

        const objetivo = objetivoBase({ history: [registro] });

        assert.throws(function () {
            vm.runInContext(
                `normalizarEValidarObjetivos(${JSON.stringify([objetivo])})`,
                app.contexto
            );
        });

    });

});

test("valida combinações de status e completedAt sem inventar datas", function () {

    const dataValida = "2026-12-05T10:00:00.000Z";
    const casos = [
        { status: "active", completedAt: null, valido: true },
        { status: "active", valido: true },
        { status: "paused", completedAt: null, valido: true },
        { status: "paused", completedAt: dataValida, valido: false },
        { status: "completed", completedAt: dataValida, valido: true },
        { status: "completed", completedAt: null, valido: false },
        { status: "completed", valido: false },
        { status: "completed", completedAt: "data-inválida", valido: false },
        { status: "active", completedAt: dataValida, valido: false }
    ];
    const app = criarAplicacao();

    casos.forEach(function (caso) {
        const objetivo = objetivoBase({
            status: caso.status,
            completedAt: caso.completedAt
        });
        const validar = function () {
            return vm.runInContext(
                `normalizarEValidarObjetivos(${JSON.stringify([objetivo])})`,
                app.contexto
            );
        };

        if (caso.valido) {
            const normalizado = validar()[0];
            assert.equal(
                normalizado.completedAt,
                caso.status === "completed" ? dataValida : null
            );
        } else {
            assert.throws(validar);
        }
    });

    for (const casoInvalido of [
        { status: "completed", completedAt: null },
        { status: "active", completedAt: dataValida },
        { status: "paused", completedAt: dataValida }
    ]) {
        const dadosOriginais = JSON.stringify([
            objetivoBase(casoInvalido)
        ]);
        const appComDadosInvalidos = criarAplicacao(dadosOriginais);

        assert.equal(
            vm.runInContext(
                "carregarObjetivos()",
                appComDadosInvalidos.contexto
            ),
            false
        );
        assert.equal(
            appComDadosInvalidos.armazenamento.get("nexora_objetivos"),
            dadosOriginais
        );
        assert.equal(appComDadosInvalidos.gravacoes.length, 0);
        assert.equal(
            vm.runInContext(
                "armazenamentoPronto",
                appComDadosInvalidos.contexto
            ),
            false
        );
    }

});

test("dados inválidos permanecem intactos e bloqueiam o cadastro", function () {

    const dadosInvalidos = JSON.stringify([
        objetivoBase({
            history: [{
                id: "historico-invalido",
                type: "tipo-invalido",
                createdAt: "2026-12-01T10:00:00.000Z",
                text: "Registro",
                sourceStageId: null,
                stageTitle: null
            }]
        })
    ]);
    const app = criarAplicacao(dadosInvalidos);

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        false
    );
    assert.equal(
        app.armazenamento.get("nexora_objetivos"),
        dadosInvalidos
    );
    assert.equal(app.alertas.length, 1);

    vm.runInContext("configurarFormularioObjetivo()", app.contexto);
    app.obterElemento("#objetivo-titulo").value = "Nova tentativa";
    app.obterElemento("#form-objetivo").listeners.submit({
        preventDefault() {}
    });

    assert.equal(
        app.armazenamento.get("nexora_objetivos"),
        dadosInvalidos
    );
    assert.equal(app.gravacoes.length, 0);
    assert.match(
        app.obterElemento("#feedback-objetivo").textContent,
        /preservar seus dados/
    );

});

test("cadastro atual persiste novo objetivo sem alterar histórico existente", function () {

    const existente = objetivoBase({
        id: "objetivo-existente",
        history: [{
            id: "nota-existente",
            type: "note",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Registro existente",
            sourceStageId: null,
            stageTitle: null
        }]
    });
    const app = criarAplicacao(JSON.stringify([existente]));

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    app.contexto.apresentarObjetivos = function () {};
    vm.runInContext("configurarFormularioObjetivo()", app.contexto);
    app.obterElemento("#objetivo-titulo").value = "Novo objetivo";
    app.obterElemento("#objetivo-descricao").value = "";
    app.obterElemento("#form-objetivo").listeners.submit({
        preventDefault() {}
    });

    const salvos = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    );

    assert.equal(salvos.length, 2);
    assert.equal(salvos[0].history[0].text, "Registro existente");
    assert.deepEqual(salvos[1].history, []);
    assert.equal(salvos[1].completedAt, null);
    assert.ok(Number.isFinite(Date.parse(salvos[1].updatedAt)));

});

test("edição preserva ID, jornada, ação, histórico e campos desconhecidos", function () {

    const objetivo = objetivoBase({
        id: "objetivo-editar",
        description: "Descrição anterior",
        customField: { keep: true },
        history: [{
            id: "nota-preservada",
            type: "note",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Nota preservada",
            sourceStageId: "etapa-teste",
            stageTitle: "Etapa de teste"
        }],
        nextAction: {
            text: "Continuar",
            stageId: "etapa-teste"
        }
    });
    const app = criarAplicacao(JSON.stringify([objetivo]));
    const cartaoAtualizado = cartaoComAlvosDeFoco("objetivo-editar");
    let atualizacoesVisaoGeral = 0;

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    app.contexto.apresentarObjetivos = function () {
        atualizacoesVisaoGeral += 1;
        app.cartoes.push(cartaoAtualizado);
    };
    vm.runInContext("configurarFormularioObjetivo()", app.contexto);
    app.obterElemento("#formulario-objetivo").hidden = true;
    assert.equal(
        vm.runInContext('iniciarEdicaoObjetivo("objetivo-editar")', app.contexto),
        true
    );
    assert.equal(
        app.obterElemento("#formulario-objetivo-titulo").textContent,
        "Editar objetivo"
    );
    app.obterElemento("#objetivo-titulo").value = "Título alterado";
    app.obterElemento("#objetivo-descricao").value = "Descrição alterada";
    app.obterElemento("#form-objetivo").listeners.submit({
        preventDefault() {}
    });

    const salvo = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];

    assert.equal(salvo.id, "objetivo-editar");
    assert.equal(salvo.title, "Título alterado");
    assert.equal(salvo.description, "Descrição alterada");
    assert.deepEqual(salvo.stages, objetivo.stages);
    assert.deepEqual(salvo.nextAction, objetivo.nextAction);
    assert.deepEqual(salvo.history, objetivo.history);
    assert.deepEqual(salvo.customField, { keep: true });
    assert.equal(salvo.completedAt, null);
    assert.ok(Number.isFinite(Date.parse(salvo.updatedAt)));
    assert.equal(atualizacoesVisaoGeral, 1);
    assert.equal(cartaoAtualizado.titulo.focused, true);

});

test("cancelar edição devolve o foco ao botão Editar do objetivo", function () {

    const app = criarAplicacao(JSON.stringify([
        objetivoBase({ id: "objetivo-cancelar-edicao" })
    ]));
    const cartao = cartaoComAlvosDeFoco("objetivo-cancelar-edicao");

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    app.cartoes.push(cartao);
    vm.runInContext("configurarFormularioObjetivo()", app.contexto);
    app.obterElemento("#formulario-objetivo").hidden = true;

    assert.equal(
        vm.runInContext(
            'iniciarEdicaoObjetivo("objetivo-cancelar-edicao")',
            app.contexto
        ),
        true
    );
    app.obterElemento("#btn-cancelar-objetivo").listeners.click();

    assert.equal(cartao.botaoEditar.focused, true);
    assert.equal(app.obterElemento("#formulario-objetivo").hidden, true);
    assert.notEqual(app.obterElemento("#btn-novo-objetivo").focused, true);

});

test("pausar, retomar, concluir e reabrir atualizam estado e datas", function () {

    const objetivo = objetivoBase({
        id: "objetivo-estados",
        updatedAt: "2020-01-01T00:00:00.000Z",
        history: [{
            id: "hist-1",
            type: "note",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Preservar",
            sourceStageId: null,
            stageTitle: null
        }]
    });
    const app = criarAplicacao(JSON.stringify([objetivo]));
    let atualizacoesVisaoGeral = 0;

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    app.contexto.apresentarObjetivos = function () {
        atualizacoesVisaoGeral += 1;
    };

    for (const [acao, statusEsperado] of [
        ["pause", "paused"],
        ["resume", "active"],
        ["complete", "completed"],
        ["reopen", "active"]
    ]) {
        assert.equal(
            vm.runInContext(
                `executarAcaoObjetivo("objetivo-estados", "${acao}")`,
                app.contexto
            ),
            true
        );

        const atualizado = app.obterObjetivos()[0];

        assert.equal(atualizado.id, "objetivo-estados");
        assert.equal(atualizado.status, statusEsperado);
        assert.ok(Number.isFinite(Date.parse(atualizado.updatedAt)));
        if (acao === "complete") {
            assert.equal(atualizado.history.length, 2);
            assert.equal(atualizado.history[1].type, "objective_completed");
            assert.equal(atualizado.history[1].text, "Objetivo concluído");
            assert.equal(
                atualizado.history[1].createdAt,
                atualizado.updatedAt
            );
        } else if (acao === "reopen") {
            assert.equal(atualizado.history.length, 3);
            assert.equal(atualizado.history[2].type, "objective_reopened");
            assert.equal(atualizado.history[2].text, "Objetivo reaberto");
            assert.equal(
                atualizado.history[2].createdAt,
                atualizado.updatedAt
            );
        } else {
            assert.deepEqual(atualizado.history, objetivo.history);
        }

        if (statusEsperado === "completed") {
            assert.ok(Number.isFinite(Date.parse(atualizado.completedAt)));
            assert.equal(atualizado.completedAt, atualizado.updatedAt);
        } else {
            assert.equal(atualizado.completedAt, null);
        }
    }

    assert.equal(app.confirmacoes.length, 1);
    assert.equal(atualizacoesVisaoGeral, 4);
    const salvoAposReabertura = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];
    assert.equal(salvoAposReabertura.status, "active");
    assert.equal(salvoAposReabertura.completedAt, null);

});

test("mensagens de conclusão e retomada só aparecem após salvar objetivos", function () {

    const objetivo = objetivoBase({
        id: "objetivo-mensagens",
        updatedAt: "2020-01-01T00:00:00.000Z"
    });
    const app = criarAplicacao(JSON.stringify([objetivo]));
    const feedbacksDuranteGravacao = [];
    const setItemOriginal = app.contexto.localStorage.setItem;

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    app.contexto.apresentarObjetivos = function () {};
    app.contexto.localStorage.setItem = function (chave, valor) {
        if (chave === "nexora_objetivos") {
            feedbacksDuranteGravacao.push(
                app.contexto.document.querySelector(
                    "#feedback-objetivo"
                ).textContent
            );
        }
        return setItemOriginal.call(this, chave, valor);
    };

    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-mensagens", "complete")',
            app.contexto
        ),
        true
    );
    assert.doesNotMatch(
        feedbacksDuranteGravacao[0],
        /Parabéns/
    );
    assert.match(
        app.obterElemento("#feedback-objetivo").textContent,
        /Parabéns por concluir/
    );

    app.contexto.localStorage.setItem = function () {
        throw new Error("Falha de gravação simulada.");
    };
    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-mensagens", "reopen")',
            app.contexto
        ),
        false
    );
    assert.equal(app.obterObjetivos()[0].status, "completed");
    assert.match(
        app.obterElemento("#feedback-objetivo").textContent,
        /Não foi possível salvar/
    );
    assert.doesNotMatch(
        app.obterElemento("#feedback-objetivo").textContent,
        /Que bom ver/
    );

    app.contexto.localStorage.setItem = setItemOriginal;
    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-mensagens", "reopen")',
            app.contexto
        ),
        true
    );
    assert.match(
        app.obterElemento("#feedback-objetivo").textContent,
        /Que bom ver/
    );

    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-mensagens", "pause")',
            app.contexto
        ),
        true
    );
    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-mensagens", "resume")',
            app.contexto
        ),
        true
    );
    assert.match(
        app.obterElemento("#feedback-objetivo").textContent,
        /Siga no seu ritmo/
    );

});

test("mensagem acolhedora da etapa só aparece depois de gravar", function () {

    const objetivo = objetivoBase({
        id: "objetivo-mensagem-etapa",
        updatedAt: "2020-01-01T00:00:00.000Z"
    });
    const app = prepararAplicacaoEtapas(objetivo);
    const setItemOriginal = app.contexto.localStorage.setItem;
    let feedbackDuranteGravacao = "";

    app.contexto.apresentarObjetivos = function () {};
    app.contexto.apresentarDetalheJornada = function () {};
    app.contexto.localStorage.setItem = function (chave, valor) {
        if (chave === "nexora_objetivos") {
            feedbackDuranteGravacao =
                app.contexto.document.querySelector(
                    "#journey-feedback"
                ).textContent;
        }
        return setItemOriginal.call(this, chave, valor);
    };

    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-mensagem-etapa", "etapa-teste", "complete")',
            app.contexto
        ),
        true
    );
    assert.doesNotMatch(feedbackDuranteGravacao, /Muito bem/);
    assert.match(
        app.obterElemento("#journey-feedback").textContent,
        /Muito bem — etapa concluída/
    );

});

test("cancelar confirmações preserva objetivos e excluir exige confirmação", function () {

    const app = criarAplicacao(
        JSON.stringify([objetivoBase({ id: "objetivo-confirmar" })]),
        { confirmacao: false }
    );
    let atualizacoesVisaoGeral = 0;

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    app.contexto.apresentarObjetivos = function () {
        atualizacoesVisaoGeral += 1;
    };

    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-confirmar", "complete")',
            app.contexto
        ),
        false
    );
    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-confirmar", "delete")',
            app.contexto
        ),
        false
    );
    assert.equal(app.obterObjetivos().length, 1);
    assert.equal(app.gravacoes.length, 0);
    assert.equal(atualizacoesVisaoGeral, 0);
    assert.equal(app.confirmacoes.length, 2);

    app.contexto.confirm = function () {
        return true;
    };

    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-confirmar", "delete")',
            app.contexto
        ),
        true
    );
    assert.equal(app.obterObjetivos().length, 0);
    assert.equal(atualizacoesVisaoGeral, 1);

});

test("falha ao gravar não altera os dados em memória nem a visão geral", function () {

    const original = objetivoBase({ id: "objetivo-falha" });
    const dadosOriginais = JSON.stringify([original]);
    const app = criarAplicacao(
        dadosOriginais,
        { falharGravacao: true }
    );
    let atualizacoesVisaoGeral = 0;

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    app.contexto.apresentarObjetivos = function () {
        atualizacoesVisaoGeral += 1;
    };

    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-falha", "pause")',
            app.contexto
        ),
        false
    );
    assert.equal(app.obterObjetivos()[0].status, "active");
    assert.equal(
        app.armazenamento.get("nexora_objetivos"),
        dadosOriginais
    );
    assert.equal(atualizacoesVisaoGeral, 0);
    assert.match(
        app.obterElemento("#feedback-objetivo").textContent,
        /Seus dados foram mantidos/
    );

});

test("falha ao gravar edição preserva os dados originais e mantém formulário aberto", function () {

    const original = objetivoBase({
        id: "objetivo-edicao-falha",
        title: "Título original",
        customField: "preservar"
    });
    const dadosOriginais = JSON.stringify([original]);
    const app = criarAplicacao(
        dadosOriginais,
        { falharGravacao: true }
    );
    let atualizacoesVisaoGeral = 0;

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    app.contexto.apresentarObjetivos = function () {
        atualizacoesVisaoGeral += 1;
    };
    vm.runInContext("configurarFormularioObjetivo()", app.contexto);
    app.obterElemento("#formulario-objetivo").hidden = true;
    assert.equal(
        vm.runInContext(
            'iniciarEdicaoObjetivo("objetivo-edicao-falha")',
            app.contexto
        ),
        true
    );
    app.obterElemento("#objetivo-titulo").value = "Tentativa de alteração";
    app.obterElemento("#form-objetivo").listeners.submit({
        preventDefault() {}
    });

    assert.equal(app.obterObjetivos()[0].title, "Título original");
    assert.equal(app.obterObjetivos()[0].customField, "preservar");
    assert.equal(
        app.armazenamento.get("nexora_objetivos"),
        dadosOriginais
    );
    assert.equal(app.obterElemento("#formulario-objetivo").hidden, false);
    assert.equal(atualizacoesVisaoGeral, 0);

});

test("cria e edita etapas preservando IDs, dados existentes e histórico", function () {

    const objetivo = objetivoBase({
        id: "objetivo-etapas-crud",
        updatedAt: "2020-01-01T00:00:00.000Z",
        customGoalField: { preserve: true },
        stages: [{
            id: "etapa-estavel",
            title: "Título anterior",
            completedAt: null,
            customStageField: "preservar"
        }],
        nextAction: {
            text: "Continuar",
            stageId: "etapa-estavel"
        },
        history: [{
            id: "historico-etapas",
            type: "stage_completed",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Registro anterior",
            sourceStageId: "etapa-removida",
            stageTitle: "Título fotografado",
            customHistoryField: "preservar"
        }]
    });
    const app = prepararAplicacaoEtapas(objetivo);

    assert.equal(
        vm.runInContext('salvarEtapa(null, "Nova etapa")', app.contexto),
        true
    );

    let atualizado = app.obterObjetivos()[0];
    const idNovaEtapa = atualizado.stages[1].id;

    assert.match(idNovaEtapa, /^etapa-/);
    assert.equal(atualizado.stages[1].title, "Nova etapa");
    assert.equal(atualizado.stages[1].completedAt, null);
    assert.equal(
        vm.runInContext(
            'salvarEtapa("etapa-estavel", "Título atualizado")',
            app.contexto
        ),
        true
    );

    atualizado = app.obterObjetivos()[0];
    assert.equal(atualizado.stages[0].id, "etapa-estavel");
    assert.equal(atualizado.stages[0].title, "Título atualizado");
    assert.equal(atualizado.stages[0].customStageField, "preservar");
    assert.equal(atualizado.stages[1].id, idNovaEtapa);
    assert.deepEqual(atualizado.nextAction, objetivo.nextAction);
    assert.deepEqual(atualizado.history, objetivo.history);
    assert.deepEqual(atualizado.customGoalField, { preserve: true });
    assert.ok(Date.parse(atualizado.updatedAt) > Date.parse(objetivo.updatedAt));

});

test("reordena, conclui e reabre etapas preservando histórico e status do objetivo", function () {

    const objetivo = objetivoBase({
        id: "objetivo-etapas-estados",
        status: "paused",
        updatedAt: "2020-01-01T00:00:00.000Z",
        stages: [
            {
                id: "etapa-um",
                title: "Primeira",
                completedAt: null,
                customField: "preservar"
            },
            {
                id: "etapa-dois",
                title: "Segunda",
                completedAt: null
            }
        ],
        history: [{
            id: "historico-etapa",
            type: "stage_completed",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Registro preservado",
            sourceStageId: "etapa-removida",
            stageTitle: "Título preservado"
        }]
    });
    const app = prepararAplicacaoEtapas(objetivo);

    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-etapas-estados", "etapa-dois", "move-up")',
            app.contexto
        ),
        true
    );
    assert.deepEqual(
        app.obterObjetivos()[0].stages.map(function (etapa) {
            return etapa.id;
        }),
        ["etapa-dois", "etapa-um"]
    );

    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-etapas-estados", "etapa-dois", "complete")',
            app.contexto
        ),
        true
    );
    let atualizado = app.obterObjetivos()[0];
    assert.ok(Number.isFinite(Date.parse(atualizado.stages[0].completedAt)));
    assert.ok(Number.isFinite(Date.parse(atualizado.updatedAt)));
    assert.equal(
        atualizado.stages[0].completedAt,
        atualizado.updatedAt
    );
    const timestampConclusao = atualizado.updatedAt;

    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-etapas-estados", "etapa-dois", "reopen")',
            app.contexto
        ),
        true
    );
    atualizado = app.obterObjetivos()[0];
    assert.equal(atualizado.stages[0].completedAt, null);
    assert.equal(atualizado.status, "paused");
    assert.equal(atualizado.history.length, 2);
    assert.deepEqual(atualizado.history[0], objetivo.history[0]);
    assert.equal(atualizado.history[1].type, "stage_completed");
    assert.equal(
        atualizado.history[1].text,
        "Etapa concluída: Segunda"
    );
    assert.equal(
        atualizado.history[1].sourceStageId,
        "etapa-dois"
    );
    assert.equal(atualizado.history[1].stageTitle, "Segunda");
    assert.equal(atualizado.history[1].createdAt, timestampConclusao);
    assert.equal(atualizado.stages[1].customField, "preservar");

});

test("exige decisão explícita antes de excluir a etapa vinculada à próxima ação", function () {

    const objetivo = objetivoBase({
        id: "objetivo-etapa-vinculada",
        nextAction: {
            text: "Continuar",
            stageId: "etapa-teste"
        }
    });
    const valorOriginal = JSON.stringify([objetivo]);
    const app = prepararAplicacaoEtapas(objetivo);
    const memoriaOriginal = app.obterObjetivos()[0];

    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-etapa-vinculada", "etapa-teste", "delete")',
            app.contexto
        ),
        false
    );
    assert.equal(app.confirmacoes.length, 0);
    assert.equal(app.gravacoes.length, 0);
    assert.equal(app.armazenamento.get("nexora_objetivos"), valorOriginal);
    assert.deepEqual(app.obterObjetivos()[0], memoriaOriginal);
    assert.equal(
        app.obterElemento("#journey-stage-delete-resolution").hidden,
        false
    );
    assert.equal(
        app.obterElemento('[data-delete-resolution="reassign"]').disabled,
        true
    );

});

test("exclusão cancelada não grava e exclusão confirmada preserva o histórico", function () {

    const objetivo = objetivoBase({
        id: "objetivo-excluir-etapa",
        nextAction: null,
        customGoalField: "preservar",
        stages: [
            {
                id: "etapa-removivel",
                title: "Etapa removível",
                completedAt: null,
                customStageField: "preservar"
            }
        ],
        history: [{
            id: "historico-da-etapa",
            type: "stage_completed",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Conclusão registrada",
            sourceStageId: "etapa-removivel",
            stageTitle: "Etapa removível"
        }]
    });
    const valorOriginal = JSON.stringify([objetivo]);
    const app = prepararAplicacaoEtapas(
        objetivo,
        { confirmacao: false }
    );

    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-excluir-etapa", "etapa-removivel", "delete")',
            app.contexto
        ),
        false
    );
    assert.equal(app.gravacoes.length, 0);
    assert.equal(app.armazenamento.get("nexora_objetivos"), valorOriginal);
    assert.equal(app.obterObjetivos()[0].stages.length, 1);

    app.contexto.confirm = function () {
        return true;
    };
    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-excluir-etapa", "etapa-removivel", "delete")',
            app.contexto
        ),
        true
    );

    const salvo = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];
    assert.equal(salvo.stages.length, 0);
    assert.equal(salvo.history[0].sourceStageId, "etapa-removivel");
    assert.equal(salvo.history[0].stageTitle, "Etapa removível");
    assert.equal(salvo.customGoalField, "preservar");

});

test("falha ao gravar etapa mantém armazenamento, memória e visões anteriores", function () {

    const objetivo = objetivoBase({
        id: "objetivo-falha-etapa",
        updatedAt: "2020-01-01T00:00:00.000Z"
    });
    const valorOriginal = JSON.stringify([objetivo]);
    const app = prepararAplicacaoEtapas(
        objetivo,
        { falharGravacao: true }
    );
    const memoriaOriginal = app.obterObjetivos()[0];
    let atualizacoesVisaoGeral = 0;
    let atualizacoesDetalhe = 0;

    app.contexto.apresentarObjetivos = function () {
        atualizacoesVisaoGeral += 1;
    };
    app.contexto.apresentarDetalheJornada = function () {
        atualizacoesDetalhe += 1;
    };

    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-falha-etapa", "etapa-teste", "complete")',
            app.contexto
        ),
        false
    );
    assert.equal(app.armazenamento.get("nexora_objetivos"), valorOriginal);
    assert.deepEqual(app.obterObjetivos()[0], memoriaOriginal);
    assert.equal(atualizacoesVisaoGeral, 0);
    assert.equal(atualizacoesDetalhe, 0);
    assert.match(
        app.obterElemento("#journey-feedback").textContent,
        /Seus dados foram mantidos/
    );

});

test("grava a alteração da etapa antes de atualizar memória e as visões", function () {

    const objetivo = objetivoBase({
        id: "objetivo-ordem-gravacao",
        updatedAt: "2020-01-01T00:00:00.000Z"
    });
    const app = prepararAplicacaoEtapas(objetivo);
    const setItemOriginal = app.contexto.localStorage.setItem;
    let etapasNaMemoriaDuranteGravacao = null;
    let atualizacoesVisaoGeral = 0;
    let atualizacoesDetalhe = 0;

    app.contexto.localStorage.setItem = function (chave, valor) {
        etapasNaMemoriaDuranteGravacao =
            app.obterObjetivos()[0].stages.length;
        return setItemOriginal.call(this, chave, valor);
    };
    app.contexto.apresentarObjetivos = function () {
        atualizacoesVisaoGeral += 1;
    };
    app.contexto.apresentarDetalheJornada = function () {
        atualizacoesDetalhe += 1;
    };

    assert.equal(
        vm.runInContext('salvarEtapa(null, "Nova etapa")', app.contexto),
        true
    );
    assert.equal(etapasNaMemoriaDuranteGravacao, 1);
    assert.equal(app.obterObjetivos()[0].stages.length, 2);
    assert.equal(atualizacoesVisaoGeral, 1);
    assert.equal(atualizacoesDetalhe, 1);

});

test("navegação abre o detalhe e devolve foco ao link da jornada", function () {

    const objetivo = objetivoBase({ id: "objetivo-navegacao" });
    const app = prepararAplicacaoEtapas(objetivo);
    const link = {
        focused: false,
        focus() {
            this.focused = true;
        }
    };
    const cartao = {
        getAttribute(nome) {
            return nome === "data-objective-id" ? objetivo.id : null;
        },
        querySelector(seletor) {
            return seletor === "[data-objective-link]" ? link : null;
        }
    };
    app.cartoes.push(cartao);
    app.contexto.apresentarDetalheJornada = function () {};

    assert.equal(
        vm.runInContext('abrirJornada("objetivo-navegacao")', app.contexto),
        true
    );
    assert.equal(app.obterElemento("#overview-view").hidden, true);
    assert.equal(app.obterElemento("#journey-detail").hidden, false);
    assert.equal(app.obterElemento("#journey-title").focused, true);

    vm.runInContext("fecharJornada()", app.contexto);
    assert.equal(app.obterElemento("#overview-view").hidden, false);
    assert.equal(app.obterElemento("#journey-detail").hidden, true);
    assert.equal(link.focused, true);

});

test("valida próxima ação com stageId nulo e rejeita referências inválidas", function () {

    const app = criarAplicacao();
    const acaoSemEtapa = objetivoBase({
        nextAction: {
            text: "Revisar o plano",
            stageId: null
        }
    });

    assert.equal(
        vm.runInContext(
            `normalizarEValidarObjetivos(${JSON.stringify([acaoSemEtapa])}).length`,
            app.contexto
        ),
        1
    );

    for (const stageId of ["", "etapa-inexistente", 42]) {
        const objetivo = objetivoBase({
            nextAction: {
                text: "Revisar o plano",
                stageId
            }
        });

        assert.throws(function () {
            vm.runInContext(
                `normalizarEValidarObjetivos(${JSON.stringify([objetivo])})`,
                app.contexto
            );
        });
    }

    const objetivoA = objetivoBase({
        id: "objetivo-a",
        nextAction: {
            text: "Ação cruzada",
            stageId: "etapa-do-objetivo-b"
        }
    });
    const objetivoB = objetivoBase({
        id: "objetivo-b",
        stages: [{
            id: "etapa-do-objetivo-b",
            title: "Etapa do objetivo B",
            completedAt: null
        }]
    });

    assert.throws(function () {
        vm.runInContext(
            `normalizarEValidarObjetivos(${JSON.stringify([objetivoA, objetivoB])})`,
            app.contexto
        );
    });

});

test("cria próxima ação não vinculada e mantém no máximo uma por objetivo", function () {

    const objetivo = objetivoBase({
        id: "objetivo-criar-acao",
        stages: [],
        nextAction: null,
        updatedAt: "2020-01-01T00:00:00.000Z",
        customGoalField: "preservar",
        history: [{
            id: "historico-acao",
            type: "note",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Histórico preservado",
            sourceStageId: null,
            stageTitle: null
        }]
    });
    const app = prepararAplicacaoEtapas(objetivo);

    assert.equal(
        vm.runInContext(
            'salvarProximaAcao("  Preparar apresentação  ", "")',
            app.contexto
        ),
        true
    );

    const salvo = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];
    assert.deepEqual(salvo.nextAction, {
        text: "Preparar apresentação",
        stageId: null
    });
    assert.equal(salvo.id, objetivo.id);
    assert.equal(salvo.customGoalField, "preservar");
    assert.deepEqual(salvo.history, objetivo.history);
    assert.ok(Date.parse(salvo.updatedAt) > Date.parse(objetivo.updatedAt));
    assert.equal(app.gravacoes.length, 1);

});

test("edita e reatribui próxima ação preservando campos desconhecidos", function () {

    const objetivo = objetivoBase({
        id: "objetivo-editar-acao",
        updatedAt: "2020-01-01T00:00:00.000Z",
        customGoalField: { keep: true },
        stages: [
            {
                id: "etapa-acao-a",
                title: "Etapa A",
                completedAt: null
            },
            {
                id: "etapa-acao-b",
                title: "Etapa B",
                completedAt: null
            }
        ],
        nextAction: {
            text: "Ação anterior",
            stageId: "etapa-acao-a",
            customActionField: "preservar"
        },
        history: [{
            id: "historico-acao-editada",
            type: "note",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Histórico preservado",
            sourceStageId: "etapa-removida",
            stageTitle: "Título fotografado",
            customHistoryField: "preservar"
        }]
    });
    const app = prepararAplicacaoEtapas(objetivo);

    assert.equal(
        vm.runInContext(
            'salvarProximaAcao("Ação atualizada", "etapa-acao-b")',
            app.contexto
        ),
        true
    );
    let salvo = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];

    assert.deepEqual(salvo.nextAction, {
        text: "Ação atualizada",
        stageId: "etapa-acao-b",
        customActionField: "preservar"
    });
    assert.deepEqual(salvo.history, objetivo.history);
    assert.deepEqual(salvo.customGoalField, { keep: true });

    assert.equal(
        vm.runInContext(
            'salvarProximaAcao("Ação sem etapa", null)',
            app.contexto
        ),
        true
    );
    salvo = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];
    assert.equal(salvo.nextAction.stageId, null);
    assert.equal(salvo.nextAction.customActionField, "preservar");
    assert.deepEqual(salvo.history, objetivo.history);
    assert.equal(app.gravacoes.length, 2);

});

test("recusa etapa pertencente a outro objetivo e texto vazio sem gravar", function () {

    const objetivoA = objetivoBase({
        id: "objetivo-etapa-propria",
        stages: [{
            id: "etapa-propria",
            title: "Etapa própria",
            completedAt: null
        }]
    });
    const objetivoB = objetivoBase({
        id: "objetivo-etapa-alheia",
        stages: [{
            id: "etapa-alheia",
            title: "Etapa alheia",
            completedAt: null
        }]
    });
    const app = criarAplicacao(JSON.stringify([objetivoA, objetivoB]));

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    app.contexto.apresentarObjetivos = function () {};
    app.contexto.apresentarDetalheJornada = function () {};
    app.contexto.focarEtapa = function () {};
    [
        "#formulario-etapa",
        "#formulario-proxima-acao",
        "#journey-stage-delete-resolution"
    ].forEach(function (seletor) {
        app.contexto.document.querySelector(seletor).hidden = true;
    });
    vm.runInContext(
        'jornadaAbertaId = "objetivo-etapa-propria"',
        app.contexto
    );
    const valorOriginal = app.armazenamento.get("nexora_objetivos");

    assert.equal(
        vm.runInContext(
            'salvarProximaAcao("Ação", "etapa-alheia")',
            app.contexto
        ),
        false
    );
    assert.equal(
        vm.runInContext(
            'salvarProximaAcao("   ", "etapa-propria")',
            app.contexto
        ),
        false
    );
    assert.equal(app.gravacoes.length, 0);
    assert.equal(
        app.armazenamento.get("nexora_objetivos"),
        valorOriginal
    );
    assert.equal(app.obterObjetivos()[0].nextAction, null);

});

test("remove próxima ação somente após confirmação e atualiza updatedAt", function () {

    const objetivo = objetivoBase({
        id: "objetivo-remover-acao",
        updatedAt: "2020-01-01T00:00:00.000Z",
        nextAction: {
            text: "Ação removível",
            stageId: null,
            customActionField: "preservar até a remoção"
        },
        history: [{
            id: "historico-remocao-acao",
            type: "note",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Manter",
            sourceStageId: null,
            stageTitle: null
        }]
    });
    const app = prepararAplicacaoEtapas(
        objetivo,
        { confirmacao: false }
    );
    const valorOriginal = app.armazenamento.get("nexora_objetivos");

    assert.equal(
        vm.runInContext("removerProximaAcao()", app.contexto),
        false
    );
    assert.equal(app.gravacoes.length, 0);
    assert.equal(
        app.armazenamento.get("nexora_objetivos"),
        valorOriginal
    );

    app.contexto.confirm = function () {
        return true;
    };
    assert.equal(
        vm.runInContext("removerProximaAcao()", app.contexto),
        true
    );

    const salvo = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];
    assert.equal(salvo.nextAction, null);
    assert.deepEqual(salvo.history, objetivo.history);
    assert.ok(Date.parse(salvo.updatedAt) > Date.parse(objetivo.updatedAt));
    assert.equal(app.gravacoes.length, 1);

});

test("excluir etapa vinculada permite reatribuir em uma única gravação", function () {

    const objetivo = objetivoBase({
        id: "objetivo-reatribuir-acao",
        updatedAt: "2020-01-01T00:00:00.000Z",
        customGoalField: "preservar",
        stages: [
            {
                id: "etapa-vinculada",
                title: "Etapa vinculada",
                completedAt: null
            },
            {
                id: "etapa-alternativa",
                title: "Etapa alternativa",
                completedAt: null,
                customStageField: "preservar"
            }
        ],
        nextAction: {
            text: "Ação em andamento",
            stageId: "etapa-vinculada",
            customActionField: "preservar"
        },
        history: [{
            id: "historico-da-etapa-vinculada",
            type: "stage_completed",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Registro anterior",
            sourceStageId: "etapa-vinculada",
            stageTitle: "Etapa vinculada"
        }]
    });
    const app = prepararAplicacaoEtapas(objetivo);

    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-reatribuir-acao", "etapa-vinculada", "delete")',
            app.contexto
        ),
        false
    );
    assert.equal(
        app.obterElemento("#journey-stage-delete-resolution").hidden,
        false
    );
    assert.equal(app.gravacoes.length, 0);
    app.obterElemento("#etapa-substituta-proxima-acao").value =
        "etapa-alternativa";

    assert.equal(
        vm.runInContext('resolverExclusaoEtapa("reassign")', app.contexto),
        true
    );

    const salvo = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];
    assert.deepEqual(salvo.stages.map(function (etapa) {
        return etapa.id;
    }), ["etapa-alternativa"]);
    assert.equal(salvo.nextAction.stageId, "etapa-alternativa");
    assert.equal(salvo.nextAction.customActionField, "preservar");
    assert.equal(salvo.stages[0].customStageField, "preservar");
    assert.equal(salvo.customGoalField, "preservar");
    assert.deepEqual(salvo.history, objetivo.history);
    assert.ok(Date.parse(salvo.updatedAt) > Date.parse(objetivo.updatedAt));
    assert.equal(app.gravacoes.length, 1);
    assert.equal(
        app.obterElemento("#journey-stage-delete-resolution").hidden,
        true
    );

});

test("excluir etapa vinculada também permite remover ação explicitamente ou cancelar", function () {

    function objetivoComAcao(id) {
        return objetivoBase({
            id,
            stages: [
                {
                    id: "etapa-vinculada",
                    title: "Etapa vinculada",
                    completedAt: null
                },
                {
                    id: "etapa-alternativa",
                    title: "Etapa alternativa",
                    completedAt: null
                }
            ],
            nextAction: {
                text: "Ação vinculada",
                stageId: "etapa-vinculada"
            }
        });
    }

    const appRemover = prepararAplicacaoEtapas(
        objetivoComAcao("objetivo-remover-acao-vinculada")
    );
    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-remover-acao-vinculada", "etapa-vinculada", "delete")',
            appRemover.contexto
        ),
        false
    );
    assert.equal(
        vm.runInContext(
            'resolverExclusaoEtapa("remove-action")',
            appRemover.contexto
        ),
        true
    );

    const salvoRemover = JSON.parse(
        appRemover.armazenamento.get("nexora_objetivos")
    )[0];
    assert.equal(salvoRemover.nextAction, null);
    assert.equal(salvoRemover.stages.length, 1);
    assert.equal(appRemover.gravacoes.length, 1);

    const appCancelar = prepararAplicacaoEtapas(
        objetivoComAcao("objetivo-cancelar-exclusao-vinculada")
    );
    const valorOriginal = appCancelar.armazenamento.get("nexora_objetivos");

    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-cancelar-exclusao-vinculada", "etapa-vinculada", "delete")',
            appCancelar.contexto
        ),
        false
    );
    vm.runInContext("cancelarResolucaoExclusaoEtapa()", appCancelar.contexto);
    assert.equal(appCancelar.gravacoes.length, 0);
    assert.equal(
        appCancelar.armazenamento.get("nexora_objetivos"),
        valorOriginal
    );
    assert.equal(appCancelar.obterObjetivos()[0].stages.length, 2);
    assert.equal(
        appCancelar.obterElemento("#journey-stage-delete-resolution").hidden,
        true
    );

});

test("falha na gravação da exclusão vinculada preserva ação, etapa e painel", function () {

    const objetivo = objetivoBase({
        id: "objetivo-falha-resolucao",
        stages: [
            {
                id: "etapa-vinculada",
                title: "Etapa vinculada",
                completedAt: null
            },
            {
                id: "etapa-alternativa",
                title: "Etapa alternativa",
                completedAt: null
            }
        ],
        nextAction: {
            text: "Ação vinculada",
            stageId: "etapa-vinculada"
        }
    });
    const app = prepararAplicacaoEtapas(
        objetivo,
        { falharGravacao: true }
    );
    const valorOriginal = app.armazenamento.get("nexora_objetivos");
    const memoriaOriginal = app.obterObjetivos()[0];

    vm.runInContext(
        'executarAcaoEtapa("objetivo-falha-resolucao", "etapa-vinculada", "delete")',
        app.contexto
    );
    app.obterElemento("#etapa-substituta-proxima-acao").value =
        "etapa-alternativa";

    assert.equal(
        vm.runInContext('resolverExclusaoEtapa("reassign")', app.contexto),
        false
    );
    assert.equal(app.armazenamento.get("nexora_objetivos"), valorOriginal);
    assert.deepEqual(app.obterObjetivos()[0], memoriaOriginal);
    assert.equal(
        app.obterElemento("#journey-stage-delete-resolution").hidden,
        false
    );
    assert.match(
        app.obterElemento("#journey-feedback").textContent,
        /Seus dados foram mantidos/
    );

});

test("adiciona nota aparada preservando registros e campos desconhecidos", function () {

    const registroAntigo = {
        id: "historico-antigo",
        type: "note",
        createdAt: "2026-12-01T10:00:00.000Z",
        text: "Nota existente",
        sourceStageId: null,
        stageTitle: null,
        customHistoryField: "preservar"
    };
    const objetivo = objetivoBase({
        id: "objetivo-nota",
        updatedAt: "2020-01-01T00:00:00.000Z",
        history: [registroAntigo],
        customGoalField: { keep: true }
    });
    const app = prepararAplicacaoEtapas(objetivo);
    let historicoDuranteGravacao = null;
    let atualizacoesVisaoGeral = 0;
    let atualizacoesDetalhe = 0;
    const setItemOriginal = app.contexto.localStorage.setItem;

    app.contexto.localStorage.setItem = function (chave, valor) {
        historicoDuranteGravacao = app.obterObjetivos()[0].history.length;
        return setItemOriginal.call(this, chave, valor);
    };
    app.contexto.apresentarObjetivos = function () {
        atualizacoesVisaoGeral += 1;
    };
    app.contexto.apresentarDetalheJornada = function () {
        atualizacoesDetalhe += 1;
        app.contexto.apresentarHistorico(app.obterObjetivos()[0]);
    };

    assert.equal(
        vm.runInContext(
            'adicionarNotaProgresso("  Minha atualização  ")',
            app.contexto
        ),
        true
    );

    const salvo = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];
    const novaNota = salvo.history[1];

    assert.equal(historicoDuranteGravacao, 1);
    assert.equal(novaNota.type, "note");
    assert.equal(novaNota.text, "Minha atualização");
    assert.equal(novaNota.sourceStageId, null);
    assert.equal(novaNota.stageTitle, null);
    assert.equal(novaNota.createdAt, salvo.updatedAt);
    assert.notEqual(novaNota.id, registroAntigo.id);
    assert.equal(salvo.history[0].customHistoryField, "preservar");
    assert.deepEqual(salvo.customGoalField, { keep: true });
    assert.equal(atualizacoesVisaoGeral, 1);
    assert.equal(atualizacoesDetalhe, 1);
    assert.equal(
        app.obterElemento("#journey-history-list").children.length,
        2
    );

});

test("rejeita notas vazias após aparar espaços sem gravar", function () {

    const objetivo = objetivoBase({
        id: "objetivo-nota-vazia",
        history: [{
            id: "historico-preservado",
            type: "note",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Não alterar",
            sourceStageId: null,
            stageTitle: null
        }]
    });
    const app = prepararAplicacaoEtapas(objetivo);
    const armazenamentoOriginal =
        app.armazenamento.get("nexora_objetivos");
    const memoriaOriginal = app.obterObjetivos()[0];

    for (const texto of ["", "   ", " \n\t "]) {
        assert.equal(
            vm.runInContext(
                `adicionarNotaProgresso(${JSON.stringify(texto)})`,
                app.contexto
            ),
            false
        );
    }

    assert.equal(app.gravacoes.length, 0);
    assert.equal(
        app.armazenamento.get("nexora_objetivos"),
        armazenamentoOriginal
    );
    assert.deepEqual(app.obterObjetivos()[0], memoriaOriginal);
    assert.match(
        app.obterElemento("#journey-feedback").textContent,
        /Escreva uma nota/
    );

});

test("concluir etapa registra uma vez o título fotografado e não registra reabertura", function () {

    const objetivo = objetivoBase({
        id: "objetivo-evento-etapa",
        updatedAt: "2020-01-01T00:00:00.000Z",
        customGoalField: "preservar",
        stages: [{
            id: "etapa-evento",
            title: "JavaScript",
            completedAt: null,
            customStageField: "preservar"
        }],
        history: [{
            id: "historico-preexistente",
            type: "note",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Manter",
            sourceStageId: null,
            stageTitle: null,
            customHistoryField: "preservar"
        }]
    });
    const app = prepararAplicacaoEtapas(objetivo);

    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-evento-etapa", "etapa-evento", "complete")',
            app.contexto
        ),
        true
    );

    let salvo = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];
    const evento = salvo.history[1];

    assert.equal(evento.type, "stage_completed");
    assert.equal(evento.text, "Etapa concluída: JavaScript");
    assert.equal(evento.sourceStageId, "etapa-evento");
    assert.equal(evento.stageTitle, "JavaScript");
    assert.equal(evento.createdAt, salvo.updatedAt);
    assert.equal(evento.createdAt, salvo.stages[0].completedAt);
    assert.equal(salvo.history[0].customHistoryField, "preservar");
    assert.equal(salvo.stages[0].customStageField, "preservar");
    assert.equal(salvo.customGoalField, "preservar");

    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-evento-etapa", "etapa-evento", "complete")',
            app.contexto
        ),
        false
    );
    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-evento-etapa", "etapa-evento", "reopen")',
            app.contexto
        ),
        true
    );
    salvo = JSON.parse(
        app.armazenamento.get("nexora_objetivos")
    )[0];
    assert.equal(salvo.history.length, 2);
    assert.equal(salvo.stages[0].completedAt, null);

});

test("concluir e reabrir objetivo registram eventos sem duplicar ou registrar pausa", function () {

    const objetivo = objetivoBase({
        id: "objetivo-eventos-status",
        updatedAt: "2020-01-01T00:00:00.000Z",
        history: [{
            id: "historico-status-original",
            type: "note",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Preservar",
            sourceStageId: null,
            stageTitle: null
        }],
        customGoalField: "preservar"
    });
    const app = criarAplicacao(JSON.stringify([objetivo]));

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    app.contexto.apresentarObjetivos = function () {};

    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-eventos-status", "complete")',
            app.contexto
        ),
        true
    );

    let salvo = app.obterObjetivos()[0];
    let evento = salvo.history[1];
    assert.equal(evento.type, "objective_completed");
    assert.equal(evento.text, "Objetivo concluído");
    assert.equal(evento.sourceStageId, null);
    assert.equal(evento.stageTitle, null);
    assert.equal(evento.createdAt, salvo.updatedAt);
    assert.equal(evento.createdAt, salvo.completedAt);
    assert.equal(salvo.customGoalField, "preservar");

    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-eventos-status", "complete")',
            app.contexto
        ),
        false
    );
    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-eventos-status", "reopen")',
            app.contexto
        ),
        true
    );
    salvo = app.obterObjetivos()[0];
    evento = salvo.history[2];
    assert.equal(evento.type, "objective_reopened");
    assert.equal(evento.text, "Objetivo reaberto");
    assert.equal(evento.sourceStageId, null);
    assert.equal(evento.stageTitle, null);
    assert.equal(evento.createdAt, salvo.updatedAt);
    assert.equal(salvo.completedAt, null);

    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-eventos-status", "pause")',
            app.contexto
        ),
        true
    );
    assert.equal(
        vm.runInContext(
            'executarAcaoObjetivo("objetivo-eventos-status", "resume")',
            app.contexto
        ),
        true
    );
    assert.equal(app.obterObjetivos()[0].history.length, 3);

});

test("apresenta histórico em ordem decrescente estável e como texto", function () {

    const mesmoHorario = "2026-12-02T10:00:00.000Z";
    const htmlComoTexto = "<img src=x onerror=alert(1)>";
    const objetivo = objetivoBase({
        id: "objetivo-ordenacao-historico",
        history: [
            {
                id: "historico-antigo",
                type: "note",
                createdAt: "2026-12-01T10:00:00.000Z",
                text: "Antigo",
                sourceStageId: null,
                stageTitle: null
            },
            {
                id: "historico-empate-1",
                type: "objective_completed",
                createdAt: mesmoHorario,
                text: "Objetivo concluído",
                sourceStageId: null,
                stageTitle: null
            },
            {
                id: "historico-empate-2",
                type: "stage_completed",
                createdAt: mesmoHorario,
                text: htmlComoTexto,
                sourceStageId: "etapa-removida",
                stageTitle: "Título fotografado"
            },
            {
                id: "historico-recente",
                type: "note",
                createdAt: "2026-12-03T10:00:00.000Z",
                text: "Recente",
                sourceStageId: null,
                stageTitle: null
            }
        ]
    });
    const app = criarAplicacao(JSON.stringify([objetivo]));

    assert.equal(
        vm.runInContext("carregarObjetivos()", app.contexto),
        true
    );
    const armazenamentoOriginal =
        app.armazenamento.get("nexora_objetivos");
    const ordemArmazenada = app.obterObjetivos()[0].history.map(
        function (registro) {
            return registro.id;
        }
    );

    app.contexto.apresentarHistorico(app.obterObjetivos()[0]);

    const lista = app.obterElemento("#journey-history-list");
    const registrosRenderizados = lista.children.map(function (item) {
        return item.children[0];
    });
    const textosRenderizados = registrosRenderizados.map(function (artigo) {
        return artigo.children[2].textContent;
    });

    assert.deepEqual(textosRenderizados, [
        "Recente",
        "Objetivo concluído",
        htmlComoTexto,
        "Antigo"
    ]);
    assert.equal(
        registrosRenderizados[1].children[0].textContent,
        "Objetivo concluído"
    );
    assert.equal(
        registrosRenderizados[2].children[0].textContent,
        "Etapa concluída"
    );
    assert.equal(
        registrosRenderizados[2].className,
        "journey-history__entry journey-history__entry--stage_completed"
    );
    assert.equal(
        registrosRenderizados[2].children[2].textContent,
        htmlComoTexto
    );
    assert.deepEqual(
        app.obterObjetivos()[0].history.map(function (registro) {
            return registro.id;
        }),
        ordemArmazenada
    );
    assert.equal(
        app.armazenamento.get("nexora_objetivos"),
        armazenamentoOriginal
    );

});

test("falhas de armazenamento preservam histórico, estado e rascunho da nota", function () {

    const objetivo = objetivoBase({
        id: "objetivo-falha-nota",
        history: [{
            id: "historico-original-falha",
            type: "note",
            createdAt: "2026-12-01T10:00:00.000Z",
            text: "Preservar",
            sourceStageId: null,
            stageTitle: null
        }]
    });
    const app = prepararAplicacaoEtapas(
        objetivo,
        { falharGravacao: true }
    );
    const armazenamentoOriginal =
        app.armazenamento.get("nexora_objetivos");
    const memoriaOriginal = app.obterObjetivos()[0];
    let atualizacoes = 0;

    app.contexto.apresentarObjetivos = function () {
        atualizacoes += 1;
    };
    app.contexto.apresentarDetalheJornada = function () {
        atualizacoes += 1;
    };
    vm.runInContext("configurarJornada()", app.contexto);

    const campoNota = app.obterElemento("#historico-nota-texto");
    campoNota.value = "Rascunho que deve permanecer";
    app.obterElemento("#form-historico-nota").listeners.submit({
        preventDefault() {}
    });

    assert.equal(campoNota.value, "Rascunho que deve permanecer");
    assert.equal(app.armazenamento.get("nexora_objetivos"), armazenamentoOriginal);
    assert.deepEqual(app.obterObjetivos()[0], memoriaOriginal);
    assert.equal(atualizacoes, 0);
    assert.match(
        app.obterElemento("#journey-feedback").textContent,
        /Seus dados foram mantidos/
    );

    assert.equal(
        vm.runInContext(
            'executarAcaoEtapa("objetivo-falha-nota", "etapa-teste", "complete")',
            app.contexto
        ),
        false
    );
    assert.equal(app.armazenamento.get("nexora_objetivos"), armazenamentoOriginal);
    assert.deepEqual(app.obterObjetivos()[0], memoriaOriginal);
    assert.equal(atualizacoes, 0);

});
