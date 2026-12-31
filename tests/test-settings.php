<?php
/** Colors and settings, without WordPress. */
define( 'ABSPATH', __DIR__ );
function sanitize_hex_color( $c ) { return preg_match( '/^#([a-f0-9]{3}){1,2}$/i', $c ) ? $c : null; }
function sanitize_text_field( $t ) { return trim( strip_tags( $t ) ); }
require dirname( __DIR__ ) . '/includes/class-saito-try-on-settings.php';
$failed = 0;
function same( $name, $expected, $got ) { global $failed; $ok = $expected === $got; $failed += $ok ? 0 : 1; echo ( $ok ? 'ok   ' : 'FAIL ' ) . $name . ( $ok ? '' : ' : ' . var_export( $got, true ) ) . "\n"; }
$s = 'Saito_Try_On_Settings';
same( 'short color', '#aabbcc', $s::hex( ' #ABC ' ) );
same( 'invalid color', '', $s::hex( 'red;}' ) );
same( 'not a string', '', $s::hex( array( '#fff' ) ) );
same( 'text on dark', '#ffffff', $s::contrast( '#2b1a1d' ) );
same( 'text on light', '#000000', $s::contrast( '#f0c8b4' ) );
same( 'empty form', array( 'auto' => false, 'label' => '', 'accent' => '#2b1a1d', 'keep_data' => false ), $s::sanitize( null ) );
same( 'full form', array( 'auto' => true, 'label' => 'Test', 'accent' => '#8c2234', 'keep_data' => true ), $s::sanitize( array( 'auto' => '1', 'label' => '<b>Test</b>', 'accent' => '#8C2234', 'keep_data' => '1' ) ) );
exit( $failed ? 1 : 0 );
