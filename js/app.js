(function () {
  "use strict";

  var SHOP = window.SHOP, PRODUCTS = window.PRODUCTS, KEY = "quoteList";
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; });
  };
  var byId = {};
  PRODUCTS.forEach(function (p) { byId[p.id] = p; });

  /* ---------- Shop details ---------- */
  var waNumber = String(SHOP.whatsapp || "").replace(/\D/g, "");
  // Without a number WhatsApp asks the visitor to pick a contact, so no stranger is messaged.
  function waLink(text) { return "https://wa.me/" + waNumber + "?text=" + encodeURIComponent(text); }

  function fillShop() {
    $$("[data-shop]").forEach(function (el) {
      var v = SHOP[el.dataset.shop] || "";
      if (el.dataset.shop === "deliveryArea" && v) v = v.replace(/\.?\s*$/, ".");
      el.textContent = v;
    });
    document.title = SHOP.name + " | " + document.title;
    $$("[data-wa]").forEach(function (a) {
      a.href = waLink("Hello " + SHOP.name + ", I would like to know more about bulk gifting.");
      a.target = "_blank";
      a.rel = "noopener";
    });
    $$("[data-dealer]").forEach(function (el) { el.hidden = !SHOP.authorisedDealer; });
    $("#year").textContent = new Date().getFullYear();

    var rows = [];
    if (waNumber) rows.push(["WhatsApp", '<a href="https://wa.me/' + waNumber + '" target="_blank" rel="noopener">+' + waNumber + "</a>"]);
    if (SHOP.phone) rows.push(["Call", '<a href="tel:' + esc(SHOP.phone.replace(/[^\d+]/g, "")) + '">' + esc(SHOP.phone) + "</a>"]);
    if (SHOP.email) rows.push(["Email", '<a href="mailto:' + esc(SHOP.email) + '">' + esc(SHOP.email) + "</a>"]);
    if (SHOP.address) rows.push(["Address", esc(SHOP.address) + (SHOP.mapLink ? '<br><a href="' + esc(SHOP.mapLink) + '" target="_blank" rel="noopener">Open in Google Maps</a>' : "")]);
    if (SHOP.hours) rows.push(["Open", esc(SHOP.hours)]);
    $("#details").innerHTML = rows.map(function (r) { return "<div><dt>" + r[0] + "</dt><dd>" + r[1] + "</dd></div>"; }).join("");

    var missing = [];
    if (!SHOP.name || SHOP.name === "Your Shop Name") missing.push("shop name");
    if (!waNumber || waNumber === "919876543210") missing.push("real WhatsApp number");
    if (!SHOP.address) missing.push("address");
    if (SHOP.sampleMinimums) missing.push("real minimum quantities");
    if (missing.length) {
      $("#setup").textContent = "Setup needed before going live: " + missing.join(", ") + ". Edit js/config.js and js/products.js.";
      $("#setup").hidden = false;
    }
  }

  /* ---------- Quote list ----------
     Stored as { key: quantity }. The key is the product id, plus the customer's
     choices when there are any: "inox-cooker|5 litre" or "rush-flask|Pink|750 ml". */
  function groups(p) { return Object.keys(p.choices || {}); }
  function product(key) { return byId[key.split("|")[0]]; }
  function picked(key) { return key.split("|").slice(1); }
  function validKey(key) {
    if (!byId.hasOwnProperty(key.split("|")[0])) return false;
    var p = product(key), c = picked(key), g = groups(p);
    return c.length === g.length && g.every(function (n, i) { return p.choices[n].indexOf(c[i]) >= 0; });
  }
  function lineName(key) { return product(key).name + (picked(key).length ? " (" + picked(key).join(", ") + ")" : ""); }
  function photo(p, choices) {
    var hit = choices.filter(function (c) { return p.photos && p.photos[c]; })[0];
    return hit ? p.photos[hit] : p.image;
  }
  function linesOf(id) { return Object.keys(list).filter(function (k) { return product(k).id === id; }); }
  var MAX = 99999, list = {};
  function cleanQty(v) {
    var n = Math.floor(Number(v));
    return n >= 1 ? Math.min(n, MAX) : 0;
  }
  function load() {
    list = {};
    try {
      var saved = JSON.parse(localStorage.getItem(KEY)) || {};
      Object.keys(saved).forEach(function (id) {
        if (validKey(id) && cleanQty(saved[id])) list[id] = cleanQty(saved[id]);
      });
    } catch (e) { /* private browsing or damaged data: start empty */ }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* list still works until refresh */ }
    syncButtons();
  }
  function add(id) { if (!list[id]) { list[id] = product(id).minQty || 1; save(); } }
  function remove(id) { delete list[id]; save(); }

  function syncButtons() {
    var n = Object.keys(list).length;
    $$("[data-count]").forEach(function (el) { el.textContent = n; });
    $$("[data-toggle]").forEach(function (b) {
      var on = !!list[b.dataset.toggle];
      b.setAttribute("aria-pressed", on);
      b.textContent = on ? "✓ In quote list" : "Add to quote list";
    });
    // Products with a size or colour: the card button opens the popup to choose one.
    $$("[data-choose]").forEach(function (b) {
      var on = linesOf(b.dataset.view).length > 0;
      b.classList.toggle("on", on);
      b.textContent = on ? "✓ In quote list" : b.dataset.choose;
    });
    if (view.open) syncProduct();
  }

  /* ---------- Catalogue ---------- */
  var filter = { cat: "", occ: "", q: "" };

  function renderGrid() {
    var words = filter.q.toLowerCase().split(/\s+/).filter(Boolean);
    var found = PRODUCTS.filter(function (p) {
      if (filter.cat && p.category !== filter.cat) return false;
      if (filter.occ && p.occasions.indexOf(filter.occ) < 0) return false;
      var cat = window.CATEGORIES.filter(function (c) { return c.id === p.category; })[0];
      var text = (p.name + " " + p.about + " " + (cat ? cat.name : "")).toLowerCase();
      return words.every(function (w) { return text.indexOf(w) >= 0; });
    });
    $("#grid").innerHTML = found.map(function (p) {
      return '<li class="card"><div class="pic"><img loading="lazy" src="' + esc(p.image) + '" alt="" width="240" height="200"></div>' +
        '<div class="body"><h3><button type="button" class="open" data-view="' + esc(p.id) + '" aria-haspopup="dialog">' + esc(p.name) + "</button></h3><p>" + esc(p.about) + '</p><span class="see" aria-hidden="true">See features</span><p class="min">Minimum ' + esc(p.minQty) + " pieces</p>" +
        (groups(p).length
          ? '<button class="btn btn-line" type="button" data-view="' + esc(p.id) + '" data-choose="Choose ' + esc(groups(p).join(" & ").toLowerCase()) + '" aria-haspopup="dialog"></button>' +
            '<button class="link" type="button" data-view="' + esc(p.id) + '" aria-haspopup="dialog" aria-label="Get quote for ' + esc(p.name) + '">Get quote</button>'
          : '<button class="btn btn-line" type="button" data-toggle="' + esc(p.id) + '" aria-label="' + esc(p.name) + ': quote list"></button>' +
            '<button class="link" type="button" data-quote="' + esc(p.id) + '" aria-label="Get quote for ' + esc(p.name) + '">Get quote</button>') + "</div></li>";
    }).join("");
    $("#result").textContent = found.length + (found.length === 1 ? " product" : " products");
    $("#none").hidden = found.length > 0;
    $$("[data-cat]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.cat === filter.cat); });
    $("#occ").value = filter.occ;
    syncButtons();
  }

  function renderFilters() {
    $("#cats").innerHTML = [{ id: "", name: "All products" }].concat(window.CATEGORIES).map(function (c) {
      return '<button class="chip" type="button" data-cat="' + esc(c.id) + '">' + esc(c.name) + "</button>";
    }).join("");
    window.CATEGORIES.forEach(function (c) { $("#fCat").add(new Option(c.name)); });
    $("#fCat").add(new Option("Not sure, please suggest"));
    window.OCCASIONS.forEach(function (o) { $("#occ").add(new Option(o.name, o.id)); });
    $("#occGrid").innerHTML = window.OCCASIONS.map(function (o) {
      return '<a class="occ-card" href="#products" data-occ="' + esc(o.id) + '"><img loading="lazy" src="' + esc(o.image) + '" alt="" width="240" height="200"><span><strong>' +
        esc(o.name) + "</strong>" + esc(o.about) + "</span></a>";
    }).join("");
  }

  function setFilter(f) { filter = f; $("#q").value = f.q; renderGrid(); }

  /* ---------- Product popup ---------- */
  var view = $("#product"), current = null;
  function choices() { return $$("#pChoices input:checked").map(function (r) { return r.value; }); }
  function currentKey() {
    var c = choices();
    return c.length === groups(current).length ? [current.id].concat(c).join("|") : "";
  }
  function syncProduct() {
    var key = currentKey(), on = !!(key && list[key]);
    $("#pToggle").setAttribute("aria-pressed", on);
    $("#pToggle").textContent = on ? "✓ In quote list" : "Add to quote list";
    $("#pImg").src = photo(current, choices());
    // The main picture shows the first colour; say so when the chosen one has no picture.
    var col = (current.choices || {}).Colour || [];
    $("#pOther").hidden = !choices().some(function (c) { return col.indexOf(c) > 0 && !(current.photos && current.photos[c]); });
  }
  // Returns the key to add, or shows which choice is missing.
  function needKey() {
    var key = currentKey();
    if (key) return key;
    var box = $$("#pChoices fieldset").filter(function (f) { return !f.querySelector(":checked"); })[0];
    $("#pErr").textContent = "Choose " + box.dataset.group.toLowerCase() + " first.";
    box.querySelector("input").focus();
    box.scrollIntoView({ block: "center" });
    return "";
  }
  $("#pChoices").addEventListener("change", function () { $("#pErr").textContent = ""; syncProduct(); });
  $("#pToggle").addEventListener("click", function () {
    var key = needKey();
    if (!key) return;
    if (list[key]) remove(key); else add(key);
  });
  $("#pQuote").addEventListener("click", function () {
    // Nothing chosen now, but this product is already on the list: just open the list.
    var key = !currentKey() && linesOf(current.id).length ? "" : needKey();
    if (!key && !linesOf(current.id).length) return;
    if (key) add(key);
    view.close();
    openQuote();
  });
  function openProduct(id) {
    var p = current = byId[id], had = linesOf(id)[0];
    $("#pChoices").innerHTML = groups(p).map(function (g, i) {
      return '<fieldset data-group="' + esc(g) + '"><legend>Choose ' + esc(g.toLowerCase()) + "</legend>" + p.choices[g].map(function (v) {
        var on = had && picked(had)[i] === v;
        return '<label class="opt"><input type="radio" name="opt' + i + '" value="' + esc(v) + '"' + (on ? " checked" : "") + "><span>" + esc(v) + "</span></label>";
      }).join("") + "</fieldset>";
    }).join("");
    $("#pErr").textContent = "";
    $("#pName").textContent = p.name;
    $("#pAbout").textContent = p.about;
    $("#pSpecs").innerHTML = Object.keys(p.specs || {}).map(function (k) { return [k, p.specs[k]]; }).concat([["Minimum order", p.minQty + " pieces"]]).map(function (s) {
      return "<div><dt>" + esc(s[0]) + "</dt><dd>" + esc(s[1]) + "</dd></div>";
    }).join("");
    $("#pFeatures").innerHTML = (p.features || []).map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("");
    $("#pFeatWrap").hidden = !(p.features || []).length;
    syncProduct();
    view.showModal();
    $("#pScroll").scrollTop = 0;
    $("#pName").focus();
    document.documentElement.classList.add("locked");
  }

  /* ---------- Quote panel ---------- */
  var dialog = $("#quote"), message = "";

  function minNote(id) {
    // Sizes and colours of one product count together towards its minimum.
    var p = product(id), total = linesOf(p.id).reduce(function (n, k) { return n + list[k]; }, 0);
    return total < p.minQty ? "Below the usual minimum of " + p.minQty + ". You can still ask." : "";
  }
  function syncNotes() {
    $$("#items [data-item]").forEach(function (li) {
      var n = li.querySelector(".note"), t = minNote(li.dataset.item);
      if (n.textContent !== t) n.textContent = t;
    });
  }
  function renderItems() {
    var ids = Object.keys(list);
    $("#empty").hidden = ids.length > 0;
    $("#more").hidden = ids.length === 0;
    // Category and quantity are asked only when no exact products are listed.
    $("#quick").hidden = ids.length > 0;
    syncTitle();
    $("#items").innerHTML = ids.map(function (id) {
      var p = product(id), n = esc(lineName(id)), i = esc(id);
      return '<li data-item="' + i + '"><img src="' + esc(photo(p, picked(id))) + '" alt="" width="72" height="60"><div class="it"><strong>' + n + "</strong>" +
        '<div class="qty"><button type="button" data-step="-1" aria-label="Fewer ' + n + '">−</button>' +
        '<input type="number" inputmode="numeric" min="1" max="' + MAX + '" value="' + list[id] + '" aria-label="Quantity of ' + n + '">' +
        '<button type="button" data-step="1" aria-label="More ' + n + '">+</button>' +
        '<button type="button" class="link" data-remove aria-label="Remove ' + n + '">Remove</button></div>' +
        '<p class="note" role="status">' + minNote(id) + "</p></div></li>";
    }).join("");
  }
  function syncTitle() {
    $("#quoteTitle").textContent = !$("#stepSent").hidden ? "One last step" : Object.keys(list).length ? "Your quote list" : "Request a quotation";
  }
  function showStep(sent) {
    $("#stepForm").hidden = sent;
    $("#stepSent").hidden = !sent;
    syncTitle();
    $(".panel").scrollTop = 0;
  }
  function openQuote() {
    var d = new Date();
    $("#fDate").min = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    setError("#fCat", "#eCat", "");
    setError("#fQty", "#eQty", "");
    setError("#fName", "#eName", "");
    setError("#fPhone", "#ePhone", "");
    setError("#fDate", "#eDate", "");
    renderItems();
    showStep(false);
    if (!dialog.open) dialog.showModal();
    $("#quoteTitle").focus();
    document.documentElement.classList.add("locked");
  }
  [dialog, view].forEach(function (d) {
    d.addEventListener("close", function () {
      document.documentElement.classList.toggle("locked", dialog.open || view.open);
    });
  });

  $("#items").addEventListener("click", function (e) {
    var li = e.target.closest("[data-item]"), b = e.target.closest("button");
    if (!li || !b) return;
    var id = li.dataset.item;
    if (b.hasAttribute("data-remove")) {
      remove(id);
      renderItems();
      $("#quoteTitle").focus();
      return;
    }
    list[id] = cleanQty(list[id] + Number(b.dataset.step)) || 1;
    li.querySelector("input").value = list[id];
    syncNotes();
    save();
  });
  $("#items").addEventListener("input", function (e) {
    var li = e.target.closest("[data-item]"), n = cleanQty(e.target.value);
    if (!li || !n) return;
    list[li.dataset.item] = n;
    syncNotes();
    save();
  });
  // When leaving the box, show the quantity that will really be sent.
  $("#items").addEventListener("change", function (e) {
    var li = e.target.closest("[data-item]");
    if (li) e.target.value = list[li.dataset.item];
  });

  /* ---------- Form and WhatsApp message ---------- */
  var val = function (id) { return $(id).value.trim(); };

  function indianMobile(v) {
    var d = v.replace(/\D/g, "").replace(/^(?:0091|91|0)(?=\d{10}$)/, "");
    return /^[6-9]\d{9}$/.test(d) ? d : "";
  }
  function setError(input, box, text) {
    $(box).textContent = text;
    $(input).setAttribute("aria-invalid", !!text);
    return text ? input : null;
  }
  function buildMessage() {
    var ids = Object.keys(list), out = ["*Quotation request*", "Hello " + SHOP.name + ", please send me a quotation."];
    if (ids.length) {
      out.push("", "*Products*");
      ids.forEach(function (id, i) { out.push((i + 1) + ". " + lineName(id) + " - " + list[id] + (list[id] === 1 ? " piece" : " pieces")); });
    } else {
      out.push("", "*Looking for*", "Category: " + val("#fCat"), "Quantity: " + val("#fQty"));
    }
    out.push("", "*My details*", "Name: " + val("#fName"), "Mobile: " + indianMobile(val("#fPhone")));
    if (val("#fCompany")) out.push("Company: " + val("#fCompany"));
    if (val("#fCity")) out.push("Delivery city: " + val("#fCity"));
    if (val("#fDate")) out.push("Needed by: " + val("#fDate").split("-").reverse().join("-"));
    if ($("#fLogo").checked) out.push("Logo on products: Yes, please advise");
    if (val("#fNote")) out.push("Note: " + val("#fNote"));
    return out.join("\n");
  }

  $("#form").addEventListener("submit", function (e) {
    e.preventDefault();
    var date = $("#fDate"), quick = !Object.keys(list).length;
    var bad = [
      setError("#fCat", "#eCat", quick && !val("#fCat") ? "Choose a category." : ""),
      setError("#fQty", "#eQty", quick && !val("#fQty") ? "Choose a quantity." : ""),
      setError("#fName", "#eName", val("#fName") ? "" : "Enter your name."),
      setError("#fPhone", "#ePhone", indianMobile(val("#fPhone")) ? "" : "Enter a 10-digit Indian mobile number."),
      setError("#fDate", "#eDate", date.validity.badInput ? "Enter a complete date." : date.value && date.value < date.min ? "Choose today or a later date." : "")
    ].filter(Boolean);
    if (bad.length) { $(bad[0]).focus(); return; }

    message = buildMessage();
    $("#preview").textContent = message;
    $("#again").href = waLink(message);
    $("#copy").textContent = "Copy message";
    window.open(waLink(message), "_blank", "noopener");
    showStep(true);
    $("#quoteTitle").focus();
  });

  $("#copy").addEventListener("click", function () {
    var done = function (ok) { $("#copy").textContent = ok ? "Message copied" : "Could not copy. Select the text above."; };
    var old = function () {
      var r = document.createRange();
      r.selectNodeContents($("#preview"));
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { /* reported below */ }
      done(ok);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(message).then(function () { done(true); }, old);
    else old();
  });
  $("#edit").addEventListener("click", function () { showStep(false); $("#quoteTitle").focus(); });
  $("#done").addEventListener("click", function () {
    list = {};
    save();
    $("#form").reset();
    dialog.close();
  });

  /* ---------- Page events ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-view],[data-toggle],[data-quote],[data-open-quote],[data-close],[data-cat],[data-occ]");
    if (e.target === dialog || e.target === view) { e.target.close(); return; }
    if (!t) return;
    var d = t.dataset;
    if (d.view) openProduct(d.view);
    else if (d.toggle) { if (list[d.toggle]) remove(d.toggle); else add(d.toggle); }
    else if (d.quote) { add(d.quote); openQuote(); }
    else if ("openQuote" in d) openQuote();
    else if ("close" in d) { t.closest("dialog").close(); if ("browse" in d) $("#products").scrollIntoView(); }
    else if ("cat" in d) { filter.cat = d.cat; renderGrid(); }
    else if (d.occ) setFilter({ cat: "", occ: d.occ, q: "" });
  });
  $("#q").addEventListener("input", function () { filter.q = this.value; renderGrid(); });
  $("#occ").addEventListener("change", function () { filter.occ = this.value; renderGrid(); });
  $("#clear").addEventListener("click", function () { setFilter({ cat: "", occ: "", q: "" }); $("#q").focus(); });
  // Keep two open tabs in step with each other.
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY) return;
    load();
    syncButtons();
    if (dialog.open) renderItems();
  });

  fillShop();
  load();
  renderFilters();
  renderGrid();
})();
