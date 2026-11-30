(function () {
  const root = document.documentElement;
  const button = document.getElementById("choix-police");
  const key = "cours-bia-police";

  function apply(enabled) {
    root.classList.toggle("opendys", enabled);
    button.setAttribute("aria-pressed", String(enabled));
    button.textContent = enabled ? "Police classique" : "Police OpenDyslexic";
  }

  try {
    apply(localStorage.getItem(key) === "opendys");
  } catch (error) {
    if (!(error instanceof DOMException) || error.name !== "SecurityError") throw error;
    apply(false);
  }

  button.addEventListener("click", function () {
    const enabled = !root.classList.contains("opendys");
    apply(enabled);
    try {
      localStorage.setItem(key, enabled ? "opendys" : "classique");
    } catch (error) {
      if (!(error instanceof DOMException) || error.name !== "SecurityError") throw error;
    }
  });

  const dialog = document.createElement("dialog");
  dialog.className = "visionneuse";
  dialog.setAttribute("aria-label", "Image agrandie");
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Fermer";
  const enlarged = document.createElement("img");
  dialog.append(close, enlarged);
  document.body.append(dialog);
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog || event.target === enlarged) dialog.close();
  });

  document.querySelectorAll("main img").forEach(image => {
    if (image.closest("a")) return;
    const caption = image.closest("figure")?.querySelector("figcaption")?.textContent.trim();
    const description = caption || (image.alt !== "PIC" && image.alt !== "[Picture]" && image.alt) || "image";
    image.tabIndex = 0;
    image.setAttribute("role", "button");
    image.setAttribute("aria-label", `Agrandir : ${description}`);
    image.addEventListener("click", open);
    image.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open();
      }
    });
    function open() {
      enlarged.src = image.currentSrc || image.src;
      enlarged.alt = description;
      dialog.showModal();
    }
  });
}());
