<?php
/**
 * Uninstall: remove plugin data unless the user chose to keep it.
 *
 * @package Saito_Try_On
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

// Shared settings of the Saito menu: removed only with the last Saito plugin.
require __DIR__ . '/includes/saito-hub/uninstall.php';

$saito_try_on_settings = get_option( 'saito_try_on_settings', array() );

if ( empty( $saito_try_on_settings['keep_data'] ) ) {
	delete_option( 'saito_try_on_settings' );
	foreach ( array( '_saito_try_on_type', '_saito_try_on_shimmer', '_saito_try_on_shades', '_saito_try_on_color' ) as $saito_try_on_meta_key ) {
		delete_post_meta_by_key( $saito_try_on_meta_key );
	}
}
