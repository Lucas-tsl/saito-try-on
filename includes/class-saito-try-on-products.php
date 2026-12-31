<?php
/**
 * What the mirror needs to know about a product: where it goes, its photo, its price and its shades.
 *
 * Stored on the product: _saito_try_on_type, _saito_try_on_shimmer, _saito_try_on_shades (products without variations).
 * Stored on the variation: _saito_try_on_color.
 *
 * @package Saito_Try_On
 */

defined( 'ABSPATH' ) || exit;

/**
 * Product data for the mirror.
 */
final class Saito_Try_On_Products {

	const META_TYPE    = '_saito_try_on_type';
	const META_SHIMMER = '_saito_try_on_shimmer';
	const META_SHADES  = '_saito_try_on_shades';
	const META_COLOR   = '_saito_try_on_color';

	/**
	 * Makeup types the mirror can draw. The last three values are internal keys of assets/js/mirror.js.
	 *
	 * @return array key => array( name, area, finish, tab ).
	 */
	public static function types() {
		return array(
			'lips-matte'  => array( __( 'Matte lipstick', 'saito-try-on' ), 'levres', 'mat', 'levres' ),
			'lips-satin'  => array( __( 'Satin lipstick', 'saito-try-on' ), 'levres', 'satin', 'levres' ),
			'lips-gloss'  => array( __( 'Lip gloss', 'saito-try-on' ), 'levres', 'gloss', 'levres' ),
			'lips-oil'    => array( __( 'Tinted lip oil', 'saito-try-on' ), 'levres', 'huile', 'levres' ),
			'lips-balm'   => array( __( 'Tinted lip balm', 'saito-try-on' ), 'levres', 'baume', 'levres' ),
			'lip-liner'   => array( __( 'Lip liner', 'saito-try-on' ), 'contour', 'contour', 'levres' ),
			'eyeshadow'   => array( __( 'Eyeshadow', 'saito-try-on' ), 'fards', 'poudre', 'yeux' ),
			'eyeliner'    => array( __( 'Eyeliner or eye pencil', 'saito-try-on' ), 'liner', 'liner', 'yeux' ),
			'blush'       => array( __( 'Blush', 'saito-try-on' ), 'blush', 'blush', 'teint' ),
			'bronzer'     => array( __( 'Bronzer', 'saito-try-on' ), 'bronzer', 'bronzer', 'teint' ),
			'highlighter' => array( __( 'Highlighter', 'saito-try-on' ), 'enlumineur', 'enlumineur', 'teint' ),
		);
	}

	/**
	 * Color already given to the attribute value (Saito Swatches, WooCommerce or another swatches plugin).
	 *
	 * @param WC_Product_Variation $variation Variation.
	 * @return string
	 */
	public static function attribute_color( WC_Product_Variation $variation ) {
		$keys = (array) apply_filters( 'saito_try_on_color_meta_keys', array( 'saito_swatches_color', 'color', 'product_attribute_color', 'cfvsw_color' ) );
		foreach ( $variation->get_attributes() as $taxonomy => $slug ) {
			$term = $slug && taxonomy_exists( $taxonomy ) ? get_term_by( 'slug', $slug, $taxonomy ) : false;
			if ( ! $term ) {
				continue;
			}
			foreach ( $keys as $key ) {
				$hex = Saito_Try_On_Settings::hex( get_term_meta( $term->term_id, $key, true ) );
				if ( $hex ) {
					return $hex;
				}
			}
		}
		return '';
	}

	/**
	 * Plain text from HTML.
	 *
	 * @param mixed $html HTML.
	 * @return string
	 */
	private static function text( $html ) {
		return trim( html_entity_decode( wp_strip_all_tags( (string) $html ), ENT_QUOTES, 'UTF-8' ) );
	}

	/**
	 * Price to pay, without the regular price of a sale.
	 *
	 * @param WC_Product $product Product.
	 * @return string
	 */
	private static function price( WC_Product $product ) {
		return '' === $product->get_price() ? '' : self::text( wc_price( wc_get_price_to_display( $product ) ) );
	}

	/**
	 * Image URL, or an empty string.
	 *
	 * @param int    $id   Attachment ID.
	 * @param string $size Image size.
	 * @return string
	 */
	public static function image( $id, $size = 'woocommerce_thumbnail' ) {
		$url = $id ? wp_get_attachment_image_url( $id, $size ) : '';
		return $url ? $url : '';
	}

