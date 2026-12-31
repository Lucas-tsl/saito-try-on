// Onglet Saito Try-On : lignes de teintes, et couleur des variations (champ texte et sélecteur liés).
jQuery($ => {
  $(document).on('click', '#saito_try_on_add', () => { const l = document.getElementById('saito_try_on_template').content.cloneNode(true); document.getElementById('saito_try_on_shades').append(l); $('#saito_try_on_shades input[type=text]').last().trigger('focus'); });
  $(document).on('click', '.saito-try-on-remove', e => { $(e.target).closest('.saito-try-on-row').remove(); });
  // Écoute en phase de capture : l'éditeur de variations de WooCommerce arrête certains évènements avant le document.
  document.addEventListener('input', e => {
    const boite = e.target.closest && e.target.closest('.saito-try-on-variation'); if (!boite) return;
    const texte = boite.querySelector('input[type=text]'), couleur = boite.querySelector('input[type=color]');
    if (e.target === couleur) { texte.value = couleur.value; $(texte).trigger('change'); }   // « change » : la variation est à enregistrer
    else if (/^#[0-9a-f]{6}$/i.test(texte.value)) couleur.value = texte.value;
  }, true);
});
