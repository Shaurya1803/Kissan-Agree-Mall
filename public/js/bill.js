// New-bill screen: item rows, live totals, and credit/farmer rules. The server re-checks everything.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var products = JSON.parse($('products-data').textContent);
  var initial = JSON.parse($('initial-data').textContent);
  var byId = {}; products.forEach(function (p) { byId[p.id] = p; });
  var body = $('items');
  var inr = function (n) { return '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 }); };
  var COUNT = ['packet', 'bag', 'piece'];
  var inputCls = 'bg-wheat/40 rounded-2xl px-3 py-2 w-full focus:outline-brand';

  function addRow(item) {
    var tr = document.createElement('tr');
    tr.innerHTML = '<td class="pb-3 pr-3 min-w-[12rem]"><select data-f="product" required class="' + inputCls + '"></select></td>' +
      '<td class="pb-3 pr-3"><input data-f="qty" type="number" min="0" step="any" required class="' + inputCls + '"><div data-f="hint" class="text-xs text-forest/60 mt-1"></div></td>' +
      '<td class="pb-3 pr-3 pt-2" data-f="rate">–</td><td class="pb-3 pr-3 pt-2 font-medium" data-f="amount">₹0</td>' +
      '<td class="pb-3 pt-1"><button type="button" data-f="remove" class="text-danger hover:underline underline-offset-4">Remove</button></td>';
    var sel = tr.querySelector('[data-f=product]');
    var first = document.createElement('option'); first.value = ''; first.textContent = 'Choose product'; sel.appendChild(first);
    products.forEach(function (p) {
      var o = document.createElement('option');
      o.value = p.id; o.disabled = p.stock <= 0;
      o.textContent = p.name + ' (' + (p.stock > 0 ? p.stock + ' ' + p.unit : 'out of stock') + ')';
      sel.appendChild(o);
    });
    if (item) { sel.value = item.product; tr.querySelector('[data-f=qty]').value = item.qty; }
    body.appendChild(tr); renumber(); recalc();
  }

  function renumber() {
    Array.prototype.forEach.call(body.children, function (tr, i) {
      tr.querySelector('[data-f=product]').name = 'items[' + i + '][product]';
      tr.querySelector('[data-f=qty]').name = 'items[' + i + '][qty]';
    });
  }

  function recalc() {
    var sub = 0;
    Array.prototype.forEach.call(body.children, function (tr) {
      var p = byId[tr.querySelector('[data-f=product]').value], q = tr.querySelector('[data-f=qty]');
      var qty = parseFloat(q.value) || 0;
      if (p) {
        q.step = COUNT.indexOf(p.unit) >= 0 ? '1' : 'any'; q.max = p.stock;
        tr.querySelector('[data-f=hint]').textContent = 'Up to ' + p.stock + ' ' + p.unit;
        tr.querySelector('[data-f=rate]').textContent = inr(p.price) + ' / ' + p.unit;
        tr.querySelector('[data-f=amount]').textContent = inr(qty * p.price);
        sub += qty * p.price;
      } else {
        tr.querySelector('[data-f=hint]').textContent = ''; tr.querySelector('[data-f=rate]').textContent = '–'; tr.querySelector('[data-f=amount]').textContent = '₹0';
      }
    });
    var disc = Math.min(Math.max(parseFloat($('discount').value) || 0, 0), sub);
    $('subtotal').textContent = inr(sub); $('total').textContent = inr(sub - disc);
  }

  function syncPayment() {
    var hasFarmer = !!$('farmer').value;
    $('name-wrap').hidden = hasFarmer;
    $('pay-credit').disabled = !hasFarmer;
    if (!hasFarmer && $('pay-credit').checked) $('pay-cash').checked = true;
    $('due-wrap').hidden = !$('pay-credit').checked;
    $('due').required = $('pay-credit').checked;
  }

  body.addEventListener('input', recalc);
  body.addEventListener('change', recalc);
  body.addEventListener('click', function (e) {
    if (e.target.getAttribute('data-f') !== 'remove') return;
    e.target.closest('tr').remove(); renumber(); recalc();
  });
  $('add-row').addEventListener('click', function () { addRow(); });
  $('discount').addEventListener('input', recalc);
  $('farmer').addEventListener('change', syncPayment);
  $('pay-cash').addEventListener('change', syncPayment);
  $('pay-credit').addEventListener('change', syncPayment);
  $('bill-form').addEventListener('submit', function (e) {
    var none = body.children.length === 0;
    $('no-rows').classList.toggle('hidden', !none);
    if (none) e.preventDefault();
  });

  (initial.items && initial.items.length ? initial.items : [null]).forEach(addRow);
  syncPayment();
})();
