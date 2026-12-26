# Sevkiyat haritası

- `iller.json`: il sınırları. Kaynak: [turkey-map-react](https://www.npmjs.com/package/turkey-map-react) 2.4.18 (MIT, © 2020 Erdi Gökçe); sadeleştirildi.
- `kaynak-3d.js`: 3B haritanın kaynağı. Sitede kullanılan derlenmiş dosya kökteki `harita-3d.js`.
- Teslimat süreleri ve mesafeler `data.py` içinden gelir; değişince yalnızca `python3 build.py` yeterlidir.

Yalnızca `kaynak-3d.js` değişirse yeniden derleyin (Three.js 0.188, MIT):

    npm i --no-save three@0.188 esbuild
    npx esbuild harita/kaynak-3d.js --bundle --minify --format=esm --target=es2020 --legal-comments=inline --outfile=harita-3d.js
