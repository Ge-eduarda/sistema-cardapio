(() => {
  "use strict";

  window.currentFilter = window.currentFilter || "todos";

  const state = {
    pedidosAtivos: [],
    produtos: [],
    categorias: [],
    adicionais: [],
    selectedItems: {},
    currentOrderId: null,
    modalNovoPedido: null,
    modalPdv: null,
    modalDetalhesPdv: null,
    pendingProduct: null,
    filtrosCarregados: false,
  };

  const selectors = {
    containerCards: document.getElementById("container_cards_pedidos"),
    btnConfirmarNovoPedido: document.getElementById(
      "btn_confirmar_novo_pedido",
    ),
    modalNovoPedidoEl: document.getElementById("modal_novo_pedido"),
    modalPdvEl: document.getElementById("modal_pdv_itens"),
    modalDetalhesPdvEl: document.getElementById("pdv_modal_detalhes"),
    origemSelect: document.getElementById("modal_np_origem"),
    campoMesa: document.getElementById("campo_mesa"),
    campoBalcao: document.getElementById("campo_balcao"),
    campoDelivery: document.getElementById("campo_delivery"),
    campoClienteRapido: document.getElementById("campo_cliente_rapido"),
    mesaSelect: document.getElementById("modal_np_mesa_select"),
    balcaoSelect: document.getElementById("modal_np_balcao_select"),
    nomeCliente: document.getElementById("modal_np_nome"),
    telefoneCliente: document.getElementById("modal_np_telefone"),
    ruaCliente: document.getElementById("modal_np_rua"),
    numeroCliente: document.getElementById("modal_np_numero"),
    bairroCliente: document.getElementById("modal_np_bairro"),
    complementoCliente: document.getElementById("modal_np_complemento"),
    referenciaCliente: document.getElementById("modal_np_referencia"),
    formaPagamento: document.getElementById("modal_np_forma_pagamento"),
    taxaEntrega: document.getElementById("modal_np_taxa_entrega"),
    observacoesPedido: document.getElementById("modal_np_observacoes"),
    clienteRapido: document.getElementById("modal_np_cliente"),
    pdvGrid: document.getElementById("pdv_grid_produtos"),
    pdvCategorias: document.getElementById("pdv_categorias"),
    pdvBusca: document.getElementById("pdv_busca"),
    pdvSelecionados: document.getElementById("pdv_itens_selecionados"),
    pdvSubtotal: document.getElementById("pdv_subtotal"),
    pdvDesconto: document.getElementById("pdv_desconto"),
    pdvTotal: document.getElementById("pdv_total"),
    pdvDetalhesConteudo: document.getElementById("pdv_detalhes_conteudo"),
    btnConfirmarDetalhesPdv: document.getElementById(
      "btn_confirmar_detalhes_pdv",
    ),
    btnConfirmarAdicaoItens: document.getElementById(
      "btn_confirmar_adicao_itens",
    ),
  };

  const safeText = (txt) => {
    const div = document.createElement("div");
    div.textContent = txt || "";
    return div.innerHTML;
  };

  const formatMoney = (value) => {
    const numero = Number(value || 0);
    if (Number.isNaN(numero)) {
      return "0.00";
    }
    return numero.toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  const formatTimer = (diffInSeconds) => {
    if (!Number.isFinite(diffInSeconds) || diffInSeconds < 0) {
      return "00:00";
    }

    const minutes = Math.floor(diffInSeconds / 60)
      .toString()
      .padStart(2, "0");
    const seconds = (diffInSeconds % 60).toString().padStart(2, "0");
    return `${minutes}:${seconds}`;
  };

  const showToast = (message, type = "info") => {
    const toast = document.createElement("div");
    toast.className =
      "position-fixed bottom-0 end-0 m-3 px-3 py-2 rounded shadow-sm text-white";
    const bg =
      type === "erro" ? "#dc3545" : type === "sucesso" ? "#198754" : "#0d6efd";
    toast.style.background = bg;
    toast.style.zIndex = 9999;
    toast.textContent = message;

    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
  };

  async function requestJson(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    const body = options.body;

    if (
      body !== undefined &&
      body !== null &&
      !(body instanceof FormData) &&
      typeof body !== "string"
    ) {
      headers["Content-Type"] = "application/json";
      options = { ...options, body: JSON.stringify(body), headers };
    } else {
      options = { ...options, headers };
    }

    return apiFetch(url, options);
  }

  function normalizeItem(item = {}) {
    const quantidade = Number(item.quantidade || 1);
    const precoUnitario = Number(item.preco_unitario || item.preco || 0);
    const subtotal = Number(item.subtotal || quantidade * precoUnitario || 0);

    return {
      nome: item.nome || item.nome_item || "Item",
      quantidade:
        Number.isFinite(quantidade) && quantidade > 0 ? quantidade : 1,
      preco_unitario: Number.isFinite(precoUnitario) ? precoUnitario : 0,
      subtotal: Number.isFinite(subtotal) ? subtotal : 0,
      adicionais: Array.isArray(item.adicionais) ? item.adicionais : [],
    };
  }

  function normalizePedido(pedido = {}) {
    const origem = String(pedido.origem || "balcao").toLowerCase();
    const clienteNome =
      pedido.cliente_nome ||
      pedido.cliente ||
      pedido.nome_cliente ||
      pedido.nome_mesa ||
      `Pedido #${pedido.id_pedido || ""}`;

    const telefone = pedido.cliente_telefone || pedido.telefone || "";
    const endereco =
      pedido.endereco ||
      [pedido.rua, pedido.numero, pedido.bairro].filter(Boolean).join(", ") ||
      (origem === "delivery" ? "Endereço não informado" : "Consumo no local");

    const localLabel =
      origem === "mesa"
        ? `Mesa ${pedido.mesa || pedido.identificador_mesa || pedido.id_mesa || ""}`
        : origem === "balcao"
          ? `Balcão ${pedido.mesa || pedido.identificador_mesa || pedido.id_balcao || ""}`
          : "Delivery";

    const total = Number(
      pedido.total ??
        pedido.valor_total_numero ??
        pedido.valor_total ??
        pedido.valor_total_number ??
        0,
    );

    const itens = Array.isArray(pedido.itens)
      ? pedido.itens.map((item) => normalizeItem(item))
      : [];

    const dataCriacao =
      pedido.data_criacao || pedido.data_pedido || new Date().toISOString();

    return {
      ...pedido,
      origem,
      cliente_nome: clienteNome,
      telefone,
      endereco,
      local_label: localLabel,
      total,
      itens,
      data_criacao: dataCriacao,
    };
  }

  function getOrderTitle(pedido) {
    if (
      pedido.cliente_nome &&
      pedido.cliente_nome !== `Pedido #${pedido.id_pedido}`
    ) {
      return pedido.cliente_nome;
    }

    return pedido.local_label || `Pedido #${pedido.id_pedido}`;
  }

  function getResumoItens(pedido) {
    if (!pedido.itens || pedido.itens.length === 0) {
      return "Sem itens";
    }

    return pedido.itens
      .map((item) => `${item.quantidade}x ${item.nome}`)
      .join(", ");
  }

  function renderOrders() {
    if (!selectors.containerCards) {
      return;
    }

    selectors.containerCards.innerHTML = `
      <div class="text-center py-5">
        <div class="spinner-border text-primary" role="status"></div>
        <p class="mt-2 text-muted">Sincronizando pedidos...</p>
      </div>`;

    const pedidosFiltrados = state.pedidosAtivos.filter((pedido) => {
      if (window.currentFilter === "todos") {
        return true;
      }
      return String(pedido.origem).toLowerCase() === window.currentFilter;
    });

    if (pedidosFiltrados.length === 0) {
      selectors.containerCards.innerHTML = `<p class="text-center text-muted py-5">Nenhum pedido em "${window.currentFilter}".</p>`;
      return;
    }

    selectors.containerCards.innerHTML = pedidosFiltrados
      .map((pedido) => {
        const itensHtml = pedido.itens.length
          ? pedido.itens
              .map(
                (item) =>
                  `<li>• ${item.quantidade}x ${safeText(item.nome)}</li>`,
              )
              .join("")
          : "<li>Nenhum item</li>";

        const resumoTexto = getResumoItens(pedido);
        const ehInterno = ["mesa", "balcao"].includes(pedido.origem);

        return `
          <article class="card_pedido pedido-card mb-3 tipo_${pedido.origem}">
            <div class="pedido-card__header">
              <div class="pedido-card__title-wrap">
                <p class="pedido-card__eyebrow">${safeText(pedido.local_label || pedido.origem)}</p>
                <h3>${safeText(getOrderTitle(pedido))}</h3>
                <p class="pedido-card__subtitle" title="${safeText(resumoTexto)}">
                  ${safeText(resumoTexto)}
                </p>
              </div>
              <span class="timer-display pedido-card__time" data-inicio="${pedido.data_criacao}">00:00</span>
            </div>

            <div class="pedido-card__meta">
              ${pedido.telefone ? `<span class="pedido-card__meta-item"><i class="fa-solid fa-phone"></i>${safeText(pedido.telefone)}</span>` : ""}
              <span class="pedido-card__meta-item"><i class="fa-solid fa-location-dot"></i>${safeText(pedido.endereco || "Consumo no local")}</span>
              ${ehInterno ? `<button type="button" class="pedido-card__quick-add btn-abrir-pdv" data-id="${pedido.id_pedido}" aria-label="Adicionar itens ao pedido" title="Adicionar itens ao pedido"><i class="fa-solid fa-circle-plus"></i></button>` : ""}
            </div>

            <div class="pedido-card__actions">
              <button class="btn btn-light border btn-finalizar" data-id="${pedido.id_pedido}" data-action="finalizar" aria-label="Finalizar pedido" title="Finalizar pedido">
                <i class="fa-solid fa-check"></i>
              </button>
              <button class="btn btn-light border btn-imprimir" data-id="${pedido.id_pedido}" data-action="imprimir" aria-label="Imprimir pedido" title="Imprimir pedido">
                <i class="fa-solid fa-print"></i>
              </button>
              <button class="btn btn-light border btn-excluir" data-id="${pedido.id_pedido}" data-action="excluir" aria-label="Excluir pedido" title="Excluir pedido">
                <i class="fa-solid fa-xmark"></i>
              </button>
              <button class="btn btn-light border" data-bs-toggle="collapse" data-bs-target="#detalhes_${pedido.id_pedido}" aria-label="Alternar detalhes do pedido" title="Alternar detalhes do pedido">
                <i class="fa-solid fa-chevron-down"></i>
              </button>
            </div>

            <div class="collapse pedido-card__details" id="detalhes_${pedido.id_pedido}">
              <div class="small text-secondary">
                <div class="mb-2"><span class="pedido-card__detail-label">Itens do pedido:</span></div>
                <ul class="pedido-card__detail-list">${itensHtml}</ul>
                <div class="mb-2"><span class="pedido-card__detail-label">Observações:</span> ${safeText(pedido.observacoes || "Sem observações")}</div>
                <div class="pedido-card__detail-price">
                  <span>Total atual</span>
                  <strong>R$ ${formatMoney(pedido.total)}</strong>
                </div>
              </div>
            </div>
          </article>`;
      })
      .join("");

    updateTimers();
  }

  async function loadOrders() {
    if (!selectors.containerCards) {
      return;
    }

    try {
      const response = await requestJson(
        `${window.URL_API_PEDIDOS}?acao=listar`,
        {
          method: "GET",
        },
      );

      if (!response.success) {
        showToast(
          response.message || "Não foi possível carregar os pedidos.",
          "erro",
        );
        return;
      }

      const pedidos = Array.isArray(response.dados?.pedidos)
        ? response.dados.pedidos.map((pedido) => normalizePedido(pedido))
        : [];

      state.pedidosAtivos = pedidos;
      renderOrders();
    } catch (error) {
      console.error("Erro ao carregar pedidos:", error);
      showToast("Falha ao sincronizar pedidos.", "erro");
    }
  }

  function loadLocations() {
    if (!window.URL_API_MESAS_BALCOES) {
      return;
    }

    requestJson(`${window.URL_API_MESAS_BALCOES}?acao=listar_todos`, {
      method: "GET",
    })
      .then((response) => {
        if (!response.success) {
          showToast(
            response.message || "Não foi possível carregar mesas e balcões.",
            "erro",
          );
          return;
        }

        const mesas = Array.isArray(response.dados?.mesas)
          ? response.dados.mesas
          : [];
        const balcoes = Array.isArray(response.dados?.balcoes)
          ? response.dados.balcoes
          : [];

        const renderOptions = (selectEl, itens, placeholder) => {
          if (!selectEl) {
            return;
          }

          selectEl.innerHTML = "";
          const placeholderOption = document.createElement("option");
          placeholderOption.value = "";
          placeholderOption.textContent = placeholder;
          selectEl.appendChild(placeholderOption);

          itens.forEach((item) => {
            const option = document.createElement("option");
            option.value = item.id_mesa || item.id_balcao || "";
            option.textContent = item.numero_mesa || item.nome_balcao || "";
            selectEl.appendChild(option);
          });
        };

        renderOptions(selectors.mesaSelect, mesas, "Selecione a mesa");
        renderOptions(selectors.balcaoSelect, balcoes, "Selecione o balcão");
      })
      .catch(() => {
        showToast("Falha ao carregar mesas e balcões.", "erro");
      });
  }

  function toggleOrigem() {
    const origem = selectors.origemSelect?.value || "balcao";

    const exibir = {
      mesa: ["campo_mesa", "campo_cliente_rapido"],
      balcao: ["campo_balcao", "campo_cliente_rapido"],
      delivery: ["campo_delivery"],
    };

    [
      "campo_mesa",
      "campo_balcao",
      "campo_delivery",
      "campo_cliente_rapido",
    ].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) {
        return;
      }
      el.style.display = exibir[origem]?.includes(id) ? "block" : "none";
    });
  }

  function clearNovoPedidoForm() {
    if (!selectors.modalNovoPedidoEl) {
      return;
    }

    selectors.origemSelect.value = "balcao";
    selectors.mesaSelect.value = "";
    selectors.balcaoSelect.value = "";
    selectors.nomeCliente.value = "";
    selectors.telefoneCliente.value = "";
    selectors.ruaCliente.value = "";
    selectors.numeroCliente.value = "";
    selectors.bairroCliente.value = "";
    selectors.complementoCliente.value = "";
    selectors.referenciaCliente.value = "";
    selectors.formaPagamento.value = "";
    selectors.taxaEntrega.value = "0";
    selectors.observacoesPedido.value = "";
    selectors.clienteRapido.value = "";
    toggleOrigem();
  }

  async function createPedido() {
    const origem = selectors.origemSelect?.value || "balcao";

    if (
      !selectors.origemSelect ||
      !selectors.mesaSelect ||
      !selectors.balcaoSelect
    ) {
      return;
    }

    if (origem === "mesa" && !selectors.mesaSelect.value) {
      showToast("Selecione uma mesa para continuar.", "erro");
      return;
    }

    if (origem === "balcao" && !selectors.balcaoSelect.value) {
      showToast("Selecione um balcão para continuar.", "erro");
      return;
    }

    if (origem === "delivery") {
      const camposObrigatorios = [
        selectors.nomeCliente,
        selectors.telefoneCliente,
        selectors.ruaCliente,
        selectors.numeroCliente,
        selectors.bairroCliente,
      ];

      const valido = camposObrigatorios.every(
        (input) => input && input.value.trim(),
      );
      if (!valido) {
        showToast("Preencha os campos obrigatórios do delivery.", "erro");
        return;
      }
    }

    const payload = {
      origem,
      id_mesa: origem === "mesa" ? Number(selectors.mesaSelect.value) : null,
      id_balcao:
        origem === "balcao" ? Number(selectors.balcaoSelect.value) : null,
      identificador_mesa:
        origem === "mesa"
          ? selectors.mesaSelect.options[selectors.mesaSelect.selectedIndex]
              ?.textContent || ""
          : null,
      taxa_entrega: Number(selectors.taxaEntrega?.value || 0),
      desconto: 0,
      observacoes: selectors.observacoesPedido?.value || "",
      forma_pagamento: selectors.formaPagamento?.value || "",
      cliente_rapido: {
        nome:
          selectors.clienteRapido?.value?.trim() ||
          selectors.nomeCliente?.value?.trim() ||
          "Cliente",
        telefone: selectors.telefoneCliente?.value?.trim() || "",
        rua: selectors.ruaCliente?.value?.trim() || "",
        numero: selectors.numeroCliente?.value?.trim() || "",
        bairro: selectors.bairroCliente?.value?.trim() || "",
        complemento: selectors.complementoCliente?.value?.trim() || "",
        referencia: selectors.referenciaCliente?.value?.trim() || "",
      },
    };

    if (origem !== "delivery") {
      payload.cliente_rapido = {
        nome: selectors.clienteRapido?.value?.trim() || "Cliente",
        telefone: "",
        rua: "",
        numero: "",
        bairro: "",
        complemento: "",
        referencia: "",
      };
    }

    if (selectors.btnConfirmarNovoPedido) {
      selectors.btnConfirmarNovoPedido.disabled = true;
      selectors.btnConfirmarNovoPedido.innerHTML =
        '<span class="spinner-border spinner-border-sm me-2" role="status"></span> Criando...';
    }

    try {
      const response = await requestJson(
        `${window.URL_API_PEDIDOS}?acao=criar`,
        {
          method: "POST",
          body: payload,
        },
      );

      if (!response.success) {
        showToast(
          response.message || "Não foi possível criar o pedido.",
          "erro",
        );
        return;
      }

      const idPedido = response.dados?.id_pedido;
      if (!idPedido) {
        showToast(
          "Pedido criado, mas não foi possível identificar o ID.",
          "erro",
        );
        return;
      }

      state.currentOrderId = Number(idPedido);
      showToast("Pedido criado com sucesso.", "sucesso");
      clearNovoPedidoForm();

      if (state.modalNovoPedido) {
        state.modalNovoPedido.hide();
      }

      openPdvModal();
      await loadOrders();
    } catch (error) {
      console.error("Erro ao criar pedido:", error);
      showToast("Falha ao criar pedido.", "erro");
    } finally {
      if (selectors.btnConfirmarNovoPedido) {
        selectors.btnConfirmarNovoPedido.disabled = false;
        selectors.btnConfirmarNovoPedido.innerHTML =
          '<i class="fa-solid fa-plus me-2"></i><span>Criar</span>';
      }
    }
  }

  function normalizeProductImageUrl(value) {
    let g = String(value || "").trim();

    if (!g) {
      return window.URL_SEM_FOTO || "";
    }

    if (/^https?:\/\//i.test(g) || g.startsWith("data:")) {
      return g;
    }

    if (g.charAt(0) === "/") {
      return g;
    }

    g = g
      .replace(/^\.\.\//g, "")
      .replace(/\\/g, "/")
      .replace(/^\//, "");

    if (g.indexOf("assets/uploads/") === 0) {
      g = "recursos/uploads/" + g.slice("assets/uploads/".length);
    }

    const base = String(window.APP_BASE || "").replace(/\/$/, "");
    const path = base ? `${base}/${g}` : `/${g}`;

    return path;
  }

  function formatProductCard(item) {
    const preco = formatMoney(item.preco || 0);
    const imagem = normalizeProductImageUrl(
      item.url_imagem || item.imagem || "",
    );
    const possuiImagem = Boolean(imagem);
    const quantidadeSelecionada = Number(
      state.selectedItems[String(item.id_item)]?.quantity || 0,
    );

    return `
      <article class="pdv-product-card ${quantidadeSelecionada ? "pdv-product-card--selected" : ""}">
        <div class="pdv-product-card__media">
          ${possuiImagem ? `<img src="${imagem}" alt="${safeText(item.nome)}" onerror="this.onerror=null;this.src='${window.URL_SEM_FOTO || ""}';">` : `<i class="fa-solid fa-utensils pdv-product-card__media-icon"></i>`}
          ${quantidadeSelecionada ? `<span class="pdv-product-card__badge">${quantidadeSelecionada} no pedido</span>` : ""}
        </div>

        <div class="pdv-product-card__content">
          <div class="pdv-product-card__header">
            <div class="pdv-product-card__title-wrap">
              <p class="pdv-product-card__name">${safeText(item.nome)}</p>
              <span class="pdv-product-card__category">${safeText(item.nome_categoria || "Categoria")}</span>
            </div>
            <strong class="pdv-product-card__price">R$ ${preco}</strong>
          </div>

          <div class="pdv-product-card__footer">
            <span class="pdv-product-card__qty">${quantidadeSelecionada ? `${quantidadeSelecionada} selecionado${quantidadeSelecionada > 1 ? "s" : ""}` : "Disponível"}</span>
            <button
              type="button"
              class="pdv-product-card__add-btn btn-add-produto"
              data-product-id="${item.id_item}"
              data-product-name="${encodeURIComponent(item.nome)}"
              data-product-price="${item.preco || 0}"
              aria-label="Adicionar ${safeText(item.nome)}"
              title="Adicionar ${safeText(item.nome)}"
            >
              <i class="fa-solid fa-plus"></i>
            </button>
          </div>
        </div>
      </article>`;
  }

  function updatePdvSummary() {
    const items = Object.values(state.selectedItems);
    const subtotal = items.reduce(
      (total, item) => total + Number(item.preco) * Number(item.quantity),
      0,
    );

    if (!selectors.pdvSelecionados) {
      return;
    }

    if (items.length === 0) {
      selectors.pdvSelecionados.innerHTML = `
        <div class="pdv-empty-state">
          <div class="pdv-empty-state__icon">
            <i class="fa-solid fa-basket-shopping"></i>
          </div>
          <h3>Nenhum item selecionado</h3>
          <p>Adicione produtos do catálogo para montar o pedido.</p>
        </div>`;
    } else {
      selectors.pdvSelecionados.innerHTML = items
        .map(
          (item) => `
            <div class="pdv-summary-item">
              <div class="pdv-summary-item--header">
                <div>
                  <p class="pdv-summary-item--name">${safeText(item.nome)}</p>
                </div>
                <button
                  type="button"
                  class="pdv-summary-item--remove btn-remove-item"
                  data-product-id="${item.id}"
                  aria-label="Remover ${safeText(item.nome)}"
                >
                  <i class="fa-solid fa-xmark"></i>
                </button>
              </div>
              <div class="pdv-summary-item--qty">
                <button
                  type="button"
                  class="pdv-qty-btn btn-adjust-qty"
                  data-product-id="${item.id}"
                  data-step="-1"
                  aria-label="Diminuir quantidade"
                >
                  −
                </button>
                <span class="pdv-qty-display">${item.quantity}</span>
                <button
                  type="button"
                  class="pdv-qty-btn btn-adjust-qty"
                  data-product-id="${item.id}"
                  data-step="1"
                  aria-label="Aumentar quantidade"
                >
                  +
                </button>
              </div>
              <div class="d-flex justify-content-between align-items-center">
                <span class="small text-muted">Preço unitário</span>
                <strong class="pdv-summary-item--price">R$ ${formatMoney(item.preco)}</strong>
              </div>
            </div>`,
        )
        .join("");
    }

    if (selectors.pdvSubtotal) {
      selectors.pdvSubtotal.textContent = formatMoney(subtotal);
    }

    if (selectors.pdvDesconto) {
      selectors.pdvDesconto.textContent = "0.00";
    }

    if (selectors.pdvTotal) {
      selectors.pdvTotal.textContent = formatMoney(subtotal);
    }

    if (selectors.pdvGrid) {
      filterProducts();
    }
  }

  function normalizeSelectedAdicionais(adicionais = []) {
    return adicionais
      .filter((adicional) => Number(adicional.id_adicional || 0) > 0)
      .map((adicional) => ({
        id_adicional: Number(adicional.id_adicional),
        nome_adicional: adicional.nome_adicional || "Adicional",
        valor_adicional: Number(adicional.valor_adicional || 0),
        quantidade: Number(adicional.quantidade || 1),
      }));
  }

  function addProductToSelection(product, adicionais = []) {
    const id = String(product.id_item);
    const extras = normalizeSelectedAdicionais(adicionais);

    if (!state.selectedItems[id]) {
      state.selectedItems[id] = {
        id,
        nome: product.nome,
        preco: Number(product.preco || 0),
        quantity: 1,
        adicionais: extras,
      };
    } else {
      state.selectedItems[id].quantity += 1;
      if (extras.length > 0) {
        state.selectedItems[id].adicionais = extras;
      }
    }

    updatePdvSummary();
  }

  function renderProductDetailsModal(product) {
    const adicionais = state.adicionais || [];

    if (!selectors.pdvDetalhesConteudo) {
      addProductToSelection(product);
      return;
    }

    selectors.pdvDetalhesConteudo.innerHTML = `
      <div class="mb-3">
        <div class="small text-muted mb-1">Produto</div>
        <h6 class="mb-1">${safeText(product.nome)}</h6>
        <p class="mb-0 text-muted">${safeText(product.descricao || "Selecione os adicionais desejados para este item.")}</p>
      </div>
      <div class="mb-2">
        <div class="small text-muted mb-2">Preço base</div>
        <strong class="text-primary">R$ ${formatMoney(product.preco || 0)}</strong>
      </div>
      ${
        adicionais.length > 0
          ? `
        <div class="pdv-details-adicionais">
          <div>
            <div class="small text-muted mb-1">Adicionais opcionais</div>
            <p class="mb-0 small text-muted">Marque os extras que deseja adicionar ao produto.</p>
          </div>
          ${adicionais
            .map(
              (adicional) => `
                <label class="pdv-addon-option">
                  <input
                    type="checkbox"
                    class="pdv-addon-checkbox"
                    data-id="${adicional.id_adicional}"
                    data-name="${safeText(adicional.nome_adicional || "Adicional")}" 
                    data-price="${Number(adicional.valor_adicional || 0)}"
                  >
                  <span class="pdv-addon-option__text">
                    <strong>${safeText(adicional.nome_adicional || "Adicional")}</strong>
                    <small class="text-muted">+ R$ ${formatMoney(adicional.valor_adicional || 0)}</small>
                  </span>
                </label>`,
            )
            .join("")}
        </div>`
          : `
        <div class="alert alert-light border mb-0">
          <i class="fa-solid fa-circle-info me-2"></i>
          Este produto não possui adicionais cadastrados.
        </div>`
      }
    `;

    if (state.modalDetalhesPdv) {
      state.modalDetalhesPdv.show();
    }
  }

  function getCheckedAdicionais() {
    if (!selectors.pdvDetalhesConteudo) {
      return [];
    }

    return Array.from(
      selectors.pdvDetalhesConteudo.querySelectorAll(
        ".pdv-addon-checkbox:checked",
      ),
    ).map((checkbox) => ({
      id_adicional: Number(checkbox.dataset.id || 0),
      nome_adicional: checkbox.dataset.name || "Adicional",
      valor_adicional: Number(checkbox.dataset.price || 0),
      quantidade: 1,
    }));
  }

  function filterProducts() {
    if (!selectors.pdvGrid) {
      return;
    }

    const query = (selectors.pdvBusca?.value || "").toLowerCase().trim();
    const activeCategory =
      selectors.pdvCategorias
        ?.querySelector(".active")
        ?.getAttribute("data-category") || "";
    const produtosFiltrados = state.produtos.filter((produto) => {
      const categoriaOk =
        !activeCategory ||
        String(produto.nome_categoria || "").toLowerCase() === activeCategory;
      const buscaOk =
        !query ||
        String(produto.nome || "")
          .toLowerCase()
          .includes(query);
      return categoriaOk && buscaOk;
    });

    selectors.pdvGrid.innerHTML = produtosFiltrados.length
      ? produtosFiltrados.map((produto) => formatProductCard(produto)).join("")
      : `
        <div class="pdv-empty-state pdv-empty-state--wide">
          <div class="pdv-empty-state__icon">
            <i class="fa-solid fa-magnifying-glass"></i>
          </div>
          <h3>Nenhum produto encontrado</h3>
          <p>Tente buscar por outro termo ou trocar a categoria selecionada.</p>
        </div>`;
  }

  function renderCategories() {
    if (!selectors.pdvCategorias) {
      return;
    }

    const categorias = [
      "",
      ...new Set(state.produtos.map((produto) => produto.nome_categoria || "")),
    ];

    selectors.pdvCategorias.innerHTML = categorias
      .map((categoria) => {
        const label = categoria || "Todos";
        const icon = categoria ? "fa-tag" : "fa-utensils";
        const active = !categoria ? "active" : "";
        return `<button type="button" class="pdv-category-btn ${active}" data-category="${String(categoria).toLowerCase()}">
          <i class="fa-solid ${icon}"></i>
          <span>${safeText(label)}</span>
        </button>`;
      })
      .join("");

    selectors.pdvCategorias
      .querySelectorAll(".pdv-category-btn")
      .forEach((button) => {
        button.addEventListener("click", () => {
          selectors.pdvCategorias
            .querySelectorAll(".pdv-category-btn")
            .forEach((item) => item.classList.remove("active"));
          button.classList.add("active");
          filterProducts();
        });
      });
  }

  async function loadCatalog() {
    if (!window.URL_API_ITENS) {
      return;
    }

    try {
      const response = await requestJson(
        `${window.URL_API_ITENS}?acao=listar_itens`,
        {
          method: "GET",
        },
      );

      if (!response.success) {
        showToast(
          response.message || "Não foi possível carregar o catálogo.",
          "erro",
        );
        return;
      }

      state.produtos = Array.isArray(response.dados?.itens)
        ? response.dados.itens
        : [];
      renderCategories();
      filterProducts();
    } catch (error) {
      console.error("Erro ao carregar catálogo:", error);
      showToast("Falha ao carregar o catálogo.", "erro");
    }
  }

  async function loadAdicionais() {
    if (!window.URL_API_ADICIONAIS) {
      state.adicionais = [];
      return;
    }

    try {
      const response = await requestJson(
        `${window.URL_API_ADICIONAIS}?acao=listar_adicionais`,
        {
          method: "GET",
        },
      );

      if (!response.success) {
        state.adicionais = [];
        return;
      }

      state.adicionais = Array.isArray(response.dados?.adicionais)
        ? response.dados.adicionais
        : [];
    } catch (error) {
      console.error("Erro ao carregar adicionais:", error);
      state.adicionais = [];
    }
  }

  async function addSelectedItems() {
    if (!state.currentOrderId) {
      showToast("Nenhum pedido selecionado para receber itens.", "erro");
      return;
    }

    const produtosSelecionados = Object.values(state.selectedItems);
    if (produtosSelecionados.length === 0) {
      showToast("Selecione ao menos um item para adicionar.", "erro");
      return;
    }

    if (selectors.btnConfirmarAdicaoItens) {
      selectors.btnConfirmarAdicaoItens.disabled = true;
      selectors.btnConfirmarAdicaoItens.innerHTML =
        '<span class="spinner-border spinner-border-sm me-2" role="status"></span> Adicionando...';
    }

    try {
      for (const item of produtosSelecionados) {
        const response = await requestJson(
          `${window.URL_API_PEDIDOS}?acao=adicionar_item`,
          {
            method: "POST",
            body: {
              id_pedido: state.currentOrderId,
              id_item: Number(item.id),
              quantidade: Number(item.quantity),
              adicionais: (item.adicionais || []).map((adicional) => ({
                id_adicional: Number(adicional.id_adicional),
                quantidade: Number(adicional.quantidade || 1),
              })),
            },
          },
        );

        if (!response.success) {
          showToast(
            response.message || `Não foi possível adicionar ${item.nome}.`,
            "erro",
          );
          return;
        }
      }

      showToast("Itens adicionados ao pedido.", "sucesso");
      state.selectedItems = {};
      updatePdvSummary();
      if (state.modalPdv) {
        state.modalPdv.hide();
      }
      await loadOrders();
    } catch (error) {
      console.error("Erro ao adicionar itens:", error);
      showToast("Falha ao adicionar itens ao pedido.", "erro");
    } finally {
      if (selectors.btnConfirmarAdicaoItens) {
        selectors.btnConfirmarAdicaoItens.disabled = false;
        selectors.btnConfirmarAdicaoItens.innerHTML =
          '<i class="fa-solid fa-check me-2"></i><span>Adicionar itens</span>';
      }
    }
  }

  function openPdvModal() {
    if (!state.modalPdv) {
      return;
    }

    state.selectedItems = {};
    updatePdvSummary();
    state.modalPdv.show();
  }

  function attachCardActions() {
    const container = selectors.containerCards;
    if (!container) {
      return;
    }

    container.onclick = async (event) => {
      const button = event.target.closest("button[data-id]");
      if (!button) {
        return;
      }

      const pedidoId = Number(button.dataset.id);

      if (button.classList.contains("btn-abrir-pdv")) {
        state.currentOrderId = pedidoId;
        openPdvModal();
        return;
      }

      if (button.dataset.action === "finalizar") {
        if (
          !confirm("Deseja finalizar este pedido e mover para o histórico?")
        ) {
          return;
        }

        const response = await requestJson(
          `${window.URL_API_PEDIDOS}?acao=concluir`,
          {
            method: "POST",
            body: { id_pedido: pedidoId },
          },
        );

        if (response.success) {
          showToast("Pedido concluído.", "sucesso");
          await loadOrders();
        } else {
          showToast(
            response.message || "Não foi possível concluir o pedido.",
            "erro",
          );
        }
        return;
      }

      if (button.dataset.action === "excluir") {
        if (
          !confirm(
            "Tem certeza que deseja excluir este pedido? Esta ação não pode ser desfeita.",
          )
        ) {
          return;
        }

        const response = await requestJson(
          `${window.URL_API_PEDIDOS}?acao=cancelar`,
          {
            method: "POST",
            body: { id_pedido: pedidoId },
          },
        );

        if (response.success) {
          showToast("Pedido cancelado.", "sucesso");
          await loadOrders();
        } else {
          showToast(
            response.message || "Não foi possível cancelar o pedido.",
            "erro",
          );
        }
        return;
      }

      if (button.dataset.action === "imprimir") {
        const pedido = state.pedidosAtivos.find(
          (item) => Number(item.id_pedido) === pedidoId,
        );
        if (!pedido) {
          showToast("Pedido não encontrado para impressão.", "erro");
          return;
        }

        const printWindow = window.open("", "_blank", "width=900,height=700");
        if (!printWindow) {
          showToast("Não foi possível abrir a janela de impressão.", "erro");
          return;
        }

        const itensHTML = pedido.itens.length
          ? pedido.itens
              .map(
                (item) =>
                  `<li>${item.quantidade}x ${safeText(item.nome)} — R$ ${formatMoney(item.subtotal)}</li>`,
              )
              .join("")
          : "<li>Nenhum item</li>";

        printWindow.document.write(`
          <html>
            <head>
              <meta charset="utf-8" />
              <title>Pedido #${pedido.id_pedido}</title>
              <style>
                body { font-family: Arial, sans-serif; padding: 24px; }
                h1 { margin-bottom: 8px; }
                .muted { color: #555; }
              </style>
            </head>
            <body>
              <h1>Pedido #${pedido.id_pedido}</h1>
              <p><strong>Origem:</strong> ${safeText(pedido.origem)}</p>
              <p><strong>Cliente:</strong> ${safeText(pedido.cliente_nome)}</p>
              <p><strong>Contato:</strong> ${safeText(pedido.telefone || "Não informado")}</p>
              <p><strong>Endereço:</strong> ${safeText(pedido.endereco || "Consumo no local")}</p>
              <ul>${itensHTML}</ul>
              <p><strong>Total:</strong> R$ ${formatMoney(pedido.total)}</p>
            </body>
          </html>
        `);
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
      }
    };
  }

  function bindPdvEvents() {
    if (!selectors.pdvGrid) {
      return;
    }

    selectors.pdvGrid.onclick = async (event) => {
      const btn = event.target.closest(".btn-add-produto");
      if (!btn) {
        return;
      }

      const produto = state.produtos.find(
        (item) => String(item.id_item) === String(btn.dataset.productId),
      );
      if (!produto) {
        return;
      }

      if (state.adicionais.length > 0) {
        renderProductDetailsModal(produto);
        return;
      }

      addProductToSelection(produto);
    };

    if (selectors.pdvSelecionados) {
      selectors.pdvSelecionados.onclick = (event) => {
        const removeBtn = event.target.closest(".btn-remove-item");
        if (removeBtn) {
          delete state.selectedItems[removeBtn.dataset.productId];
          updatePdvSummary();
          return;
        }

        const adjustBtn = event.target.closest(".btn-adjust-qty");
        if (!adjustBtn) {
          return;
        }

        const id = adjustBtn.dataset.productId;
        const step = Number(adjustBtn.dataset.step || 1);
        if (!state.selectedItems[id]) {
          return;
        }

        state.selectedItems[id].quantity = Math.max(
          1,
          state.selectedItems[id].quantity + step,
        );
        updatePdvSummary();
      };
    }

    if (selectors.pdvBusca) {
      selectors.pdvBusca.addEventListener("input", filterProducts);
    }
  }

  function bindModalEvents() {
    if (!selectors.modalNovoPedidoEl) {
      return;
    }

    selectors.origemSelect?.addEventListener("change", toggleOrigem);
    selectors.btnConfirmarNovoPedido?.addEventListener("click", createPedido);

    selectors.modalNovoPedidoEl.addEventListener(
      "hidden.bs.modal",
      clearNovoPedidoForm,
    );

    if (selectors.modalPdvEl) {
      state.modalPdv = new bootstrap.Modal(selectors.modalPdvEl);
      selectors.modalPdvEl.addEventListener("shown.bs.modal", loadCatalog);
      selectors.modalPdvEl.addEventListener("hidden.bs.modal", () => {
        state.selectedItems = {};
        updatePdvSummary();
      });
    }

    if (selectors.modalNovoPedidoEl) {
      state.modalNovoPedido = new bootstrap.Modal(selectors.modalNovoPedidoEl);
    }

    if (selectors.btnConfirmarAdicaoItens) {
      selectors.btnConfirmarAdicaoItens.addEventListener(
        "click",
        addSelectedItems,
      );
    }
  }

  function bindFilterEvents() {
    document.querySelectorAll(".filtro_header").forEach((filtro) => {
      filtro.addEventListener("click", () => {
        document
          .querySelectorAll(".filtro_header")
          .forEach((b) => b.classList.remove("active"));
        filtro.classList.add("active");
        window.currentFilter = filtro.getAttribute("data-filter") || "todos";
        renderOrders();
      });
    });
  }

  function updateTimers() {
    document.querySelectorAll(".timer-display").forEach((elemento) => {
      const diffInSeconds = Math.floor(
        (Date.now() - new Date(elemento.dataset.inicio).getTime()) / 1000,
      );
      elemento.textContent = formatTimer(diffInSeconds);

      if (diffInSeconds > 1800) {
        elemento.style.backgroundColor = "#fed7d7";
        elemento.style.color = "#c53030";
      }
    });
  }

  function init() {
    if (!selectors.containerCards) {
      return;
    }

    bindModalEvents();
    bindPdvEvents();
    bindFilterEvents();
    attachCardActions();
    toggleOrigem();
    loadLocations();
    loadOrders();

    setInterval(updateTimers, 1000);
    setInterval(loadOrders, 60000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
