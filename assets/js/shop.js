// Ouvre le miroir par-dessus la boutique et met au panier ce qu'il demande. La caméra reste dans le cadre du miroir.
(() => {
  const C = window.saitoTryOnShop; let boite, cadre, retour;

  function ouvrir(bouton) {
    if (boite) return;
    const u = new URL(C.mirror, location.href), id = +bouton.dataset.saitoTryOn;
    // même adresse que la page (www ou non, http ou https) : sinon le navigateur refuse les échanges avec le miroir
    u.protocol = location.protocol; u.host = location.host;
    if (id) {
      u.searchParams.set('item', id);
      const v = document.querySelector('form.cart input[name="variation_id"]'); if (v && +v.value) u.searchParams.set('shade', +v.value);
    }
    boite = Object.assign(document.createElement('dialog'), { className:'saito-try-on-dialog' }); boite.setAttribute('aria-label', C.title);
    cadre = Object.assign(document.createElement('iframe'), { allow:'camera', title:C.title, src:u.href });
    boite.append(cadre); document.body.append(boite); boite.showModal(); retour = bouton;
    document.documentElement.classList.add('saito-try-on-open');
    boite.addEventListener('cancel', e => { e.preventDefault(); fermer(); });
    history.pushState({ saitoTryOn:1 }, '');   // le bouton retour du téléphone ferme le miroir, pas la page
  }
  /** Retirer le cadre de la page coupe la caméra. */
  function retirer() {
    if (!boite) return; boite.close(); boite.remove(); boite = cadre = null;
    document.documentElement.classList.remove('saito-try-on-open'); if (retour) retour.focus();
  }
  function fermer() { if (history.state && history.state.saitoTryOn) history.back(); else retirer(); }

  /** Ajoute les produits un par un : WooCommerce perdrait des lignes si les demandes partaient ensemble. */
  async function ajouter(ids) {
    let r = null; const faits = [];
    for (const id of ids) {
      const corps = new URLSearchParams({ product_id:id, quantity:1 });
      const d = await fetch(C.cart, { method:'POST', body:corps, credentials:'same-origin' }).then(x => x.ok ? x.json() : null).catch(() => null);
      if (d && !d.error) { r = d; faits.push(id); }
    }
    if (r) window.jQuery(document.body).trigger('added_to_cart', [r.fragments, r.cart_hash, false]);
    return faits;
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-saito-try-on]'); if (b) ouvrir(b); });
  addEventListener('popstate', retirer);
  addEventListener('message', async e => {
    if (!cadre || e.origin !== location.origin || e.source !== cadre.contentWindow || !e.data) return;
    const source = e.source, m = e.data.saitoTryOn;
    if (m === 'fermer') fermer();
    else if (m === 'pret') cadre.focus();
    else if (m === 'panier' && Array.isArray(e.data.ids)) {
      const ids = e.data.ids.map(Number).filter(n => Number.isInteger(n) && n > 0).slice(0, 12), faits = await ajouter(ids);
      source.postMessage({ saitoTryOn:'ajoute', faits, demandes:ids }, location.origin);
    }
  });
})();
