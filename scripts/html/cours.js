(function () {
  const root = document.documentElement;
  const button = document.getElementById("choix-police");
  const key = "cours-bia-police";

  const navigation = document.querySelector(".navigation-cours");
  function updateNavigationHeight() {
    const height = getComputedStyle(navigation).position === "sticky"
      ? navigation.getBoundingClientRect().height : 0;
    root.style.setProperty("--hauteur-navigation", `${height}px`);
  }
  updateNavigationHeight();
  new ResizeObserver(updateNavigationHeight).observe(navigation);
  window.addEventListener("resize", updateNavigationHeight);

  if (location.hash) {
    let fragment = location.hash.slice(1);
    try {
      fragment = decodeURIComponent(fragment);
    } catch (error) {
      if (!(error instanceof URIError)) throw error;
    }
    const target = document.getElementById(fragment);
    if (target) {
      requestAnimationFrame(() => {
        const heading = target.closest("h1, h2, h3, h4, h5, h6, .paragraphHead, .subparagraphHead");
        const top = (heading || target).getBoundingClientRect().top;
        if (top < navigation.getBoundingClientRect().bottom &&
            getComputedStyle(navigation).position === "sticky") {
          target.scrollIntoView();
        }
      });
    }
  }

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

  document.querySelectorAll(".navigation-cours .deplier").forEach(toggle => {
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? "−" : "+";
      toggle.parentElement.querySelector(":scope > ul").hidden = !open;
    });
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
    if (image.closest("a, .animation-differee")) return;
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

  // Les grosses animations ne sont téléchargées qu'à la demande, avec une indication de progression.
  const megabytes = size => (size / 1048576).toFixed(1).replace(".", ",") + " Mo";

  document.querySelectorAll(".animation-differee").forEach(box => {
    const url = new URL(box.dataset.animation, document.baseURI);
    const total = Number(box.dataset.taille);
    const label = box.querySelector(".animation-differee-texte");
    const preview = box.querySelector(".animation-differee-apercu");
    const initial = label.innerHTML;
    const bar = document.createElement("span");
    bar.className = "animation-differee-barre";
    let loading = false;

    // L'objet reste dans le conteneur : le déplacer rechargerait l'animation.
    function show(source) {
      const animation = document.createElement("object");
      animation.type = "image/svg+xml";
      animation.className = "animation-preparation";
      animation.addEventListener("load", () => {
        animation.className = "";
        box.classList.add("chargee");
        preview.remove();
        label.remove();
        bar.remove();
      });
      animation.data = source;
      box.append(animation);
      label.textContent = "Préparation de l'animation…";
      bar.style.setProperty("--avancement", "100%");
    }

    async function load() {
      if (loading) return;
      loading = true;
      box.classList.add("en-cours");
      box.removeAttribute("role");
      box.removeAttribute("tabindex");
      label.textContent = "Chargement… 0 %";
      box.append(bar);
      try {
        const response = await fetch(url);
        if (!response.ok || !response.body) throw new Error(response.statusText);
        const reader = response.body.getReader();
        const chunks = [];
        let received = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.length;
          const ratio = Math.min(received / total, 1);
          label.textContent = `Chargement… ${Math.floor(ratio * 100)} % (${megabytes(received)} / ${megabytes(total)})`;
          bar.style.setProperty("--avancement", `${ratio * 100}%`);
        }
        // Les images référencées par l'animation sont relatives à son URL d'origine, pas à celle du blob.
        const text = new TextDecoder().decode(await new Blob(chunks).arrayBuffer()).replace(
          /(href=)(['"])(?!#|data:|blob:|https?:|\/)([^'"]+)\2/g,
          (all, name, quote, target) => `${name}${quote}${new URL(target, url)}${quote}`);
        show(URL.createObjectURL(new Blob([text], { type: "image/svg+xml" })));
      } catch (error) {
        // Sans fetch (ouverture directe des fichiers) : chargement classique, sans progression.
        if (error instanceof TypeError) {
          label.textContent = "Chargement…";
          show(url.href);
          return;
        }
        loading = false;
        bar.remove();
        box.classList.remove("en-cours");
        box.setAttribute("role", "button");
        box.tabIndex = 0;
        label.innerHTML = initial;
        box.dataset.erreur = "Échec du chargement, cliquer pour réessayer";
      }
    }

    box.addEventListener("click", load);
    box.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        load();
      }
    });
  });
}());
