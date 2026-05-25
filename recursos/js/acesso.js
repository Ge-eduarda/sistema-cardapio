/**
 * Controle de acesso por nível (admin vs demais).
 */
(function () {
  "use strict";

  function nivelUsuario() {
    return (window.__APP && window.__APP.nivel) || "comum";
  }

  function isAdmin() {
    if (window.__APP && typeof window.__APP.isAdmin === "boolean") {
      return window.__APP.isAdmin;
    }
    return nivelUsuario() === "admin";
  }

  function paginaAtual() {
    return window.location.pathname.split("/").pop() || "";
  }

  function bloquearFuncionarios() {
    if (paginaAtual() === "funcionarios.php" && !isAdmin()) {
      const destino =
        (window.__APP && window.__APP.urlPedidos) ||
        "pedidos.php";
      window.location.replace(destino);
    }
  }

  function ocultarNavAdmin() {
    if (isAdmin()) return;

    document
      .querySelectorAll("[data-nav-admin-only]")
      .forEach((el) => {
        el.style.display = "none";
      });
  }

  function ocultarConteudoFinanceiroAdmin() {
    if (isAdmin()) return;

    document
      .querySelectorAll("[data-admin-only]")
      .forEach((el) => {
        el.style.display = "none";
      });
  }

  function initControleAcesso() {
    bloquearFuncionarios();
    ocultarNavAdmin();
    ocultarConteudoFinanceiroAdmin();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initControleAcesso);
  } else {
    initControleAcesso();
  }

  window.controleAcesso = { isAdmin, nivelUsuario };
})();
