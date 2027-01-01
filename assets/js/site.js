(() => {
  const menu = document.querySelector(".browse-menu");
  document.addEventListener("click", event => {
    if (menu && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu?.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
  for (const link of document.querySelectorAll(".primary-nav a")) {
    if (new URL(link.href).pathname === location.pathname ||
        (location.pathname.endsWith("/") && link.getAttribute("href") === "index.html")) {
      link.setAttribute("aria-current","page");
    }
  }
})();