	/**
	 * Shades to try: one per colored variation, or the list typed in the product.
	 *
	 * @param WC_Product $product Product.
	 * @return array
	 */
	private static function shades( WC_Product $product ) {
		$shades = array();
		if ( $product->is_type( 'variable' ) ) {
			foreach ( $product->get_children() as $id ) {
				$variation = wc_get_product( $id );
				if ( ! $variation instanceof WC_Product_Variation || 'publish' !== $variation->get_status() || ! $variation->variation_is_visible() ) {
					continue;
				}
				$own = Saito_Try_On_Settings::hex( $variation->get_meta( self::META_COLOR ) );
				$hex = $own ? $own : self::attribute_color( $variation );
				if ( ! $hex ) {
					continue;
				}
				// An "any size" variation is chosen on the product page: the cart would refuse it.
				$complete = ! in_array( '', $variation->get_variation_attributes(), true );
				$name     = self::text( wc_get_formatted_variation( $variation, true, false ) );
				$shades[] = array(
					'id'     => $id,
					'nom'    => $name ? $name : self::text( $variation->get_name() ),
					'hex'    => $hex,
					'image'  => self::image( $variation->get_image_id( 'edit' ) ),
					'grande' => self::image( $variation->get_image_id( 'edit' ), 'woocommerce_single' ),
					'prix'   => self::price( $variation ),
					'stock'  => $variation->is_in_stock(),
					'achat'  => $complete && $variation->is_purchasable() && $variation->is_in_stock(),
				);
			}
			return $shades;
		}
		foreach ( (array) $product->get_meta( self::META_SHADES ) as $shade ) {
			$hex = is_array( $shade ) && isset( $shade['hex'] ) ? Saito_Try_On_Settings::hex( $shade['hex'] ) : '';
			if ( $hex ) {
				$shades[] = array(
					'id'     => $product->get_id(),
					'nom'    => empty( $shade['name'] ) ? self::text( $product->get_name() ) : $shade['name'],
					'hex'    => $hex,
					'image'  => '',
					'grande' => '',
					'prix'   => self::price( $product ),
					'stock'  => $product->is_in_stock(),
					'achat'  => $product->is_type( 'simple' ) && $product->is_purchasable() && $product->is_in_stock(),
				);
			}
		}
		return $shades;
	}

	/**
	 * Product sheet for the mirror, or null when the product cannot be tried on.
	 *
	 * @param mixed $product Product.
	 * @return array|null
	 */
	public static function sheet( $product ) {
		if ( ! $product instanceof WC_Product || 'publish' !== $product->get_status() || post_password_required( $product->get_id() ) ) {
			return null;
		}
		$types  = self::types();
		$key    = $product->get_meta( self::META_TYPE );
		$shades = isset( $types[ $key ] ) ? self::shades( $product ) : array();
		if ( ! $shades ) {
			return null;
		}
		$image = self::image( $product->get_image_id() );
		$large = self::image( $product->get_image_id(), 'woocommerce_single' );
		$sheet = array(
			'id'       => $product->get_id(),
			'nom'      => self::text( $product->get_name() ),
			'type'     => $types[ $key ][0],
			'pose'     => $types[ $key ][1],
			'fini'     => $types[ $key ][2],
			'onglet'   => $types[ $key ][3],
			'paillete' => 'yes' === $product->get_meta( self::META_SHIMMER ),
			'url'      => $product->get_permalink(),
			'image'    => $image ? $image : wc_placeholder_img_src( 'woocommerce_thumbnail' ),
			'grande'   => $large ? $large : wc_placeholder_img_src( 'woocommerce_single' ),
			'teintes'  => $shades,
		);
		return apply_filters( 'saito_try_on_product', $sheet, $product );
	}

	/**
	 * Every product to try on that is visible in the shop.
	 *
	 * @return array
	 */
	public static function catalog() {
		$ids    = get_posts(
			array(
				'post_type'        => 'product',
				'post_status'      => 'publish',
				'posts_per_page'   => (int) apply_filters( 'saito_try_on_limit', 60 ),
				'orderby'          => array(
					'menu_order' => 'ASC',
					'title'      => 'ASC',
				),
				'fields'           => 'ids',
				'suppress_filters' => false, // Multilingual plugins keep only the products of the current language.
				'meta_query'       => array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- Bounded list of configured products.
					array(
						'key'     => self::META_TYPE,
						'value'   => array_keys( self::types() ),
						'compare' => 'IN',
					),
				),
			)
		);
		$sheets = array();
		foreach ( $ids as $id ) {
			$product = wc_get_product( $id );
			$sheet   = $product && $product->is_visible() ? self::sheet( $product ) : null;
			if ( $sheet ) {
				$sheets[] = $sheet;
			}
		}
		return $sheets;
	}
}
