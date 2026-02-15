/** Hash-based routing and app init. */
(function () {
  const content = document.getElementById("app-content");
  if (!content) return;

  function showPage(pageId) {
    document.querySelectorAll(".page").forEach((p) => {
      p.classList.toggle("page-active", p.id === pageId);
    });
  }

  function parseRoute() {
    const hash = (window.location.hash || "#/").slice(1);
    const parts = hash.split("/").filter(Boolean);
    return { page: parts[0] || "dashboard", id: parts[1] ? parseInt(parts[1], 10) : null };
  }

  window.router = {
    go(path) {
      window.location.hash = path;
    },
    showPage,
    get route() {
      return parseRoute();
    },
  };

  function handleRoute() {
    const { page, id } = parseRoute();
    if (page === "dashboard") {
      showPage("page-dashboard");
      if (typeof window.renderDashboard === "function") window.renderDashboard();
    } else if (page === "folder" && id) {
      showPage("page-folder");
      if (typeof window.renderFolderView === "function") window.renderFolderView(id);
    } else if (page === "ai") {
      showPage("page-ai");
      if (typeof window.renderAiChat === "function") window.renderAiChat();
    } else {
      showPage("page-dashboard");
      if (typeof window.renderDashboard === "function") window.renderDashboard();
    }
  }

  window.addEventListener("hashchange", handleRoute);
  window.addEventListener("load", function () {
    const theme = localStorage.getItem("theme") || "light";
    document.documentElement.setAttribute("data-theme", theme);
    handleRoute();
  });
})();
