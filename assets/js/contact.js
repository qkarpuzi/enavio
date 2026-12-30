/* ==========================================================
   Contact form. Two ways of working, set in _src/site.json:

   Without an access key   the message is checked, then opened in
                           the visitor's own email app, filled in.
   With an access key      it is sent in the background. "Sent" only
                           appears when the service confirms it. If it
                           doesn't, the text stays and can go by email.
   ========================================================== */

const WAIT = 20000;
const LINK_LIMIT = 1900; /* longer email links are cut off by some mail apps */
const ASK = {
  inquiry: { empty: "Choose the closest one. “Something else” is fine too." },
  message: { empty: "Describe the problem in a sentence or two." },
  name: { empty: "Add your name, so we know who we’re writing to." },
  email: { empty: "Add the email address we should reply to.", wrong: "This address looks incomplete. It should look like name@company.com." }
};
const ORDER = ["inquiry", "message", "name", "email"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/;

const today = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const copy = (text) => (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(() => true, () => false);
const make = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };

export function start(sheet) {
  const form = sheet.querySelector("form"), el = form.elements;
  const { endpoint, key, email: ours } = form.dataset;
  const fail = form.querySelector("[data-fail]"), button = form.querySelector('[type="submit"]');
  const label = button.querySelector("[data-label]"), idle = label.textContent;
  let tried = false, busy = false;

  form.noValidate = true; /* our own messages replace the browser's */
  form.querySelector("[data-today]").textContent = today();

  /* ---------- A link such as contact.html?topic=pilot arrives with the choice made ---------- */

  const pick = (topic) => {
    const radio = topic && form.querySelector(`[data-topic="${CSS.escape(topic)}"]`);
    if (radio) { radio.checked = true; if (tried) check("inquiry"); }
    return !!radio;
  };
  pick(new URLSearchParams(location.search).get("topic"));
  document.addEventListener("click", (e) => {
    const link = e.target.closest?.("[data-pick]");
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey || !form.isConnected || !pick(link.dataset.pick)) return;
    e.preventDefault();
    sheet.scrollIntoView({ block: "start" });
    el.message.focus({ preventScroll: true });
  });

  /* ---------- Checking ---------- */

  const value = (name) => (el[name].value ?? "").trim();
  function check(name) {
    const v = value(name), say = !v ? ASK[name].empty : name === "email" && !EMAIL.test(v) ? ASK[name].wrong : "";
    const p = form.querySelector(`#${name}-error`);
    p.textContent = say;
    p.hidden = !say;
    const target = name === "inquiry" ? p.closest("fieldset") : el[name];
    const described = [say && p.id, name === "message" && "message-hint"].filter(Boolean).join(" ");
    if (described) target.setAttribute("aria-describedby", described); else target.removeAttribute("aria-describedby");
    if (name === "inquiry") target.classList.toggle("is-bad", !!say);
    else if (say) target.setAttribute("aria-invalid", "true"); else target.removeAttribute("aria-invalid");
    return !say;
  }
  form.addEventListener("input", (e) => { if (tried && ASK[e.target.name]) check(e.target.name); });

  /* ---------- The message as an email ---------- */

  function letter() {
    const from = [value("name"), value("company")].filter(Boolean).join(", ");
    const text = `${value("message")}\n\n${from}\n${value("email")}`;
    const link = (body) => `mailto:${ours}?subject=${encodeURIComponent(`Enavio AI inquiry: ${value("inquiry")}`)}&body=${encodeURIComponent(body)}`;
    const full = link(text), long = full.length > LINK_LIMIT;
    return { text, long, href: long ? link("(Paste your message here. It is on your clipboard.)") : full };
  }

  /* ---------- What the sheet shows afterwards ---------- */

  function show(done) {
    done.className = "sent";
    done.style.minHeight = `${Math.min(form.offsetHeight, innerHeight * 0.8)}px`;
    form.replaceWith(done);
    const h = done.querySelector("h2");
    h.tabIndex = -1;
    sheet.scrollIntoView({ block: "nearest" });
    h.focus({ preventScroll: true });
  }
  const summary = () => make("dl", {}, ...[["About", value("inquiry")], ["Message", value("message")]].map(([k, v]) => make("div", {}, make("dt", { textContent: k }), make("dd", { textContent: v }))));
  const back = (done, clear) => { if (clear) el.message.value = ""; tried = false; done.replaceWith(form); el.message.focus(); };

  function delivered() {
    const again = make("button", { type: "button", textContent: "Write another message" });
    const done = make("div", {},
      make("p", { className: "sent-stamp" }, "Sent", make("small", { textContent: today() })),
      make("h2", { textContent: "Your message has been sent." }),
      make("p", { textContent: `Thank you, ${value("name")}. We’ll reply to ${value("email")}.` }),
      summary(), make("p", { className: "sent-more" }, again));
    again.addEventListener("click", () => back(done, true));
    show(done);
  }

  async function handOver() {
    const mail = letter(), copied = mail.long && await copy(mail.text);
    const open = make("a", { href: mail.href, textContent: "Open it again" });
    const take = make("button", { type: "button", textContent: "Copy the message" });
    const edit = make("button", { type: "button", textContent: "Change something" });
    const done = make("div", {},
      make("h2", { textContent: "One step left: press Send in your email app." }),
      make("p", { textContent: copied
        ? `Your text is longer than an email link can carry, so it is on your clipboard. Paste it into the email that just opened. It is addressed to ${ours}.`
        : `Your message is filled in there, addressed to ${ours}. If no email app opened, copy the message and send it from wherever you write email.` }),
      summary(), make("p", { className: "sent-more" }, open, take, edit));
    take.addEventListener("click", async () => {
      take.textContent = await copy(mail.text) ? "Copied" : "Copying is blocked here. Select the text above.";
      setTimeout(() => { take.textContent = "Copy the message"; }, 3500);
    });
    edit.addEventListener("click", () => back(done, false));
    show(done);
    location.href = mail.href;
  }

  function failed(why) {
    const mail = letter(), reason = {
      offline: "You seem to be offline. Send it again when you’re connected.",
      slow: "The form service is taking too long. Try again in a moment, or",
      refused: "The form service didn’t accept it. Try again in a moment, or"
    }[why];
    fail.replaceChildren(make("b", { textContent: "Your message wasn’t sent. The text is still here." }), reason);
    if (why !== "offline") {
      const a = make("a", { href: mail.href, textContent: "send it from your email app" });
      if (mail.long) a.addEventListener("click", () => copy(mail.text));
      fail.append(" ", a, ".");
    }
    fail.hidden = false;
    fail.scrollIntoView({ block: "nearest" });
  }

  /* ---------- Sending in the background ---------- */

  const working = (on) => {
    busy = on;
    button.style.minWidth = on ? `${button.offsetWidth}px` : ""; /* the shorter word must not move anything */
    form.setAttribute("aria-busy", String(on));
    button.setAttribute("aria-disabled", String(on));
    label.textContent = on ? "Sending" : idle;
  };

  async function send() {
    if (navigator.onLine === false) return "offline";
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), WAIT);
    try {
      const r = await fetch(endpoint, {
        method: "POST", signal: stop.signal,
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: key, subject: `Enavio AI inquiry: ${value("inquiry")}`, from_name: "Enavio AI website",
          inquiry: value("inquiry"), message: value("message"), name: value("name"), company: value("company") || "Not given", email: value("email"),
          ...(el.botcheck?.checked && { botcheck: true })
        })
      });
      const answer = await r.json().catch(() => ({}));
      return r.ok && answer.success === true ? "sent" : "refused";
    } catch (e) {
      return navigator.onLine === false ? "offline" : e.name === "AbortError" ? "slow" : "refused";
    } finally { clearTimeout(timer); }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    tried = true;
    fail.hidden = true;
    const bad = ORDER.filter((n) => !check(n))[0];
    if (bad) { (bad === "inquiry" ? form.querySelector('[name="inquiry"]') : el[bad]).focus(); return; }
    if (!key) { handOver(); return; }
    working(true);
    const result = await send();
    working(false);
    if (result === "sent") delivered(); else failed(result);
  });
}
