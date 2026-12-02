/* Enavio Assistant page: screenshot lightbox (keyboard + Escape via <dialog>) */
(function () {
  "use strict";
  var box = document.getElementById("as-lightbox");
  if (!box || typeof box.showModal !== "function") return;
  var boxImg = box.querySelector("img");
  var boxCap = box.querySelector(".as-lightbox-caption");
  var closeBtn = box.querySelector(".as-lightbox-close");
  var scroller = box.querySelector(".as-lightbox-scroll");
  var opener = null;

  document.querySelectorAll(".as-shot").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var img = btn.querySelector("img");
      opener = btn;
      boxImg.src = btn.getAttribute("data-full");
      boxImg.alt = img.alt;
      var fig = btn.closest("figure");
      var cap = fig ? fig.querySelector("figcaption") : null;
      boxCap.textContent = cap ? cap.textContent : "";
      box.showModal();
      scroller.scrollTo(0, 0);
      closeBtn.focus();
    });
  });

  function close() { if (box.open) box.close(); }
  closeBtn.addEventListener("click", close);
  box.addEventListener("click", function (e) {
    if (e.target === box || e.target === scroller || e.target.classList.contains("as-lightbox-inner")) close();
  });
  box.addEventListener("close", function () {
    boxImg.removeAttribute("src");
    if (opener) opener.focus();
  });
})();
