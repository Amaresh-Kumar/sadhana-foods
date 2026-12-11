/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "4c4c110d4ec6621288302e2d13bf7258"
  }, {
    "url": "pwa-512x512.png",
    "revision": "ba2e11f727e87a88c303e18561b73f4a"
  }, {
    "url": "pwa-192x192.png",
    "revision": "8aec089b18615ecbf61ee5ff3cd21071"
  }, {
    "url": "index.html",
    "revision": "f0e0bae15e1a6fecaf0ab0cc6735dfd3"
  }, {
    "url": "favicon.ico",
    "revision": "b31736d0f1bf29f280e210745cc1c3ee"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "4c92a04e5365c31f9ba0df2b835bc8e0"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/wok_fried_rice_1796653986986-3iR4dbFi.jpg",
    "revision": null
  }, {
    "url": "assets/tandoori_roti_plain_1796655595198-S1AFBprJ.jpg",
    "revision": null
  }, {
    "url": "assets/tandoori_roti_butter_1796655621861-DCqQZksU.jpg",
    "revision": null
  }, {
    "url": "assets/tandoori_chicken_qtr_1796655590235-Cvm9OWFY.jpg",
    "revision": null
  }, {
    "url": "assets/tandoori_chicken_platter_1796653983102-B2YhvmJD.jpg",
    "revision": null
  }, {
    "url": "assets/tandoori_chicken_full_1796655593665-CVsmDGTm.jpg",
    "revision": null
  }, {
    "url": "assets/plain_tandoori_naan_1796655624627-WsG-guCq.jpg",
    "revision": null
  }, {
    "url": "assets/index-scd9uB5p.css",
    "revision": null
  }, {
    "url": "assets/index-Dt4jo533.js",
    "revision": null
  }, {
    "url": "assets/hyderabadi_dum_biryani_1796653982545-Cp-wiYf-.jpg",
    "revision": null
  }, {
    "url": "assets/homestyle_chicken_curry_1796653984394-CEsAYNIB.jpg",
    "revision": null
  }, {
    "url": "assets/hero_biryani_feast_1796653982144-YOkccZ4F.jpg",
    "revision": null
  }, {
    "url": "assets/egg_hakka_noodles_1796655627434-V3rH-rNJ.jpg",
    "revision": null
  }, {
    "url": "assets/egg_fried_rice_1796655626348-B-X296k5.jpg",
    "revision": null
  }, {
    "url": "assets/egg_curry_handi_1796655594472-cgj21DIf.jpg",
    "revision": null
  }, {
    "url": "assets/crispy_chilli_gobi_1796653985521-C-nOzMTX.jpg",
    "revision": null
  }, {
    "url": "assets/classic_butter_naan_1796655624250-BQ8qJ0eI.jpg",
    "revision": null
  }, {
    "url": "assets/chicken_kabab_starter_1796655594391-Bfab2V4b.jpg",
    "revision": null
  }, {
    "url": "assets/chicken_hakka_noodles_1796655627387-MU4wcRUi.jpg",
    "revision": null
  }, {
    "url": "assets/ambur_chicken_biryani_1796655588890-CEKyba8f.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/vite.config_d9700513.js",
    "revision": null
  }, {
    "url": "assets/aistudio/tailwind.config_7a87dd4b.js",
    "revision": null
  }, {
    "url": "assets/aistudio/postcss.config_190c877d.js",
    "revision": null
  }, {
    "url": "assets/aistudio/index_a7e9c888.html",
    "revision": null
  }, {
    "url": "assets/aistudio/image_fe41730f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_e3e00eb9.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6bcab34d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_5463b1d1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_EC163EB0-DA36-450C-9E02-F67FE1D5913E__1bd8d425.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_DBF654C7-D54D-4700-B6D1-6850099B9F1C__3a65e3ee.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_C5CFDC52-E087-4899-9F86-E4A80B51CC2B__6b01499f.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_C48FA3D7-DC84-43E7-878A-40EC724D4129__fd4fa228.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_8F00AFE9-3D87-4E7E-B7B0-F3A505E3E67E__c3cf3884.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_85CCACCE-36D5-4D00-92C5-E7119206A032__69078a93.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_3C2FF9EB-757D-46CB-A85B-213556877B8B__28fadb59.png",
    "revision": null
  }, {
    "url": "assets/aistudio/_3492BD54-CA95-459D-B486-52969E22FA85__69ee6f89.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "4c92a04e5365c31f9ba0df2b835bc8e0"
  }, {
    "url": "favicon.ico",
    "revision": "b31736d0f1bf29f280e210745cc1c3ee"
  }, {
    "url": "pwa-192x192.png",
    "revision": "8aec089b18615ecbf61ee5ff3cd21071"
  }, {
    "url": "pwa-512x512.png",
    "revision": "ba2e11f727e87a88c303e18561b73f4a"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "4c4c110d4ec6621288302e2d13bf7258"
  }, {
    "url": "manifest.webmanifest",
    "revision": "0cc617ff98ed145d2e7e52b5635f2839"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//, /^\/sadhana-foods\.apk$/]
  }));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
