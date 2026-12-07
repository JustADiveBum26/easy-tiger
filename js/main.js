// Spirits menu. The drinks live in js/menu-data.js, made from the menu Word file.
// Start view lists the types. Clicking one (or searching) opens the drinks in a fresh view, with a way back.
(function () {
  if (typeof MENU === 'undefined') {
    document.getElementById('menu-fallback').hidden = false;
    return;
  }

  var homeEl = document.getElementById('menu-home');
  var detailEl = document.getElementById('menu-detail');
  var typesEl = document.getElementById('menu-types');
  var titleEl = document.getElementById('menu-detail-title');
  var countEl = document.getElementById('menu-count');
  var listEl = document.getElementById('menu-list');
  var backEl = document.getElementById('menu-back');
  var searchEl = document.getElementById('menu-search');
  var cats = MENU.categories;

  // Whiskey has a mash bill. The rest list what they're made with.
  var MASH_BILL = { 'bourbon': 1, 'rye': 1, 'other-american-whiskey': 1 };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  // "Confirm on bottle" is a note to self in the menu file, so don't show it as a fact.
  function clean(v) {
    return !v || /^confirm on bottle$/i.test(v) ? '' : v;
  }

  function drinkRow(d, cat, showType) {
    var row = el('details', 'drink');
    var sum = el('summary');
    var main = el('span', 'drink-main');
    main.appendChild(el('span', 'drink-name', d.name));
    var maker = el('span', 'drink-maker', d.maker);
    if (showType) maker.appendChild(el('span', 'drink-cat', cat.name));
    main.appendChild(maker);
    sum.appendChild(main);
    if (d.glassImg) {                       // house drinks: a small picture of the glass it is served in
      var pic = document.createElement('img');
      pic.className = 'drink-glass';
      pic.src = 'assets/menu/glass/' + d.glassImg + '.png';
      pic.alt = d.glass || '';
      pic.width = 37; pic.height = 46;
      pic.loading = 'lazy'; pic.decoding = 'async';
      sum.appendChild(pic);
    }
    var proof = clean(d.proof);
    if (proof) sum.appendChild(el('span', 'drink-proof', proof));
    row.appendChild(sum);

    var body = el('div', 'drink-body');
    if (d.notes) body.appendChild(el('p', '', d.notes));
    var facts = el('p', 'drink-facts');
    function addFact(label, text) {
      if (!text) return;
      if (facts.firstChild) facts.appendChild(document.createTextNode('  \u00b7  '));
      if (label) facts.appendChild(el('b', '', label));
      facts.appendChild(document.createTextNode(text));
    }
    addFact('Age ', clean(d.age));
    addFact(MASH_BILL[cat.id] ? 'Mash bill ' : 'Made with ', clean(d.details));
    addFact('', clean(d.provenance));
    addFact('Glass ', clean(d.glass));
    if (facts.firstChild) body.appendChild(facts);
    row.appendChild(body);
    return row;
  }

  function scrollToDrinks() {
    document.getElementById('drinks').scrollIntoView();
  }

  function showDetail() {
    homeEl.hidden = true;
    detailEl.hidden = false;
  }

  function openType(cat) {
    searchEl.value = '';
    titleEl.textContent = cat.name;
    countEl.textContent = cat.drinks.length + (cat.drinks.length === 1 ? ' pour' : ' pours') + ' \u00b7 tap one for the details';
    listEl.textContent = '';
    // House Drinks carry a base spirit, so show a small heading each time it changes.
    var lastBase = '';
    cat.drinks.forEach(function (d) {
      if (d.base && d.base !== lastBase) {
        listEl.appendChild(el('h4', 'drink-group', d.base));
        lastBase = d.base;
      }
      listEl.appendChild(drinkRow(d, cat, false));
    });
    showDetail();
    scrollToDrinks();
  }

  function closeType() {
    searchEl.value = '';
    detailEl.hidden = true;
    homeEl.hidden = false;
    scrollToDrinks();
  }

  // ----- search -----
  // Lowercase, no accents, no apostrophes, so "makers mark" finds Maker's Mark and "jalapeno" finds jalape\u00f1o.
  function plain(t) {
    return (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/['\u2019`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }

  // Each drink gets two searchable strings: the name side, and the tasting-notes side.
  var index = [];
  cats.forEach(function (cat) {
    cat.drinks.forEach(function (d) {
      index.push({
        d: d, cat: cat,
        front: plain([d.name, d.maker, d.base, cat.name].join(' ')),
        back: plain([d.notes, d.details, d.age].join(' '))
      });
    });
  });

  function search(q) {
    var terms = plain(q).split(' ').filter(Boolean);
    var first = [], second = [];
    index.forEach(function (it) {
      var inFront = terms.every(function (t) { return it.front.indexOf(t) !== -1; });
      if (inFront) { first.push(it); return; }
      var all = it.front + ' ' + it.back;
      if (terms.every(function (t) { return all.indexOf(t) !== -1; })) second.push(it);
    });
    return first.concat(second);   // name and maker matches first, then tasting-note matches
  }

  function showResults(q) {
    var found = search(q);
    titleEl.textContent = 'Search';
    countEl.textContent = found.length
      ? found.length + (found.length === 1 ? ' match' : ' matches') + ' \u00b7 tap one for the details'
      : '';
    listEl.textContent = '';
    if (!found.length) listEl.appendChild(el('p', 'menu-empty', 'Nothing matches that. Try a shorter word, or open the PDF.'));
    found.forEach(function (it) { listEl.appendChild(drinkRow(it.d, it.cat, true)); });
    showDetail();
  }

  searchEl.addEventListener('input', function () {
    if (plain(searchEl.value)) showResults(searchEl.value);
    else { detailEl.hidden = true; homeEl.hidden = false; }   // cleared: back to the list of types, no jump
  });

  var WHISKEY = { 'Bourbon': 1, 'Rye': 1, 'Other American Whiskey': 1 };
  // ----- spirits by producer -----
  // Every spirit on the shelf (not the house drinks) grouped by who owns it, worked out from the maker line in the menu, so new
  // bottles sort themselves in. OWNERS says which maker lines belong to which parent company. SITES names the distillery inside
  // an owner (drawn as a heading). BRANDS splits a whiskey house into its lines. A maker nobody lists here is its own producer.
  var OWNERS = [
    [/Sazerac|^Buffalo Trace|^Barton 1792|Svedka|Myers/i, 'Sazerac Company', 'Metairie, LA \u00b7 privately held'],
    [/Suntory|^Jim Beam|^James B\. Beam|^Maker.?s Mark|^Pinnacle/i, 'Suntory Global Spirits', 'Owned by Suntory Holdings, Japan'],
    [/Brown-Forman|^Woodford Reserve|^Old Forester/i, 'Brown-Forman', 'Louisville, KY'],
    [/Pernod|^Rabbit Hole|^Jameson|^Kahl/i, 'Pernod Ricard', 'Paris, France'],
    [/Sempreon|MGP Ingredients|^Penelope|Ross & Squibb|^Lux Row|^Ezra Brooks|Luxco/i, 'Sempreon (formerly MGP Ingredients)', 'Atchison, KS \u00b7 includes Luxco'],
    [/Campari|^Wild Turkey|^Wilderness Trail|Marnier|^Aperol/i, 'Campari Group', 'Milan, Italy'],
    [/Diageo|^Balcones|Captain Morgan|Bailey/i, 'Diageo', 'London, England'],
    [/^Bacardi|^Angel.s Envy|^St-Germain/i, 'Bacardi', 'Family owned'],
    [/^Heaven Hill|^FEW Spirits|Bernheim/i, 'Heaven Hill', 'Bardstown, KY \u00b7 family owned'],
    [/Becle|Cuervo|Dobel/i, 'Becle (Jose Cuervo)', 'Mexico'],
    [/Gallo|RumHaven|^RumChata/i, 'E. & J. Gallo', 'Modesto, CA \u00b7 family owned'],
    [/Barrell|^Stellum/i, 'Barrell Craft Spirits', 'Louisville, KY'],
    [/^High West/i, 'Constellation Brands', 'Owner of High West (Park City, UT)'],
    [/Edrington|^Brugal/i, 'Edrington', 'Scotland'],
    [/^Blue Run/i, 'Molson Coors', 'Owner of Blue Run, which is made at Castle & Key']
  ];
  var SITES = [
    [/^Buffalo Trace/, 'Buffalo Trace Distillery', 'Frankfort, KY'],
    [/^Barton 1792/, 'Barton 1792 Distillery', 'Bardstown, KY'],
    [/Old Montreal/, 'Old Montreal Distillery', 'Montreal, QC'],
    [/^(Jim Beam|James B\. Beam)/, 'Jim Beam Distillery', 'Clermont, KY'],
    [/^Maker/, 'Maker\u2019s Mark Distillery', 'Loretto, KY'],
    [/^Woodford/, 'Woodford Reserve Distillery', 'Versailles, KY'],
    [/^(Old Forester|Brown-Forman)/, 'Brown-Forman Distillery', 'Louisville, KY'],
    [/^(Penelope|Ross & Squibb|MGP Ingredients)/, 'Ross & Squibb Distillery', 'Lawrenceburg, IN'],
    [/^(Lux Row|Ezra Brooks)/, 'Lux Row Distillers', 'Bardstown, KY'],
    [/^Heaven Hill Distillery \(Bernheim/, 'Bernheim Distillery', 'Louisville, KY'],
    [/^Heaven Hill/, 'Heaven Hill Distillery', 'Bardstown, KY'],
    [/^Wild Turkey/, 'Wild Turkey Distillery', 'Lawrenceburg, KY'],
    [/^Wilderness Trail/, 'Wilderness Trail Distillery', 'Danville, KY'],
    [/^Rabbit Hole/, 'Rabbit Hole Distillery', 'Louisville, KY'],
    [/^Irish Distillers/, 'Midleton Distillery', 'Midleton, Ireland']
  ];
  var BRANDS = ['Weller', 'E.H. Taylor', 'Blanton\u2019s', 'Eagle Rare', 'Benchmark', 'Stagg', 'Elmer T. Lee', 'Sazerac', 'Buffalo Trace',
    '1792', 'Very Old Barton', 'Knob Creek', 'Booker\u2019s', 'Old Grand Dad', 'Old Tub', 'Hardin\u2019s Creek', 'Evan Williams', 'Bernheim',
    'Heaven Hill', 'Wild Turkey', 'Russell\u2019s Reserve', 'Ezra Brooks', 'David Nicholson', 'First Call', 'McFarlane\u2019s', 'Rossville Union', 'MGP'];

  function headOf(maker) { return (maker || 'Maker not listed').split(' \u2014 ')[0]; }
  function tidyKey(s) { return plain(s.replace(/\s*\(.*?\)/g, '').replace(/\s+(Distillery|Distilling( Co\.?)?|Distillers)$/i, '')); }

  // which producer a maker line belongs to: { key, name, line }
  function producerOf(maker) {
    var head = headOf(maker), i;
    for (i = 0; i < OWNERS.length; i++) if (OWNERS[i][0].test(head)) return { key: 'o:' + OWNERS[i][1], name: OWNERS[i][1], line: OWNERS[i][2], owner: true };
    if (/^I\.?J\.?W/i.test(head)) return { key: 'IJW', name: 'IJW Whiskey Co.', line: 'Kentucky \u00b7 sourced whiskey' };
    var name = head.replace(/\s*\(.*?\)/g, '').replace(/,.*$/, '').trim();
    var parts = (maker || '').split(' \u2014 ');
    return { key: tidyKey(name), name: name, line: (parts[1] || '').replace(/\s*[(;].*$/, '') };
  }

  function siteOf(maker, cat) {
    for (var i = 0; i < SITES.length; i++) if (SITES[i][0].test(maker || '')) return { name: SITES[i][1], where: SITES[i][2] };
    return { name: cat.name, where: '' };
  }

  function brandOf(name) {
    var n = plain(name);
    for (var i = 0; i < BRANDS.length; i++) if (n.indexOf(plain(BRANDS[i])) !== -1) return BRANDS[i];
    return 'Other';
  }

  function makers() {
    var byKey = {}, list = [];
    cats.forEach(function (cat) {
      if (cat.name === 'House Drinks') return;
      cat.drinks.forEach(function (d) {
        var p = producerOf(d.maker);
        if (!byKey[p.key]) { byKey[p.key] = { name: p.name, where: p.line, pours: [], forOthers: [] }; list.push(byKey[p.key]); }
        byKey[p.key].pours.push({ d: d, cat: cat, site: siteOf(d.maker, cat) });
      });
    });
    // a bottle made at someone else's distillery ("distilled at X") is also noted on X's block
    cats.forEach(function (cat) {
      if (cat.name === 'House Drinks') return;
      cat.drinks.forEach(function (d) {
        var at = /distilled at ([^,()]+)/i.exec(d.maker || '');
        if (!at) return;
        var other = byKey[producerOf(at[1].trim()).key];
        if (other && other !== byKey[producerOf(d.maker).key]) other.forOthers.push(d.name);
      });
    });
    return list.sort(function (a, b) { return b.pours.length - a.pours.length || a.name.localeCompare(b.name); });
  }

  function houseBlock(h, most) {
    var box = el('details', 'house');
    var sum = el('summary');
    var top = el('span', 'house-top');
    top.appendChild(el('span', 'house-name', h.name));
    top.appendChild(el('span', 'house-n', String(h.pours.length)));
    sum.appendChild(top);
    if (h.where) sum.appendChild(el('span', 'house-where', h.where));
    var bar = el('span', 'house-bar');
    var fill = el('span');
    fill.style.width = Math.round(100 * h.pours.length / most) + '%';
    bar.appendChild(fill);
    sum.appendChild(bar);
    box.appendChild(sum);

    var inner = el('div', 'house-pours');
    var sites = {}, siteOrder = [];
    h.pours.forEach(function (p) {
      var s = p.site.name;
      if (!sites[s]) { sites[s] = { where: p.site.where, pours: [] }; siteOrder.push(s); }
      sites[s].pours.push(p);
    });
    // distilleries first (biggest first), then the plain spirit types
    siteOrder.sort(function (a, b) {
      var ta = sites[a].where ? 0 : 1, tb = sites[b].where ? 0 : 1;
      return ta - tb || sites[b].pours.length - sites[a].pours.length || a.localeCompare(b);
    });
    siteOrder.forEach(function (s) {
      var group = sites[s];
      if (siteOrder.length > 1) inner.appendChild(el('h4', 'drink-group', s + (group.where ? ' \u00b7 ' + group.where : '') + ' \u00b7 ' + group.pours.length));
      var lines = {}, order = [];
      group.pours.forEach(function (p) {
        var b = WHISKEY[p.cat.name] ? brandOf(p.d.name) : 'Other';
        if (!lines[b]) { lines[b] = []; order.push(b); }
        lines[b].push(p);
      });
      order.sort(function (a, b) { return (a === 'Other') - (b === 'Other') || lines[b].length - lines[a].length || a.localeCompare(b); });
      order.forEach(function (b) {
        if (order.length > 1) inner.appendChild(el('h5', 'drink-brand', b + ' \u00b7 ' + lines[b].length));
        lines[b].forEach(function (p) {
          var row = drinkRow(p.d, p.cat, true);
          var maker = row.querySelector('.drink-maker');
          if (p.d.maker) maker.removeChild(maker.firstChild);   // the heading already says who made it; keep just the type
          inner.appendChild(row);
        });
      });
    });
    if (h.forOthers.length) inner.appendChild(el('p', 'house-also', 'Also distilled here for others: ' + h.forOthers.join(', ')));
    box.appendChild(inner);
    return box;
  }

  function openMakers() {
    var all = makers();
    var big = all.filter(function (h) { return h.pours.length > 1; });
    var singles = all.filter(function (h) { return h.pours.length === 1; });
    var total = all.reduce(function (n, h) { return n + h.pours.length; }, 0);
    searchEl.value = '';
    titleEl.textContent = 'Spirits by Producer';
    countEl.textContent = total + ' bottles from ' + all.length + ' producers \u00b7 tap a name to open it';
    listEl.textContent = '';
    var most = all.length ? all[0].pours.length : 1;
    big.forEach(function (h) { listEl.appendChild(houseBlock(h, most)); });
    if (singles.length) {
      listEl.appendChild(el('h4', 'drink-group house-singles', 'Producers with one bottle'));
      var rows = [];
      singles.forEach(function (h) { h.pours.forEach(function (p) { rows.push(p); }); });
      rows.sort(function (a, b) { return cats.indexOf(a.cat) - cats.indexOf(b.cat) || a.d.name.localeCompare(b.d.name); });
      rows.forEach(function (p) { listEl.appendChild(drinkRow(p.d, p.cat, true)); });
    }
    showDetail();
    scrollToDrinks();
  }

  cats.forEach(function (cat) {
    var li = el('li');
    var b = el('button', 'menu-type');
    b.type = 'button';
    b.appendChild(el('span', 'menu-type-name', cat.name));
    b.appendChild(el('span', 'menu-type-n', String(cat.drinks.length)));
    b.addEventListener('click', function () { openType(cat); });
    li.appendChild(b);
    typesEl.appendChild(li);
  });

  // the extra row under the types: every spirit, arranged by who owns it
  (function () {
    var li = el('li');
    var b = el('button', 'menu-type menu-type-makers');
    b.type = 'button';
    b.appendChild(el('span', 'menu-type-name', 'Spirits by Producer'));
    b.appendChild(el('span', 'menu-type-n', String(makers().length)));
    b.addEventListener('click', openMakers);
    li.appendChild(b);
    typesEl.appendChild(li);
  })();

  backEl.addEventListener('click', closeType);
})();

// ---------- Guest book and photo wall ----------
// All saving and loading goes through EasyStore (js/store.js), so this code stays the same
// when the demo store is swapped for the real one.
(function () {
  var store = window.EasyStore;
  if (!store) return;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function niceDate(ts) {
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  if (store.isDemo) {
    document.getElementById('demo-pw').textContent = store.demoPassword;
    document.getElementById('demo-note').hidden = false;
  }

  // ----- guest book -----
  var gbForm = document.getElementById('gb-form');
  var gbStatus = document.getElementById('gb-status');
  var gbEntries = document.getElementById('gb-entries');

  function showGuestbook() {
    store.listGuestbook({ approved: true }).then(function (list) {
      gbEntries.textContent = '';
      if (!list.length) {
        gbEntries.appendChild(el('p', 'placeholder', 'No one has signed yet. Be the first.'));
        return;
      }
      list.forEach(function (e) {
        var card = el('article', 'gb-entry');
        card.appendChild(el('p', 'gb-note', e.note));
        var by = el('p', 'gb-by');
        by.appendChild(el('b', '', e.name));
        by.appendChild(document.createTextNode(' \u00b7 ' + niceDate(e.ts)));
        card.appendChild(by);
        gbEntries.appendChild(card);
      });
    }).catch(function () {
      gbEntries.textContent = '';
      gbEntries.appendChild(el('p', 'placeholder', 'The guest book will not load right now.'));
    });
  }

  // A send that never answers (bad signal) should say so instead of sitting silent.
  var SLOW = 'That is taking too long. Check your connection and try again in a minute.';
  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error(SLOW)); }, ms);
      promise.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }

  // While a send is out, the button is off and says so, so a second tap can't send it twice.
  function busy(form, on, label) {
    var b = form.querySelector('button[type="submit"]');
    if (!b) return;
    if (on) { b.dataset.label = b.textContent; b.textContent = label; } else if (b.dataset.label) { b.textContent = b.dataset.label; }
    b.disabled = on;
  }

  var gbSending = false;
  gbForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (gbSending) return;
    gbSending = true;
    busy(gbForm, true, 'Sending...');
    gbStatus.textContent = '';
    withTimeout(store.addGuestbook({
      name: document.getElementById('gb-name').value,
      note: document.getElementById('gb-note').value,
      password: document.getElementById('gb-pass').value.trim()
    }), 20000).then(function () {
      gbForm.reset();
      gbStatus.textContent = 'Thanks for coming by. Your note will show up once Bradley approves it.';
      showGuestbook();
    }).catch(function (err) {
      gbStatus.textContent = err.message;
    }).then(function () {
      gbSending = false;
      busy(gbForm, false);
    });
  });

  // ----- photo wall -----
  var MAX_UPLOAD = 8 * 1024 * 1024;   // 8 MB, same cap the real rules will use
  var MAX_SIDE = 1400;                // shrink big phone photos before saving

  var addBtn = document.getElementById('add-photo');
  var fileEl = document.getElementById('photo-file');
  var photoForm = document.getElementById('photo-form');
  var previewEl = document.getElementById('photo-preview');
  var photoStatus = document.getElementById('photo-status');
  // Approved guest photos join the same grid as the house photos (marked guest-photo so a refresh only replaces those).
  var wallEl = document.querySelector('.gallery-grid');
  var pendingDataUrl = '';

  // PARKED: the three "Empty frame" tiles shown while no guest photos exist. Set to true to show them again.
  var SHOW_EMPTY_FRAMES = false;

  function emptyFrame() {
    var f = el('div', 'photo');
    var mat = el('div', 'photo-mat');
    mat.appendChild(el('div', 'photo-ph', 'Empty frame'));
    f.appendChild(mat);
    return f;
  }

  function clearGuestPhotos() {
    var old = wallEl.querySelectorAll('.guest-photo');
    for (var i = 0; i < old.length; i++) old[i].remove();
  }

  function showWall() {
    store.listPhotos({ approved: true }).then(function (list) {
      clearGuestPhotos();
      if (!list.length) {
        if (SHOW_EMPTY_FRAMES) for (var i = 0; i < 3; i++) { var ph = emptyFrame(); ph.classList.add('guest-photo'); wallEl.appendChild(ph); }
        return;
      }
      list.forEach(function (p) {
        var fig = el('figure', 'photo guest-photo');
        var mat = el('div', 'photo-mat');
        var img = el('img');
        img.src = p.src;
        img.alt = p.caption || 'A photo from a night at Easy Tiger';
        img.loading = 'lazy';
        mat.appendChild(img);
        fig.appendChild(mat);
        if (p.caption) fig.appendChild(el('figcaption', '', p.caption));
        wallEl.appendChild(fig);
      });
    }).catch(function () {
      clearGuestPhotos();     // the guest part just stays empty if the list can't load
    });
  }

  function closePhotoForm() {
    photoForm.hidden = true;
    photoForm.reset();
    fileEl.value = '';
    previewEl.removeAttribute('src');
    pendingDataUrl = '';
  }

  // Shrinking in the browser also drops the camera data (location, etc.) from the photo.
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
          var w = Math.round(img.naturalWidth * scale);
          var h = Math.round(img.naturalHeight * scale);
          var canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff';            // see-through PNGs would turn black as a JPEG
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(new Error('That photo is too big for this phone to get ready. Try a smaller one.'));
        }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('That file would not open as a photo.')); };
      img.src = url;
    });
  }

  addBtn.addEventListener('click', function () { photoStatus.textContent = ''; fileEl.click(); });

  fileEl.addEventListener('change', function () {
    var file = fileEl.files && fileEl.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { photoStatus.textContent = 'Pick a photo, please.'; fileEl.value = ''; return; }
    if (file.size > MAX_UPLOAD) { photoStatus.textContent = 'That one is over 8 MB. Pick a smaller one.'; fileEl.value = ''; return; }
    closePhotoForm();                  // a new pick replaces any earlier preview
    photoStatus.textContent = 'Getting it ready...';
    shrink(file).then(function (dataUrl) {
      pendingDataUrl = dataUrl;
      previewEl.src = dataUrl;
      photoForm.hidden = false;
      photoStatus.textContent = '';
    }).catch(function (err) { photoStatus.textContent = err.message; });
  });

  document.getElementById('photo-cancel').addEventListener('click', function () {
    closePhotoForm();
    photoStatus.textContent = '';
  });

  var photoSending = false;
  photoForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (photoSending) return;
    photoSending = true;
    busy(photoForm, true, 'Sending...');
    photoStatus.textContent = 'Sending your photo...';
    withTimeout(store.addPhoto({
      dataUrl: pendingDataUrl,
      caption: document.getElementById('photo-caption').value,
      password: document.getElementById('photo-pass').value.trim()
    }), 45000).then(function () {
      closePhotoForm();
      photoStatus.textContent = 'Got it. It will show up on the wall once Bradley approves it.';
    }).catch(function (err) {
      photoStatus.textContent = err.message;
    }).then(function () {
      photoSending = false;
      busy(photoForm, false);
    });
  });

  showGuestbook();
  showWall();
})();

