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
}());
