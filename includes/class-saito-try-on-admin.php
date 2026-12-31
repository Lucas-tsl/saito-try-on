<?php
/**
 * Admin: "Saito Try-On" tab of products, color of variations, Saito → Try-On page.
 *
 * @package Saito_Try_On
 */

defined( 'ABSPATH' ) || exit;

/**
 * Admin screens.
 */
final class Saito_Try_On_Admin {

	const PAGE = 'saito-try-on';

	/**
	 * Register hooks.
	 */
	public static function init() {
		add_action( 'admin_enqueue_scripts', array( __CLASS__, 'enqueue_assets' ) );
		add_filter( 'woocommerce_product_data_tabs', array( __CLASS__, 'add_tab' ) );
		add_action( 'woocommerce_product_data_panels', array( __CLASS__, 'render_panel' ) );
		add_action( 'woocommerce_admin_process_product_object', array( __CLASS__, 'save_product' ) );
		add_action( 'woocommerce_product_after_variable_attributes', array( __CLASS__, 'render_variation' ), 10, 3 );
		add_action( 'woocommerce_admin_process_variation_object', array( __CLASS__, 'save_variation' ), 10, 2 );
		add_action( 'admin_menu', array( __CLASS__, 'add_page' ) );
		add_action( 'admin_init', array( __CLASS__, 'register_settings' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( SAITO_TRY_ON_FILE ), array( __CLASS__, 'action_links' ) );
	}

	/**
	 * Assets of the product screen and of the settings page.
	 *
	 * @param string $hook Current screen.
	 */
	public static function enqueue_assets( $hook ) {
		$screen = get_current_screen();
		if ( ( $screen && 'product' === $screen->id ) || false !== strpos( $hook, '_page_' . self::PAGE ) ) {
			wp_enqueue_script( 'saito-try-on-admin', SAITO_TRY_ON_URL . 'assets/js/admin.js', array( 'jquery' ), SAITO_TRY_ON_VERSION, true );
			wp_enqueue_style( 'saito-try-on-admin', SAITO_TRY_ON_URL . 'assets/css/admin.css', array(), SAITO_TRY_ON_VERSION );
		}
	}

	/**
	 * Tab of the product data box.
	 *
	 * @param array $tabs Tabs.
	 * @return array
	 */
	public static function add_tab( $tabs ) {
		$tabs['saito_try_on'] = array(
			'label'    => 'Saito Try-On',
			'target'   => 'saito_try_on_panel',
			'class'    => array( 'show_if_simple', 'show_if_variable' ),
			'priority' => 65,
		);
		return $tabs;
	}

	/**
	 * One shade: color, name, remove button.
	 *
	 * @param string $hex  Color.
	 * @param string $name Name.
	 */
	private static function shade_row( $hex = '#c4506a', $name = '' ) {
		?>
		<div class="saito-try-on-row"><input type="color" name="saito_try_on_hex[]" value="<?php echo esc_attr( $hex ); ?>" aria-label="<?php esc_attr_e( 'Shade color', 'saito-try-on' ); ?>"><input type="text" name="saito_try_on_name[]" value="<?php echo esc_attr( $name ); ?>" placeholder="<?php esc_attr_e( 'Shade name', 'saito-try-on' ); ?>" aria-label="<?php esc_attr_e( 'Shade name', 'saito-try-on' ); ?>"><button type="button" class="button-link saito-try-on-remove"><?php esc_html_e( 'Remove', 'saito-try-on' ); ?></button></div>
		<?php
	}

	/**
	 * Panel of the product data box.
	 */
	public static function render_panel() {
		global $product_object;
		$options = array( '' => __( 'This product cannot be tried on', 'saito-try-on' ) );
		foreach ( Saito_Try_On_Products::types() as $key => $type ) {
			$options[ $key ] = $type[0];
		}
		?>
		<div id="saito_try_on_panel" class="panel woocommerce_options_panel hidden">
			<div class="options_group">
				<?php
				woocommerce_wp_select(
					array(
						'id'          => Saito_Try_On_Products::META_TYPE,
						'label'       => __( 'Makeup type', 'saito-try-on' ),
						'options'     => $options,
						'value'       => $product_object->get_meta( Saito_Try_On_Products::META_TYPE ),
						'description' => __( 'Decides where the color goes on the face, and with which finish.', 'saito-try-on' ),
						'desc_tip'    => true,
					)
				);
				woocommerce_wp_checkbox(
					array(
						'id'          => Saito_Try_On_Products::META_SHIMMER,
						'label'       => __( 'Glittery or pearly', 'saito-try-on' ),
						'value'       => $product_object->get_meta( Saito_Try_On_Products::META_SHIMMER ),
						'description' => __( 'Adds shimmer to eyeshadows and eyeliners.', 'saito-try-on' ),
					)
				);
				?>
			</div>
			<div class="options_group show_if_variable">
				<p class="saito-try-on-help"><?php esc_html_e( 'Each variation is a shade. Set its color in the Variations tab, “Shade color” field. If the attribute value already has a color (Saito Swatches or other swatches), it is used automatically.', 'saito-try-on' ); ?></p>
			</div>
			<div class="options_group show_if_simple">
				<p class="saito-try-on-help"><?php esc_html_e( 'Shades of the product: one for a lipstick, several for a palette. Tip: the eyedropper of the color picker can take the shade from the photo.', 'saito-try-on' ); ?></p>
				<div id="saito_try_on_shades">
					<?php
					foreach ( (array) $product_object->get_meta( Saito_Try_On_Products::META_SHADES ) as $shade ) {
						if ( is_array( $shade ) && ! empty( $shade['hex'] ) && Saito_Try_On_Settings::hex( $shade['hex'] ) ) {
							self::shade_row( $shade['hex'], isset( $shade['name'] ) ? $shade['name'] : '' );
						}
					}
					?>
				</div>
				<p class="saito-try-on-help"><button type="button" class="button" id="saito_try_on_add"><?php esc_html_e( 'Add a shade', 'saito-try-on' ); ?></button></p>
				<template id="saito_try_on_template"><?php self::shade_row(); ?></template>
			</div>
		</div>
		<?php
	}

	/**
	 * Save the product. WooCommerce checks the nonce and the capability before this action.
	 *
	 * @param WC_Product $product Product.
	 */
	public static function save_product( WC_Product $product ) {
		// phpcs:disable WordPress.Security.NonceVerification.Missing -- Checked by WooCommerce (woocommerce_meta_nonce).
		if ( ! isset( $_POST['_saito_try_on_type'] ) ) {
			return;
		}
		$type  = sanitize_key( wp_unslash( $_POST['_saito_try_on_type'] ) );
		$types = Saito_Try_On_Products::types();
		if ( isset( $types[ $type ] ) ) {
			$product->update_meta_data( Saito_Try_On_Products::META_TYPE, $type );
		} else {
			$product->delete_meta_data( Saito_Try_On_Products::META_TYPE );
		}
		$product->update_meta_data( Saito_Try_On_Products::META_SHIMMER, isset( $_POST['_saito_try_on_shimmer'] ) ? 'yes' : 'no' );

		$names  = isset( $_POST['saito_try_on_name'] ) ? array_map( 'sanitize_text_field', wp_unslash( (array) $_POST['saito_try_on_name'] ) ) : array();
		$colors = isset( $_POST['saito_try_on_hex'] ) ? array_map( 'sanitize_text_field', wp_unslash( (array) $_POST['saito_try_on_hex'] ) ) : array();
		// phpcs:enable
		$shades = array();
		foreach ( $colors as $i => $color ) {
			$hex = Saito_Try_On_Settings::hex( $color );
			if ( $hex ) {
				$shades[] = array(
					'hex'  => $hex,
					'name' => isset( $names[ $i ] ) ? $names[ $i ] : '',
				);
			}
		}
		$product->update_meta_data( Saito_Try_On_Products::META_SHADES, $shades );
	}

	/**
	 * Color field of a variation.
	 *
	 * @param int     $i    Position.
	 * @param array   $data Variation data.
	 * @param WP_Post $post Variation post.
	 */
	public static function render_variation( $i, $data, $post ) {
		$variation = wc_get_product( $post->ID );
		if ( ! $variation instanceof WC_Product_Variation ) {
			return;
		}
		$own       = Saito_Try_On_Settings::hex( $variation->get_meta( Saito_Try_On_Products::META_COLOR ) );
		$inherited = Saito_Try_On_Products::attribute_color( $variation );
		$shown     = $own ? $own : ( $inherited ? $inherited : '#c4506a' );
		/* translators: %s: color of the attribute value. */
		$hint = $inherited ? sprintf( __( '%s, from the attribute', 'saito-try-on' ), $inherited ) : __( 'None: this shade cannot be tried on', 'saito-try-on' );
		$id   = 'saito_try_on_color_' . (int) $i;
		?>
		<div class="form-row form-row-full saito-try-on-variation">
			<label for="<?php echo esc_attr( $id ); ?>"><?php esc_html_e( 'Shade color (Saito Try-On)', 'saito-try-on' ); ?></label>
			<span class="saito-try-on-row"><input type="text" id="<?php echo esc_attr( $id ); ?>" name="saito_try_on_color[<?php echo (int) $i; ?>]" value="<?php echo esc_attr( $own ); ?>" placeholder="<?php echo esc_attr( $hint ); ?>" maxlength="7"><input type="color" value="<?php echo esc_attr( $shown ); ?>" aria-label="<?php esc_attr_e( 'Pick the color', 'saito-try-on' ); ?>"></span>
		</div>
		<?php
	}

	/**
	 * Save a variation. WooCommerce checks the nonce and the capability before this action.
	 *
	 * @param WC_Product_Variation $variation Variation.
	 * @param int                  $i         Position.
	 */
	public static function save_variation( WC_Product_Variation $variation, $i ) {
		// phpcs:disable WordPress.Security.NonceVerification.Missing -- Checked by WooCommerce.
		if ( isset( $_POST['saito_try_on_color'][ $i ] ) ) {
			$variation->update_meta_data( Saito_Try_On_Products::META_COLOR, Saito_Try_On_Settings::hex( sanitize_text_field( wp_unslash( $_POST['saito_try_on_color'][ $i ] ) ) ) );
		}
		// phpcs:enable
	}

	/**
	 * Saito → Try-On.
	 */
	public static function add_page() {
		add_submenu_page( saito_hub_menu_slug(), 'Saito Try-On', __( 'Try-On', 'saito-try-on' ), 'manage_options', self::PAGE, array( __CLASS__, 'render_page' ) );
	}

	/**
	 * Settings API.
	 */
	public static function register_settings() {
		register_setting(
			'saito_try_on',
			Saito_Try_On_Settings::OPTION,
			array(
				'type'              => 'array',
				'sanitize_callback' => array( 'Saito_Try_On_Settings', 'sanitize' ),
				'default'           => Saito_Try_On_Settings::defaults(),
			)
		);
	}

	/**
	 * Settings page.
	 */
	public static function render_page() {
		$name = Saito_Try_On_Settings::OPTION;
		?>
		<div class="wrap saito-try-on-settings">
			<div class="saito-try-on-head">
				<img src="<?php echo esc_url( SAITO_TRY_ON_URL . 'includes/saito-hub/assets/logo.png' ); ?>" alt="" width="40" height="40">
				<h1>Saito Try-On</h1>
			</div>
			<?php settings_errors(); ?>
			<div class="saito-try-on-card">
				<h2><?php esc_html_e( 'First steps', 'saito-try-on' ); ?></h2>
				<ol>
					<li><?php esc_html_e( 'Open a product, Saito Try-On tab, and choose its makeup type.', 'saito-try-on' ); ?></li>
					<li><?php esc_html_e( 'Set the color of each shade: on each variation, or in the same tab for a simple product.', 'saito-try-on' ); ?></li>
					<li><?php esc_html_e( 'Open the product page and press the try-on button. The camera needs a site in HTTPS.', 'saito-try-on' ); ?></li>
				</ol>
				<p><a class="button" href="<?php echo esc_url( admin_url( 'edit.php?post_type=product' ) ); ?>"><?php esc_html_e( 'See the products', 'saito-try-on' ); ?></a></p>
			</div>
			<form method="post" action="options.php" class="saito-try-on-card">
				<?php settings_fields( 'saito_try_on' ); ?>
				<h2><?php esc_html_e( 'Button', 'saito-try-on' ); ?></h2>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><?php esc_html_e( 'Product pages', 'saito-try-on' ); ?></th>
						<td><label><input type="checkbox" name="<?php echo esc_attr( $name ); ?>[auto]" value="1" <?php checked( Saito_Try_On_Settings::get( 'auto' ) ); ?>> <?php esc_html_e( 'Show the button under “Add to cart”', 'saito-try-on' ); ?></label></td>
					</tr>
					<tr>
						<th scope="row"><label for="saito-try-on-label"><?php esc_html_e( 'Button text', 'saito-try-on' ); ?></label></th>
						<td><input type="text" class="regular-text" id="saito-try-on-label" name="<?php echo esc_attr( $name ); ?>[label]" value="<?php echo esc_attr( Saito_Try_On_Settings::get( 'label' ) ); ?>" placeholder="<?php esc_attr_e( 'Try it on', 'saito-try-on' ); ?>">
						<p class="description"><?php esc_html_e( 'Leave empty to follow the language of the site.', 'saito-try-on' ); ?></p></td>
					</tr>
					<tr>
						<th scope="row"><label for="saito-try-on-accent"><?php esc_html_e( 'Button color', 'saito-try-on' ); ?></label></th>
						<td><input type="color" id="saito-try-on-accent" name="<?php echo esc_attr( $name ); ?>[accent]" value="<?php echo esc_attr( Saito_Try_On_Settings::get( 'accent' ) ); ?>">
						<p class="description"><?php esc_html_e( 'Also used in the mirror. The text turns black or white to stay readable.', 'saito-try-on' ); ?></p></td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'Shortcodes', 'saito-try-on' ); ?></th>
						<td><p><code>[saito_try_on]</code> <?php esc_html_e( 'opens the whole range, from any page.', 'saito-try-on' ); ?></p>
						<p><code>[saito_try_on product="123" text="…"]</code> <?php esc_html_e( 'opens one product, with your own text.', 'saito-try-on' ); ?></p></td>
					</tr>
					<tr>
						<th scope="row"><?php esc_html_e( 'Data', 'saito-try-on' ); ?></th>
						<td><label><input type="checkbox" name="<?php echo esc_attr( $name ); ?>[keep_data]" value="1" <?php checked( Saito_Try_On_Settings::get( 'keep_data' ) ); ?>> <?php esc_html_e( 'Keep settings and shades when deleting the plugin', 'saito-try-on' ); ?></label></td>
					</tr>
				</table>
				<?php submit_button(); ?>
			</form>
		</div>
		<?php
	}

	/**
	 * "Settings" link of the Plugins screen.
	 *
	 * @param array $links Links.
	 * @return array
	 */
	public static function action_links( $links ) {
		array_unshift( $links, sprintf( '<a href="%s">%s</a>', esc_url( admin_url( 'admin.php?page=' . self::PAGE ) ), esc_html__( 'Settings', 'saito-try-on' ) ) );
		return $links;
	}
}
