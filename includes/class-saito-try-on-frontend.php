<?php
/**
 * Shop side: "Try it on" button and shortcode.
 *
 * @package Saito_Try_On
 */

defined( 'ABSPATH' ) || exit;

/**
 * Button that opens the mirror over the shop.
 */
final class Saito_Try_On_Frontend {

	/**
	 * Register hooks.
	 */
	public static function init() {
		add_action( 'wp_enqueue_scripts', array( __CLASS__, 'register_assets' ) );
		add_action( 'woocommerce_after_add_to_cart_form', array( __CLASS__, 'product_button' ) );
		add_shortcode( 'saito_try_on', array( __CLASS__, 'shortcode' ) );
	}

	/**
	 * Register the assets; they are only loaded where a button is printed.
	 */
	public static function register_assets() {
		$accent = Saito_Try_On_Settings::get( 'accent' );
		wp_register_style( 'saito-try-on', SAITO_TRY_ON_URL . 'assets/css/shop.css', array(), SAITO_TRY_ON_VERSION );
		wp_add_inline_style( 'saito-try-on', sprintf( ':root{--saito-try-on:%s;--saito-try-on-text:%s}', $accent, Saito_Try_On_Settings::contrast( $accent ) ) );
		wp_register_script( 'saito-try-on', SAITO_TRY_ON_URL . 'assets/js/shop.js', array( 'jquery', 'wc-add-to-cart' ), SAITO_TRY_ON_VERSION, true );
		wp_localize_script(
			'saito-try-on',
			'saitoTryOnShop',
			array(
				'mirror' => add_query_arg( Saito_Try_On_Mirror::QUERY, '1', home_url( '/' ) ),
				'cart'   => WC_AJAX::get_endpoint( 'add_to_cart' ),
				'title'  => __( 'Try-on mirror', 'saito-try-on' ),
			)
		);
	}

	/**
	 * Print the button, for one product or for the whole range (0).
	 *
	 * @param int    $id    Product ID.
	 * @param string $label Button text.
	 */
	private static function button( $id = 0, $label = '' ) {
		wp_enqueue_style( 'saito-try-on' );
		wp_enqueue_script( 'saito-try-on' );
		if ( '' === $label ) {
			$label = Saito_Try_On_Settings::get( 'label' );
		}
		if ( '' === $label ) {
			$label = __( 'Try it on', 'saito-try-on' );
		}
		?>
		<button type="button" class="saito-try-on-button" data-saito-try-on="<?php echo (int) $id; ?>" aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13.2" r="3.4"/></svg><?php echo esc_html( $label ); ?></button>
		<?php
	}

	/**
	 * Button under the add-to-cart form.
	 */
	public static function product_button() {
		global $product;
		if ( Saito_Try_On_Settings::get( 'auto' ) && $product instanceof WC_Product && Saito_Try_On_Products::sheet( $product ) ) {
			self::button( $product->get_id() );
		}
	}

	/**
	 * [saito_try_on] opens the whole range; [saito_try_on product="123" text="…"] opens one product.
	 *
	 * @param array $atts Attributes.
	 * @return string
	 */
	public static function shortcode( $atts ) {
		$atts = shortcode_atts(
			array(
				'product' => 0,
				'text'    => '',
			),
			$atts,
			'saito_try_on'
		);
		$id   = absint( $atts['product'] );
		if ( $id && ! Saito_Try_On_Products::sheet( wc_get_product( $id ) ) ) {
			return '';
		}
		ob_start();
		self::button( $id, (string) $atts['text'] );
		return trim( ob_get_clean() );
	}
}
