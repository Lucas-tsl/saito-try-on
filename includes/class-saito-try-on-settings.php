<?php
/**
 * Settings of the plugin, and color helpers.
 *
 * @package Saito_Try_On
 */

defined( 'ABSPATH' ) || exit;

/**
 * One option, with defaults.
 */
final class Saito_Try_On_Settings {

	const OPTION = 'saito_try_on_settings';
	const ACCENT = '#2b1a1d';

	/**
	 * Default settings.
	 *
	 * @return array
	 */
	public static function defaults() {
		return array(
			'auto'      => true,
			'label'     => '',
			'accent'    => self::ACCENT,
			'keep_data' => false,
		);
	}

	/**
	 * One setting.
	 *
	 * @param string $key Setting name.
	 * @return mixed
	 */
	public static function get( $key ) {
		$saved = get_option( self::OPTION, array() );
		$all   = array_merge( self::defaults(), is_array( $saved ) ? $saved : array() );
		return $all[ $key ];
	}

	/**
	 * Sanitize the settings form.
	 *
	 * @param mixed $input Raw input.
	 * @return array
	 */
	public static function sanitize( $input ) {
		$input  = is_array( $input ) ? $input : array();
		$accent = self::hex( isset( $input['accent'] ) ? $input['accent'] : '' );
		return array(
			'auto'      => ! empty( $input['auto'] ),
			'label'     => isset( $input['label'] ) ? sanitize_text_field( $input['label'] ) : '',
			'accent'    => $accent ? $accent : self::ACCENT,
			'keep_data' => ! empty( $input['keep_data'] ),
		);
	}

	/**
	 * Color as #rrggbb, or an empty string.
	 *
	 * @param mixed $color Raw color.
	 * @return string
	 */
	public static function hex( $color ) {
		$color = sanitize_hex_color( is_string( $color ) ? trim( $color ) : '' );
		if ( ! $color ) {
			return '';
		}
		return strtolower( 4 === strlen( $color ) ? '#' . $color[1] . $color[1] . $color[2] . $color[2] . $color[3] . $color[3] : $color );
	}

	/**
	 * Black or white, whichever reads best on a color.
	 *
	 * @param string $hex Color as #rrggbb.
	 * @return string
	 */
	public static function contrast( $hex ) {
		$luminance = 0;
		foreach ( array( 0.2126, 0.7152, 0.0722 ) as $i => $weight ) {
			$c          = hexdec( substr( $hex, 1 + 2 * $i, 2 ) ) / 255;
			$luminance += $weight * ( $c <= 0.04045 ? $c / 12.92 : pow( ( $c + 0.055 ) / 1.055, 2.4 ) );
		}
		return $luminance > 0.179 ? '#000000' : '#ffffff';
	}
}