// ---------- Knock to Enter ----------
// Fun, not security: the password is checked in the browser. Only a scrambled fingerprint of
// it is in js/firebase-config.js, so the answer isn't sitting there in plain sight.
// Nothing is remembered. Every page load, refresh, new tab or new window asks again.
(function () {
  var cfg = window.EASY_TIGER_CONFIG;
  var gate = document.getElementById('gate');
  if (!cfg || !cfg.knock || !cfg.knock.hash || !gate) return;

  var form = document.getElementById('gate-form');
  var input = document.getElementById('gate-input');
  var status = document.getElementById('gate-status');

  // While the door is shut, the page behind it can't be reached with the Tab key (or a screen reader).
  var behind = document.querySelectorAll('header.nav, main, footer');
  function lockBehind(on) {
    for (var i = 0; i < behind.length; i++) {
      if (on) behind[i].setAttribute('inert', ''); else behind[i].removeAttribute('inert');
    }
  }
  if (!gate.hidden) lockBehind(true);

  var WRONG = [
    'The peephole slides shut. Try again.',
    'Nobody answers. Try again.',
    'Wrong word. The door stays shut.',
    'The bouncer is not impressed. Try again.'
  ];
  var tries = 0;

  // "Open Sesame!", "open  sesame" and "OPEN SESAME" all count as the same password.
  function plain(t) {
    return (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
  }

  function fingerprint(t) {
    if (!(window.crypto && window.crypto.subtle)) return Promise.resolve(null);
    return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode('easy-tiger:' + plain(t))).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    });
  }

  // The opening plays for about 11 seconds (the timeline is in css/style.css).
  var OPENING_MS = 11000;
  var timer = null;
  var startedAt = 0;
  var finished = false;

  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    gate.hidden = true;
    lockBehind(false);
    document.documentElement.classList.remove('gate-open');
    toTop();
  }

  // Tap, click or press a key during the opening to jump straight in.
  function skip() {
    if (finished || Date.now() - startedAt < 500) return;    // ignore the tap or Enter that just sent the password
    clearTimeout(timer);
    gate.classList.add('skip');
    timer = setTimeout(finish, 430);
  }

  function openDoor() {
    startedAt = Date.now();
    status.textContent = 'Come on in.';
    // a quick double knock, timed with the door's first knock, on phones that can buzz (some Android phones; iPhones ignore it)
    setTimeout(function () { try { if (navigator.vibrate) navigator.vibrate([70, 90, 70]); } catch (e) { /* not supported */ } }, 330);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {   // calm version: no show
      gate.classList.add('open');
      timer = setTimeout(finish, 350);
      return;
    }
    gate.classList.add('playing');
    gate.addEventListener('pointerdown', skip);
    document.addEventListener('keydown', skip);
    timer = setTimeout(finish, OPENING_MS);
  }

  function wrong() {
    status.textContent = WRONG[tries % WRONG.length];
    tries++;
    form.classList.remove('shake');
    void form.offsetWidth;            // restart the shake
    form.classList.add('shake');
    input.select();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (gate.classList.contains('playing') || gate.classList.contains('open')) return;
    if (!plain(input.value)) { wrong(); return; }
    fingerprint(input.value).then(function (h) {
      if (h === null || h === cfg.knock.hash) openDoor();   // an old browser that can't check lets people in
      else wrong();
    });
  });

  // Coming back to the page with the back button can show it frozen in its "opened" state.
  // Reload so the door is shut again.
  window.addEventListener('pageshow', function (e) { if (e.persisted) window.location.reload(); });

  if (!gate.hidden) setTimeout(function () { input.focus(); }, 60);
})();

