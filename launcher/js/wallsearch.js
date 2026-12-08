/* Search Wallpapers: pictures from Wikimedia Commons (no key, no account). The server resizes them to
   1920 px, so a TV with little memory never decodes a huge original. */
(function (global) {
    "use strict";

    var APL = global.APL, sys = APL.sys;
    var API = "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search" +
              "&gsrnamespace=6&gsrlimit=24&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=1920&gsrsearch=";
    var root = null, field, note, list, nav, found = [], isOpen = false, asked = 0;

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text != null) e.textContent = text;
        return e;
    }

    /* Landscape photos, large enough, best match first */
    function pick(json) {
        var pages = (json && json.query && json.query.pages) || {};
        return Object.keys(pages).map(function (k) { return pages[k]; })
            .sort(function (a, b) { return a.index - b.index; })
            .map(function (p) {
                var i = p.imageinfo && p.imageinfo[0];
                if (!i || i.mime !== "image/jpeg" || i.width < 1600 || i.width < i.height * 1.3) return null;
                return { url: i.thumburl || i.url, name: String(p.title).replace(/^File:|\.jpe?g$/gi, "") };
            }).filter(Boolean).slice(0, 6);
    }

    function type() { nav.focus(0); field.focus(); }

    function search() {
        field.blur();
        var q = field.value.trim();
        if (q.length < 2) { nav.focus(0); return; }
        var ask = ++asked;
        note.textContent = APL.t("Searching…");
        global.fetch(API + encodeURIComponent(q + " filetype:bitmap filew:>1600"))
            .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
            .then(function (j) { if (ask === asked && isOpen) show(pick(j)); })
            .catch(function (e) {
                if (ask !== asked || !isOpen) return;
                show([]);
                note.textContent = APL.t("The search failed: {error}", { error: e.message });
            });
    }

    function show(results) {
        found = results;
        list.innerHTML = "";
        var tiles = [field];
        found.forEach(function (f) {
            var row = el("div", "wpick__row"), img = el("img");
            img.src = f.url.replace("/1920px-", "/250px-");
            img.alt = "";
            img.style.cssText = "width:128px;height:72px;object-fit:cover;border-radius:8px;margin-right:20px;flex:none";
            row.style.flexDirection = "row";
            row.style.alignItems = "center";
            row.style.justifyContent = "flex-start";
            row.appendChild(img);
            row.appendChild(el("span", "wpick__name", f.name.slice(0, 40)));
            list.appendChild(row);
            tiles.push(row);
        });
        note.textContent = found.length ? APL.t("Pick a picture:") : APL.t("No pictures found.");
        nav.setTiles(tiles);
        nav.focus(found.length ? 1 : 0);
    }

    function choose(f) {
        if (!f) return;
        sys.setPref("shelfWallWeb", { url: f.url });
        sys.setPref("shelfWall", "web");
        sys.setPref("shelfArt", "wall");
        close();
        if (APL.restyleArt) APL.restyleArt();
        if (APL.settings && APL.settings.refresh) APL.settings.refresh();
    }

    function build() {
        root = el("section", "wpick");
        var box = el("div", "wpick__box");
        box.appendChild(el("h2", "wpick__title", APL.t("Search Wallpapers")));
        field = el("input", "wpick__field");
        field.type = "text";
        field.maxLength = 60;
        field.placeholder = "koi, aurora, mountains…";
        note = el("p", "wpick__note");
        list = el("div", "wpick__list");
        box.appendChild(field);
        box.appendChild(note);
        box.appendChild(list);
        root.appendChild(box);
        document.body.appendChild(root);
        field.addEventListener("keydown", function (e) {
            var c = e.keyCode;
            if (c === 13 || c === 65376) { e.preventDefault(); e.stopPropagation(); search(); }
            else if (c === 65385 || c === 10009 || c === 27) { e.preventDefault(); e.stopPropagation(); field.blur(); nav.focus(0); }
        });
        nav = new APL.Nav({
            onSelect: function (i) { if (i === 0) type(); else choose(found[i - 1]); },
            onBack: close
        });
    }

    function open() {
        if (isOpen) return;
        if (!root) build();
        isOpen = true;
        show([]);
        note.textContent = APL.t("Type what you want to see, then press OK.");
        root.classList.add("is-open");
        APL.pushNav(nav);
        type();
    }

    function close() {
        if (!isOpen) return;
        isOpen = false;
        asked++;
        field.blur();
        root.classList.remove("is-open");
        APL.popNav(nav);
    }

    APL.wallSearch = { open: open, close: close };
})(window);
