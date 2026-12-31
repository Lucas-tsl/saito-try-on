<?php
/**
 * Mirror page (see Saito_Try_On_Mirror::maybe_render()).
 *
 * @package Saito_Try_On
 */

defined( 'ABSPATH' ) || exit;

$saito_try_on_logo = Saito_Try_On_Products::image( (int) get_theme_mod( 'custom_logo' ), 'medium' );
?>
<!doctype html>
<html lang="<?php echo esc_attr( get_bloginfo( 'language' ) ); ?>">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title><?php echo esc_html( __( 'Try-on mirror', 'saito-try-on' ) . ' · ' . get_bloginfo( 'name' ) ); ?></title>
<?php wp_styles()->do_items( array( 'saito-try-on-mirror' ) ); ?>
</head>
<body>
<main id="app">
	<section id="scene" aria-label="<?php esc_attr_e( 'Mirror', 'saito-try-on' ); ?>">
		<canvas id="vue" width="1280" height="960" hidden></canvas>
		<div id="accueil">
			<?php if ( $saito_try_on_logo ) : ?>
				<img src="<?php echo esc_url( $saito_try_on_logo ); ?>" alt="<?php echo esc_attr( get_bloginfo( 'name' ) ); ?>">
			<?php endif; ?>
			<h1><?php esc_html_e( 'Try the shades on yourself', 'saito-try-on' ); ?></h1>
			<p><?php esc_html_e( 'The colors follow your face live.', 'saito-try-on' ); ?></p>
			<div class="btns"><button id="bCam" class="plein"><?php esc_html_e( 'Turn on the camera', 'saito-try-on' ); ?></button><button id="bPhoto"><?php esc_html_e( 'Use a photo', 'saito-try-on' ); ?></button></div>
			<label class="doux"><input type="checkbox" id="douxDepart"> <span><?php esc_html_e( 'Start with a soft filter: smooth skin and flattering light', 'saito-try-on' ); ?></span></label>
			<p class="prive"><?php esc_html_e( 'Everything happens in your browser. No image is sent or saved.', 'saito-try-on' ); ?></p>
			<p id="msg" role="alert"></p>
		</div>
		<button id="fermer" aria-label="<?php esc_attr_e( 'Leave the try-on', 'saito-try-on' ); ?>"><span aria-hidden="true">←</span> <?php echo esc_html_x( 'Leave', 'button: close the mirror', 'saito-try-on' ); ?></button>
		<div id="etat" role="status" hidden></div>
		<div id="outils" hidden>
			<button id="bFiltre" aria-expanded="false" aria-controls="filtres" aria-label="<?php esc_attr_e( 'Filter', 'saito-try-on' ); ?>"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg><span class="long"><?php esc_html_e( 'Filter', 'saito-try-on' ); ?></span><span class="court"><?php esc_html_e( 'Filter', 'saito-try-on' ); ?></span></button>
			<button id="bAvant" title="<?php esc_attr_e( 'Hold to see yourself without makeup', 'saito-try-on' ); ?>"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M12 7h-4M12 12H4M12 17h-4"/></svg><span><?php echo esc_html_x( 'Before', 'button: face without makeup', 'saito-try-on' ); ?></span></button>
			<button id="bShot" aria-label="<?php esc_attr_e( 'Take a photo', 'saito-try-on' ); ?>"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13.2" r="3.4"/></svg><span class="long"><?php esc_html_e( 'Take a photo', 'saito-try-on' ); ?></span><span class="court"><?php echo esc_html_x( 'Photo', 'short button: take a photo', 'saito-try-on' ); ?></span></button>
			<button id="bStop"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5h12v9H3zM15 10.5l6-3v9l-6-3M4 3.5l16 17"/></svg><span class="long"></span><span class="court"></span></button>
		</div>
	</section>
	<aside id="panneau">
		<nav id="onglets" aria-label="<?php esc_attr_e( 'Products', 'saito-try-on' ); ?>"></nav>
		<div id="contenu"></div>
		<dialog id="zoom" aria-label="<?php esc_attr_e( 'Product photo', 'saito-try-on' ); ?>"><img alt=""><p></p><button data-dezoom><?php esc_html_e( 'Close', 'saito-try-on' ); ?></button></dialog>
		<div id="filtres" role="group" aria-label="<?php esc_attr_e( 'Comfort filter', 'saito-try-on' ); ?>" hidden></div>
		<p id="retour" role="status" hidden></p>
		<footer id="porte"></footer>
	</aside>
</main>
<input type="file" id="fichier" accept="image/*" hidden>
<?php wp_scripts()->do_items( array( 'saito-try-on-mirror' ) ); ?>
</body>
</html>