// ---------- Always start at the top ----------
// scroll-behavior is smooth on this site, so ask for an instant jump instead of a long glide.
function toTop() { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }
toTop();
window.addEventListener('load', toTop);

// ---------- Phone navigation dropdown ----------
(function () {
  var nav = document.getElementById('nav');
  var btn = document.getElementById('nav-toggle');
  var links = document.getElementById('nav-links');
  if (!nav || !btn || !links) return;

  function setOpen(open) {
    nav.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }

  btn.addEventListener('click', function () { setOpen(!nav.classList.contains('open')); });
  links.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
  nav.querySelector('.nav-brand').addEventListener('click', function () { setOpen(false); });
  document.addEventListener('click', function (e) { if (!nav.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setOpen(false); btn.focus(); }
  });
  // turning a tablet sideways (or resizing a window) into the wide layout: close it
  var wide = window.matchMedia('(min-width: 1001px)');
  var onWide = function (e) { if (e.matches) setOpen(false); };
  if (wide.addEventListener) wide.addEventListener('change', onWide); else if (wide.addListener) wide.addListener(onWide);   // older Safari only has addListener
})();

// ---------- Tap a photo to see it full size ----------
// Works on the Build photos, the Photo Wall and approved guest photos. Arrows (or swipe, or the arrow keys) move to the
// next one in the same group; Escape, the X, or a tap outside the picture closes it.
(function () {
  var GROUPS = '.build-grid, .gallery-grid';
  var box = null, imgEl, capEl, countEl, closeBtn, prevBtn, nextBtn;
  var list = [], idx = 0, opener = null, touchX = null;

  function make(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function build() {
    box = make('div', 'lightbox');
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Photo, full size');
    closeBtn = make('button', 'lb-btn lb-close', '\u00d7');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close photo');
    prevBtn = make('button', 'lb-btn lb-prev', '\u2039');
    prevBtn.type = 'button';
    prevBtn.setAttribute('aria-label', 'Previous photo');
    nextBtn = make('button', 'lb-btn lb-next', '\u203a');
    nextBtn.type = 'button';
    nextBtn.setAttribute('aria-label', 'Next photo');
    var stage = make('div', 'lb-stage');
    imgEl = make('img', 'lb-img');
    capEl = make('p', 'lb-cap');
    countEl = make('p', 'lb-count');
    stage.appendChild(imgEl);
    stage.appendChild(capEl);
    stage.appendChild(countEl);
    box.appendChild(stage);
    box.appendChild(prevBtn);
    box.appendChild(nextBtn);
    box.appendChild(closeBtn);
    document.body.appendChild(box);

    closeBtn.addEventListener('click', close);
    prevBtn.addEventListener('click', function () { step(-1); });
    nextBtn.addEventListener('click', function () { step(1); });
    // a tap on the dark area (not on the picture or a button) closes it
    box.addEventListener('click', function (e) { if (e.target === box || e.target === stage) close(); });
    box.addEventListener('touchstart', function (e) { touchX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (touchX === null || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  function show() {
    var img = list[idx];
    imgEl.src = img.currentSrc || img.src;
    imgEl.alt = img.alt;
    var fig = img.closest('figure');
    var cap = fig && fig.querySelector('figcaption');
    capEl.textContent = cap ? cap.textContent : '';
    capEl.hidden = !cap;
    countEl.textContent = list.length > 1 ? (idx + 1) + ' / ' + list.length : '';
    prevBtn.hidden = nextBtn.hidden = list.length < 2;
  }

  function step(d) {
    if (list.length < 2) return;
    idx = (idx + d + list.length) % list.length;
    show();
  }

  function open(img) {
    if (!box) build();
    var group = img.closest(GROUPS);
    list = Array.prototype.slice.call(group.querySelectorAll('.photo-mat img'));
    idx = Math.max(0, list.indexOf(img));
    opener = img;
    show();
    box.hidden = false;
    document.documentElement.classList.add('lb-open');
    closeBtn.focus();
  }

  function close() {
    if (!box || box.hidden) return;
    box.hidden = true;
    imgEl.removeAttribute('src');
    document.documentElement.classList.remove('lb-open');
    if (opener && document.contains(opener)) { try { opener.focus({ preventScroll: true }); } catch (e) {} }
    opener = null;
  }

  document.addEventListener('click', function (e) {
    var img = e.target.closest && e.target.closest(GROUPS) && e.target.closest('.photo-mat img');
    if (img) open(img);
  });

  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (!box || box.hidden) {
      // Enter or Space on a focused photo opens it (photos are given tabindex below)
      if ((e.key === 'Enter' || e.key === ' ') && t && t.matches && t.matches('[data-zoom]')) { e.preventDefault(); open(t); }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'Tab') {
      // keep Tab inside the viewer
      var btns = [prevBtn, nextBtn, closeBtn].filter(function (b) { return !b.hidden; });
      var first = btns[0], last = btns[btns.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // let keyboard users reach the photos too (also runs for guest photos that load in later)
  function enhance() {
    var imgs = document.querySelectorAll('.build-grid .photo-mat img, .gallery-grid .photo-mat img');
    for (var i = 0; i < imgs.length; i++) {
      if (imgs[i].hasAttribute('data-zoom')) continue;
      imgs[i].setAttribute('data-zoom', '');
      imgs[i].setAttribute('tabindex', '0');
      imgs[i].setAttribute('role', 'button');
    }
  }
  enhance();
  var grid = document.querySelector('.gallery-grid');
  if (grid && window.MutationObserver) new MutationObserver(enhance).observe(grid, { childList: true });
})();
