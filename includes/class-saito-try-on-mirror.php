<?php
/**
 * Mirror page, shown in a frame over the shop, and the list of products it loads.
 *
 * @package Saito_Try_On
 */

defined( 'ABSPATH' ) || exit;

/**
 * The mirror receives neither the theme nor its scripts.
 */
final class Saito_Try_On_Mirror {

	const QUERY = 'saito-try-on';

	/**
	 * Register hooks.
	 */
	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'register_route' ) );
		add_action( 'template_redirect', array( __CLASS__, 'maybe_render' ), 0 );
	}

	/**
	 * Public list of products: the same information as the shop pages.
	 */
	public static function register_route() {
		register_rest_route(
			'saito-try-on/v1',
			'/products',
			array(
				'methods'             => 'GET',
				'permission_callback' => '__return_true',
				'callback'            => function () {
					return rest_ensure_response( Saito_Try_On_Products::catalog() );
				},
			)
		);
	}

	/**
	 * Texts used by assets/js/mirror.js.
	 *
	 * @return array
	 */
	public static function strings() {
		return array(
			'filterNatural'    => _x( 'Natural', 'comfort filter', 'saito-try-on' ),
			'filterYouthful'   => _x( 'Youthful', 'comfort filter', 'saito-try-on' ),
			'filterGlow'       => _x( 'Glow boost', 'comfort filter', 'saito-try-on' ),
			'filterPeach'      => _x( 'Peach skin', 'comfort filter', 'saito-try-on' ),
			'lightNatural'     => _x( 'Natural', 'light', 'saito-try-on' ),
			'lightSoft'        => _x( 'Soft', 'light', 'saito-try-on' ),
			'lightStudio'      => _x( 'Studio', 'light', 'saito-try-on' ),
			'lightGolden'      => _x( 'Golden', 'light', 'saito-try-on' ),
			'lightRosy'        => _x( 'Rosy', 'light', 'saito-try-on' ),
			'smooth'           => __( 'Smooth skin', 'saito-try-on' ),
			'rested'           => __( 'Rested features (fine lines, dark circles)', 'saito-try-on' ),
			'radiance'         => __( 'Radiance', 'saito-try-on' ),
			'filter'           => __( 'Filter', 'saito-try-on' ),
			'filterOn'         => __( 'Filter on', 'saito-try-on' ),
			'filterOff'        => __( 'Filter off', 'saito-try-on' ),
			'closeFilters'     => __( 'Close filters', 'saito-try-on' ),
			'light'            => __( 'Light', 'saito-try-on' ),
			'filterNote'       => __( 'The filter flatters the image, it is not the effect of the products. To choose a shade, prefer natural light.', 'saito-try-on' ),
			'lid'              => __( 'Eyelid', 'saito-try-on' ),
			'crease'           => __( 'Eyelid crease', 'saito-try-on' ),
			'innerCorner'      => __( 'Inner corner', 'saito-try-on' ),
			'preparing'        => __( 'Preparing the mirror…', 'saito-try-on' ),
			'stopCamera'       => __( 'Turn off the camera', 'saito-try-on' ),
			'stopCameraShort'  => _x( 'Turn off', 'short button: turn off the camera', 'saito-try-on' ),
			'changeImage'      => __( 'Change image', 'saito-try-on' ),
			'changeImageShort' => _x( 'Change', 'short button: change image', 'saito-try-on' ),
			'errorDenied'      => __( 'Camera access was denied. Allow it in the address bar, or use a photo.', 'saito-try-on' ),
			'errorNoCamera'    => __( 'No camera found. You can use a photo.', 'saito-try-on' ),
			'errorBusy'        => __( 'The camera is already used by another app. Close it, then try again.', 'saito-try-on' ),
			'errorHttps'       => __( 'The camera only works over HTTPS. You can use a photo.', 'saito-try-on' ),
			'errorStart'       => __( 'The mirror could not start in this browser. Try an up-to-date Chrome, Edge or Safari.', 'saito-try-on' ),
			'errorStopped'     => __( 'The mirror has stopped. Reload the page to try again.', 'saito-try-on' ),
			'faceCamera'       => __( 'Place your face in front of the camera', 'saito-try-on' ),
			'errorNoFace'      => __( 'No face found in this photo. Try a well-lit photo taken from the front.', 'saito-try-on' ),
			'errorImage'       => __( 'This image could not be read. Try a JPG or PNG file.', 'saito-try-on' ),
			'tabProduct'       => __( 'This product', 'saito-try-on' ),
			'tabLips'          => __( 'Lips', 'saito-try-on' ),
			'tabEyes'          => __( 'Eyes', 'saito-try-on' ),
			'tabFace'          => _x( 'Face', 'makeup category', 'saito-try-on' ),
			/* translators: %s: shade name. */
			'shadeSoldOut'     => __( '%s (sold out)', 'saito-try-on' ),
			'soldOut'          => __( 'sold out', 'saito-try-on' ),
			/* translators: %s: product name. */
			'enlarge'          => __( 'Enlarge the photo: %s', 'saito-try-on' ),
			'pickShade'        => __( 'Tap a shade', 'saito-try-on' ),
			'eyeshadowLevel'   => __( 'Eyeshadow intensity', 'saito-try-on' ),
			'faceLevel'        => __( 'Face makeup intensity', 'saito-try-on' ),
			'loading'          => __( 'Loading products…', 'saito-try-on' ),
			'errorProducts'    => __( 'The products could not be loaded. Check your connection, then reopen the mirror.', 'saito-try-on' ),
			'noProducts'       => __( 'No product to try on yet.', 'saito-try-on' ),
			'onYourFace'       => __( 'On your face', 'saito-try-on' ),
			'removeAll'        => __( 'Remove all', 'saito-try-on' ),
			'chooseOnPage'     => __( 'choose on the product page', 'saito-try-on' ),
			/* translators: %s: product name. */
			'remove'           => __( 'Remove %s', 'saito-try-on' ),
			'adding'           => __( 'Adding…', 'saito-try-on' ),
			'addToCart'        => __( 'Add to cart', 'saito-try-on' ),
			/* translators: %d: number of products, always more than one. */
			'addAll'           => __( 'Add %d products to cart', 'saito-try-on' ),
			'addFailed'        => __( 'Adding to cart did not work. Try again from the product page.', 'saito-try-on' ),
			/* translators: 1: number of products added, 2: number of products requested. */
			'addPartial'       => __( 'Added to cart: %1$d of %2$d products.', 'saito-try-on' ),
			'addedOne'         => __( 'Product added to cart.', 'saito-try-on' ),
			'addedMany'        => __( 'Products added to cart.', 'saito-try-on' ),
			'fileName'         => _x( 'try-on', 'file name of the saved photo', 'saito-try-on' ),
		);
	}

	/**
	 * Register the assets of the mirror page.
	 *
	 * @param array|null $sheet Product opened first.
	 */
	private static function register_assets( $sheet ) {
		$accent = Saito_Try_On_Settings::get( 'accent' );
		$data   = array(
			'engine'  => SAITO_TRY_ON_URL . 'assets/vendor/face-mesh/',
			'catalog' => rest_url( 'saito-try-on/v1/products' ),
			'product' => $sheet,
			'strings' => self::strings(),
		);
		wp_register_style( 'saito-try-on-mirror', SAITO_TRY_ON_URL . 'assets/css/mirror.css', array(), SAITO_TRY_ON_VERSION );
		wp_add_inline_style( 'saito-try-on-mirror', sprintf( ':root{--accent:%s;--sur-accent:%s}', $accent, Saito_Try_On_Settings::contrast( $accent ) ) );
		wp_register_script( 'saito-try-on-face-mesh', SAITO_TRY_ON_URL . 'assets/vendor/face-mesh/face_mesh.js', array(), SAITO_TRY_ON_VERSION, true );
		wp_register_script( 'saito-try-on-mirror', SAITO_TRY_ON_URL . 'assets/js/mirror.js', array( 'saito-try-on-face-mesh' ), SAITO_TRY_ON_VERSION, true );
		wp_add_inline_script( 'saito-try-on-mirror', 'window.saitoTryOn = ' . wp_json_encode( $data, JSON_HEX_TAG | JSON_HEX_AMP ) . ';', 'before' );
	}

	/**
	 * Print the mirror page when it is requested.
	 */
	public static function maybe_render() {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- Public, read-only page.
		if ( ! isset( $_GET[ self::QUERY ] ) ) {
			return;
		}
		$id = isset( $_GET['item'] ) ? absint( $_GET['item'] ) : 0;
		// phpcs:enable
		foreach ( array( 'DONOTCACHEPAGE', 'DONOTMINIFY', 'DONOTROCKETOPTIMIZE' ) as $constant ) {
			if ( ! defined( $constant ) ) {
				define( $constant, true ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.VariableConstantNameFound -- Constants read by cache plugins.
			}
		}
		self::register_assets( $id ? Saito_Try_On_Products::sheet( wc_get_product( $id ) ) : null );
		status_header( 200 );
		nocache_headers();
		header( 'Content-Type: text/html; charset=utf-8' );
		header( 'X-Robots-Tag: noindex' );
		require SAITO_TRY_ON_DIR . 'includes/mirror-page.php';
		exit;
	}
}
