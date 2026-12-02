/* Enavio Assistant page: screenshot lightbox
   - <dialog> gives focus trapping and Escape to close
   - Left / Right arrow keys and buttons step through all screenshots */
(function () {
  "use strict";
  var box = document.getElementById("as-lightbox");
  if (!box || typeof box.showModal !== "function") return;
  var boxImg = box.querySelector(".as-lightbox-scroll img");
  var boxCap = box.querySelector(".as-lightbox-caption");
  var count = box.querySelector(".as-lightbox-count");
  var closeBtn = box.querySelector(".as-lightbox-close");
  var prevBtn = box.querySelector(".as-lightbox-prev");
  var nextBtn = box.querySelector(".as-lightbox-next");
  var scroller = box.querySelector(".as-lightbox-scroll");
  var shots = Array.prototype.slice.call(document.querySelectorAll(".as-shot"));
  var index = 0;
  var opener = null;

  function show(i) {
    index = (i + shots.length) % shots.length;
    var btn = shots[index];
    var img = btn.querySelector("img");
    boxImg.src = btn.getAttribute("data-full");
    boxImg.alt = img.alt;
    var fig = btn.closest("figure");
    var cap = fig ? fig.querySelector("figcaption") : null;
    boxCap.textContent = cap ? cap.textContent : "";
    count.textContent = "Screenshot " + (index + 1) + " of " + shots.length;
    scroller.scrollTo(0, 0);
  }

  shots.forEach(function (btn, i) {
    btn.addEventListener("click", function () {
      opener = btn;
      show(i);
      box.showModal();
      closeBtn.focus();
    });
  });

  function close() { if (box.open) box.close(); }
  closeBtn.addEventListener("click", close);
  prevBtn.addEventListener("click", function () { show(index - 1); });
  nextBtn.addEventListener("click", function () { show(index + 1); });
  box.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); show(index + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); show(index - 1); }
  });
  box.addEventListener("click", function (e) {
    if (e.target === box || e.target === scroller || e.target.classList.contains("as-lightbox-inner")) close();
  });
  box.addEventListener("close", function () {
    boxImg.removeAttribute("src");
    if (opener) opener.focus();
  });
})();
