(function () {
  const conseil = document.getElementById("conseil-plein-ecran");
  const pleinEcran = () => !!document.fullscreenElement ||
    (window.innerWidth >= window.screen.width && window.innerHeight >= window.screen.height);
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || pleinEcran()) return;

  conseil.hidden = false;
  const masquer = () => { conseil.hidden = true; };
  window.setTimeout(masquer, 8000);
  const verifier = () => { if (pleinEcran()) masquer(); };
  window.addEventListener("resize", verifier);
  document.addEventListener("fullscreenchange", verifier);
})();
