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
  const group = document.createElement("div");
  group.className = "groupe-images";
  dialog.append(close, enlarged, group);
  document.body.append(dialog);
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog || event.target === enlarged || group.contains(event.target)) dialog.close();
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
      const table = imageOnlyTable(image);
      group.replaceChildren();
      enlarged.hidden = Boolean(table);
      group.hidden = !table;
      if (table) {
        group.append(cloneGroup(table));
      } else {
        enlarged.src = image.currentSrc || image.src;
        enlarged.alt = description;
      }
      dialog.showModal();
    }
  });

  // Un tableau qui ne contient que des images forme un seul schéma : on l'agrandit en entier.
  function imageOnlyTable(image) {
    const table = image.closest("table");
    if (!table || table.querySelectorAll("img").length < 2) return null;
    const clone = table.cloneNode(true);
    clone.querySelectorAll("img").forEach(item => item.remove());
    return clone.textContent.trim() ? null : table;
  }

  function cloneGroup(table) {
    const box = table.getBoundingClientRect();
    const clone = table.cloneNode(true);
    const originalImages = table.querySelectorAll("img");
    const originalCells = [...table.querySelectorAll("td, th")];
    clone.removeAttribute("id");
    clone.querySelectorAll("[id]").forEach(item => item.removeAttribute("id"));
    clone.style.width = `${Math.min(window.innerWidth * .92, window.innerHeight * .75 * box.width / box.height, 1300)}px`;
    clone.querySelectorAll("td, th").forEach((cell, index) => {
      cell.style.width = `${originalCells[index].getBoundingClientRect().width / box.width * 100}%`;
    });
    clone.querySelectorAll("img").forEach((item, index) => {
      const cell = originalImages[index].closest("td, th").getBoundingClientRect().width;
      item.removeAttribute("class");
      item.removeAttribute("role");
      item.removeAttribute("tabindex");
      item.removeAttribute("aria-label");
      item.removeAttribute("height");
      item.removeAttribute("width");
      item.style.width = `${Math.min(100, originalImages[index].getBoundingClientRect().width / cell * 100)}%`;
    });
    return clone;
  }
}());
