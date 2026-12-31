<?php
/** Every text is translated in every language, with the same %s and %d, and mirror.js only uses texts that exist. */
$root   = dirname( __DIR__ );
$failed = 0;
function fail( $m ) { global $failed; $failed = 1; echo "FAIL $m\n"; }
function entries( $file ) {
	$out = array();
	foreach ( array_slice( explode( "\n\n", trim( file_get_contents( $file ) ) ), 1 ) as $block ) {
		$get = function ( $key ) use ( $block ) {
			if ( ! preg_match( '/^' . $key . ' ((?:"(?:[^"\\\\]|\\\\.)*"\n?)+)/m', $block, $m ) ) { return ''; }
			preg_match_all( '/"((?:[^"\\\\]|\\\\.)*)"/', $m[1], $p );
			return implode( '', $p[1] );
		};
		$out[ $get( 'msgctxt' ) . '|' . $get( 'msgid' ) ] = array( $get( 'msgid' ), $get( 'msgstr' ), false !== strpos( $block, 'saito-hub/' ), (bool) preg_match( '/ URI of the plugin|Author of the plugin/', $block ) );
	}
	return $out;
}
function marks( $t ) { preg_match_all( '/%(?:\d\$)?[sd]/', $t, $m ); sort( $m[0] ); return $m[0]; }
$pot = entries( "$root/languages/saito-try-on.pot" );
foreach ( array( 'fr_FR', 'es_ES', 'ja', 'zh_CN', 'en_US' ) as $locale ) {
	$po = entries( "$root/languages/saito-try-on-$locale.po" );
	foreach ( $pot as $key => $e ) {
		if ( $e[3] || ( 'en_US' === $locale && ! $e[2] ) ) { continue; }
		if ( empty( $po[ $key ][1] ) ) { fail( "$locale : $key" ); }
		elseif ( marks( $e[0] ) !== marks( $po[ $key ][1] ) ) { fail( "$locale, %s : $key" ); }
	}
	echo "$locale : " . count( $po ) . " texts\n";
}
$js = file_get_contents( "$root/assets/js/mirror.js" );
preg_match_all( "/\bT\.(\w+)|txt\('(\w+)'/", $js, $m );
$used = array_unique( array_filter( array_merge( $m[1], $m[2] ) ) );
preg_match_all( "/^\t\t\t'(\w+)'\s+=> _/m", file_get_contents( "$root/includes/class-saito-try-on-mirror.php" ), $m );
foreach ( array_diff( $used, $m[1] ) as $k ) { fail( "mirror.js uses an unknown text: $k" ); }
foreach ( array_diff( $m[1], $used ) as $k ) { fail( "text never used: $k" ); }
echo count( $used ) . " texts in the mirror\n";
exit( $failed );
