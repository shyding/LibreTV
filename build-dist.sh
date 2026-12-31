#!/bin/bash
# Rebuild dist bundles. Requires: tailwindcss@3, terser, clean-css-cli (npm i -D)
set -e
npx tailwindcss -c tailwind.config.js -i css/tailwind-input.css -o /tmp/tailwind.css --minify
for f in config proxy-auth customer_site ui api douban password search app pwa-register version-check index-page player; do
  npx terser js/$f.js -c -m -o /tmp/min-$f.js
done
cat /tmp/min-config.js /tmp/min-proxy-auth.js /tmp/min-customer_site.js /tmp/min-ui.js /tmp/min-api.js /tmp/min-douban.js /tmp/min-password.js /tmp/min-search.js /tmp/min-app.js /tmp/min-pwa-register.js > dist/index.min.js
cat /tmp/min-version-check.js /tmp/min-index-page.js > dist/index-tail.min.js
cat /tmp/min-config.js /tmp/min-proxy-auth.js /tmp/min-customer_site.js /tmp/min-password.js /tmp/min-ui.js /tmp/min-api.js /tmp/min-search.js /tmp/min-player.js > dist/player.min.js
cp /tmp/min-version-check.js dist/version.min.js
cat /tmp/tailwind.css css/styles.css css/index.css > /tmp/index.css
cat /tmp/tailwind.css css/styles.css css/player.css > /tmp/player.css
npx cleancss -o dist/index.min.css /tmp/index.css
npx cleancss -o dist/player.min.css /tmp/player.css
