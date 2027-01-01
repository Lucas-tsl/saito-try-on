=== Saito Try-On ===
Contributors: lucastsl
Tags: woocommerce, virtual try-on, makeup, beauty, camera
Requires at least: 6.5
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.0.1
License: GPLv3 or later
License URI: https://www.gnu.org/licenses/gpl-3.0.html

Shoppers try makeup shades on their own face, live with the camera or on a photo, then add them to the WooCommerce cart. Nothing leaves the browser.

== Description ==

Saito Try-On adds a "Try it on" button to your WooCommerce makeup products. It opens a mirror over the shop: the shade follows the face of the shopper live, with the camera, or shows on a photo they choose.

Everything is computed in the browser of the visitor. No image is sent, no image is saved, no account and no external service is needed.

= For your shoppers =

* **Live mirror or photo**, on computers, tablets and phones.
* **Lips, eyes and face**: lipstick (matte, satin), gloss, tinted oil and balm, lip liner, eyeshadow, eyeliner, blush, bronzer and highlighter, each with its own finish.
* **Several products at once**, to build a full look.
* **The product photo is always next to its name**, with the photo of the variation when it has one. It can be enlarged, so nobody adds the wrong product.
* **"On your face" summary**: photo, name and shade of everything being worn, then one button to add it all to the cart.
* **Before button**, to compare with and without makeup, and a button to save a photo on their own device.
* **Optional comfort filter**: smoother skin and softer light. The mirror reminds shoppers that it is not the effect of the products.

= For your shop =

* **One tab per product**: choose the makeup type, then the shades.
* **Variable products**: one color per variation. Colors already set on your attributes, in Saito Swatches or WooCommerce, are used automatically.
* **Simple products**: one shade, or several for a palette.
* **Shortcode** to open the whole range from any page: `[saito_try_on]`.
* **Your colors**: the button and the mirror take the color you choose, with readable text.
* **Lightweight**: nothing is loaded on pages without the button, and the mirror only loads when it is opened.
* Part of the **Saito** family: its settings live in the shared Saito menu.

= Languages =

English, French, Spanish, Japanese and Simplified Chinese. The mirror follows the language of your site.

= For developers =

* `saito_try_on_product`: change the data of one product before it goes to the mirror.
* `saito_try_on_color_meta_keys`: term meta keys where the color of an attribute value is read.
* `saito_try_on_limit`: maximum number of products in the mirror (60 by default).

= Third-party library =

Face detection uses MediaPipe Face Mesh 0.4.1633559619 by Google, under the Apache License 2.0. It is bundled in `assets/vendor/face-mesh` and served by your site. Source code: [github.com/google-ai-edge/mediapipe](https://github.com/google-ai-edge/mediapipe), package: [@mediapipe/face_mesh](https://www.npmjs.com/package/@mediapipe/face_mesh/v/0.4.1633559619). The Geist font is under the SIL Open Font License.

== Installation ==

1. Install and activate WooCommerce, then Saito Try-On.
2. Open a product, **Saito Try-On** tab, and choose its makeup type.
3. Variable product: set the color of each shade in **Variations**. Simple product: add its shades in the Saito Try-On tab.
4. Open the product page and press the try-on button.
5. Optional: change the text and color of the button in **Saito → Try-On**.

== Frequently Asked Questions ==

= The camera does not start =

Browsers only allow the camera on HTTPS sites. If a security plugin or your host sends a `Permissions-Policy` header with `camera=()`, replace it with `camera=(self)`. "Use a photo" works in every case.

= Are photos of my customers stored? =

No. The camera image and the photos stay in the browser of the visitor. The plugin sends them nowhere and saves nothing on your site.

= A shade is missing from the mirror =

Its variation has no color, or it is hidden in the shop. Set the color in the variation, "Shade color" field.

= Are the colors exact? =

They are as close as the camera, the screen and the light allow. The mirror is made to compare shades, natural light gives the best result.

= Does it work with my theme? =

Yes with classic themes and with block themes that use the WooCommerce add-to-cart form. If the button does not show, use the shortcode `[saito_try_on product="123"]`.

= Where is the data stored? =

The settings are in the `saito_try_on_settings` option, the type and shades in the product meta. Everything is removed when you delete the plugin, unless you ticked "Keep settings and shades when deleting the plugin".

== Screenshots ==

1. The mirror opened from a product page, on a computer.
2. The mirror on a phone.
3. The Saito Try-On tab of a product.
4. The settings, in the Saito menu.

== Changelog ==

= 1.0.1 =
* New Saito look: new logo, new menu icon, and green accents in the Saito dashboard.
* The Saito dashboard lists Saito Try-On.

= 1.0.0 =
* First public release.

== Upgrade Notice ==

= 1.0.0 =
First public release.
