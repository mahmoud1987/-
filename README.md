# Scientific & Engineering Calculator
A bilingual Arabic/English, responsive, dark navy/gold calculator with an OLED-style display. No external JavaScript or server dependencies.

## Run
Open index.html for the offline calculator UI, or serve this directory over HTTPS for PWA installation. On GitHub Pages, use the main branch and root directory. The manifest, icons and service worker use relative URLs to work under the repository subpath.

## Features
- Real-valued expression parser with operator precedence, DEG/RAD, trig and inverse/hyperbolic trig, logs, roots, powers, factorial, percent, constants and history.
- Dedicated graph lab with 12 editable 2D examples, up to 6 simultaneous editable curves, live a/b/c parameter controls, point inspection, pan/zoom and PNG export; 6 editable 3D surface examples with rotation and zoom. All trigonometric graph inputs use radians. 3D height is rescaled for visibility, with the sampled z range displayed.
- Matrix addition/subtraction/multiplication, determinant, inverse and transpose (up to 8×8).
- Linear and quadratic equations, including complex quadratic roots; square linear systems using an augmented matrix.
- Numerical derivative and definite integral; complex arithmetic, descriptive statistics, unit conversions.
- Local processing and offline PWA cache after the first successful HTTPS load. No account or external data service.

Numerical approximations use JavaScript floating point. This is not a symbolic CAS, and is not a certified engineering or safety calculator. Independently verify critical results, especially singular/discontinuous functions, narrow peaks that numerical integration may miss, poorly conditioned matrices and high-magnitude values. The derivative warns when persistent one-sided slope disagreement makes the estimate unreliable.
