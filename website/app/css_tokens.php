<?php

/* Breakpoint tokens for ui/css/caption-light/*.css — the ONLY place size
 * media-query values may exist. CSS source files write
 * `@media (max-width: $bp-tablet)` and the main.css route in app/App.php
 * substitutes these values before minifying. Why not :root custom
 * properties: the CSS spec does not allow var() inside @media
 * preconditions — browsers drop the whole rule. One metric: em everywhere
 * (scales with the user's browser default font size; the site never sets
 * html font-size). Never write raw px/em breakpoints in CSS source files. */

return [
	'bp-phone' => '26em',   /* 416px @ 16px browser default — small phones */
	'bp-mobile' => '40em',  /* 640px — phones / narrow layouts */
	'bp-tablet' => '48em',  /* 768px — tablets (also the pricing carousel threshold) */
	'bp-desktop' => '64em', /* 1024px — desktop */
	'bp-wide' => '72em',    /* 1152px — wide / header collapse */
];
