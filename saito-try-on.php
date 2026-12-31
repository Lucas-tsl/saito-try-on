<?php
/**
 * Plugin Name:          Saito Try-On
 * Plugin URI:           https://wordpress.org/plugins/saito-try-on/
 * Description:          Let shoppers try makeup shades on their own face, live with the camera or on a photo, then add them to the WooCommerce cart. Images never leave their device.
 * Version:              1.0.0
 * Requires at least:    6.5
 * Requires PHP:         7.4
 * Requires Plugins:     woocommerce
 * Author:               Troteseil Lucas
 * Author URI:           https://profiles.wordpress.org/lucastsl/
 * License:              GPLv3 or later
 * License URI:          https://www.gnu.org/licenses/gpl-3.0.html
 * Text Domain:          saito-try-on
 * Domain Path:          /languages
 * WC requires at least: 8.0
 * WC tested up to:      11.4
 *
 * @package Saito_Try_On
 */

defined( 'ABSPATH' ) || exit;

define( 'SAITO_TRY_ON_VERSION', '1.0.0' );
define( 'SAITO_TRY_ON_FILE', __FILE__ );
define( 'SAITO_TRY_ON_DIR', plugin_dir_path( __FILE__ ) );
define( 'SAITO_TRY_ON_URL', plugin_dir_url( __FILE__ ) );

// Shared "Saito" menu of the Saito plugins (see includes/saito-hub/hub.php).
require_once SAITO_TRY_ON_DIR . 'includes/saito-hub/load.php';
add_filter( 'saito_hub_plugins', 'saito_try_on_register_in_saito_hub' );

/**
 * Declare the plugin to the Saito menu (dashboard, documentation).
 *
 * @param array $plugins Active Saito plugins.
 * @return array
 */
function saito_try_on_register_in_saito_hub( $plugins ) {
	$plugins['try-on'] = array(
		'name'         => 'Saito Try-On',
		'description'  => __( 'Makeup try-on for WooCommerce, live with the camera or on a photo.', 'saito-try-on' ),
		'github'       => 'https://github.com/Lucas-tsl/saito-try-on',
		'version'      => SAITO_TRY_ON_VERSION,
		'settings_url' => admin_url( 'admin.php?page=saito-try-on' ),
		'menu_slugs'   => array( 'saito-try-on' ),
	);
	return $plugins;
}

require_once SAITO_TRY_ON_DIR . 'includes/class-saito-try-on-settings.php';
require_once SAITO_TRY_ON_DIR . 'includes/class-saito-try-on-products.php';
require_once SAITO_TRY_ON_DIR . 'includes/class-saito-try-on-mirror.php';
require_once SAITO_TRY_ON_DIR . 'includes/class-saito-try-on-frontend.php';
require_once SAITO_TRY_ON_DIR . 'includes/class-saito-try-on-admin.php';

/**
 * Declare compatibility with WooCommerce features (the plugin never touches orders or checkout).
 */
add_action(
	'before_woocommerce_init',
	function () {
		if ( class_exists( '\Automattic\WooCommerce\Utilities\FeaturesUtil' ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', __FILE__, true );
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'cart_checkout_blocks', __FILE__, true );
		}
	}
);

add_action( 'init', 'saito_try_on_load_translations', 0 );
/**
 * Load the bundled translations (translate.wordpress.org language packs take precedence).
 *
 * Regional variants without their own file (fr_CA, es_MX, en_GB…) use the bundled one of the same language.
 */
function saito_try_on_load_translations() {
	$locale  = determine_locale();
	$bundled = array(
		'en' => 'en_US',
		'es' => 'es_ES',
		'fr' => 'fr_FR',
	);
	$lang    = strtok( $locale, '_' );
	$own     = is_readable( WP_LANG_DIR . '/plugins/saito-try-on-' . $locale . '.mo' ) || is_readable( SAITO_TRY_ON_DIR . 'languages/saito-try-on-' . $locale . '.mo' );
	if ( ! $own && isset( $bundled[ $lang ] ) ) {
		load_textdomain( 'saito-try-on', SAITO_TRY_ON_DIR . 'languages/saito-try-on-' . $bundled[ $lang ] . '.mo', $locale );
		return;
	}
	load_plugin_textdomain( 'saito-try-on', false, dirname( plugin_basename( SAITO_TRY_ON_FILE ) ) . '/languages' ); // phpcs:ignore PluginCheck.CodeAnalysis.DiscouragedFunctions.load_plugin_textdomainFound -- Bundled translations until the language packs exist.
}

/**
 * Boot once all plugins are loaded, only when WooCommerce is active.
 */
add_action(
	'plugins_loaded',
	function () {
		if ( ! class_exists( 'WooCommerce' ) ) {
			add_action( 'admin_notices', 'saito_try_on_missing_wc_notice' );
			return;
		}

		Saito_Try_On_Mirror::init();
		Saito_Try_On_Frontend::init();

		if ( is_admin() ) {
			Saito_Try_On_Admin::init();
		}
	}
);

/**
 * Admin notice shown when WooCommerce is not active.
 */
function saito_try_on_missing_wc_notice() {
	if ( ! current_user_can( 'activate_plugins' ) ) {
		return;
	}
	echo '<div class="notice notice-warning"><p>';
	echo esc_html__( 'Saito Try-On requires WooCommerce to be installed and active.', 'saito-try-on' );
	echo '</p></div>';
}
