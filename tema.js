/* Aplica o tema antes de carregar as folhas de estilo para evitar clarão. */
(() => {
  const html = document.documentElement;
  const temaSalvo = (() => {
    try {
      const tema = localStorage.getItem("theme");
      return tema === "light" || tema === "dark" ? tema : null;
    } catch {
      return null;
    }
  })();
  const prefereEscuro = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const tema = temaSalvo || (prefereEscuro ? "dark" : "light");

  html.setAttribute("data-theme", tema);
  html.style.colorScheme = tema;

  const corNavegador = document.querySelector('meta[name="theme-color"]');
  if (corNavegador) {
    corNavegador.setAttribute("content", tema === "dark" ? "#10251e" : "#faf8f2");
  }
})();
