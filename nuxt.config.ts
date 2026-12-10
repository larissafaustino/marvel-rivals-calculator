import type { SitemapUrlInput } from '@nuxtjs/sitemap';
import { HERO_LIST } from './app/assets/data/heroes';
import config from './app/composables/config'
import { ACHIEVEMENT_CATEGORIES } from './app/assets/data/achievements/achievements';
import type { Plugin } from 'vite';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Path the site is served from. Defaults to the domain root ("/"); set
 * NUXT_APP_BASE_URL (e.g. "/marvel-rivals-calculator/") to serve it from a
 * sub-folder, like a GitHub Pages project site.
 */
const BASE_URL = `/${(process.env.NUXT_APP_BASE_URL ?? '').replace(/^\/+|\/+$/g, '')}/`.replace(/\/+/g, '/');

/**
 * The app references public files with root-relative paths ('/img/...') all over
 * components and data files. When the site lives in a sub-folder, this rewrites
 * those string literals at build time so they point inside the base path.
 *
 * Static template attributes (`src="/img/..."`) become bindings, otherwise Vue
 * would compile them into imports. CSS `url(/img/...)` is left alone: Vite
 * already resolves those as public files and makes them relative.
 */
function publicPathsWithBase(): Plugin {
    const pattern = /(['"`(]\s*)\/img\//g;
    const staticAttribute = /(^|[\s<])(src|href|poster)="\/img\/([^"']*)"/g;

    function rewrite(code: string, isVue = false) {
        if (isVue)
            code = code.replace(staticAttribute, (_, before: string, attr: string, path: string) =>
                `${before}:${attr}="'${BASE_URL}img/${path}'"`);

        return code.replace(pattern, `$1${BASE_URL}img/`);
    }

    return {
        name: 'public-paths-with-base',
        enforce: 'pre',
        transform(code, id) {
            if (BASE_URL === '/' || id.includes('node_modules') || !/[\\/]app[\\/]/.test(id))
                return null;
            // only original source files: modules with a query (e.g. "x.vue?vue&type=script")
            // are generated from the already transformed .vue file
            if (id.includes('?') || !/\.(vue|ts|js)$/.test(id) || !code.includes('/img/'))
                return null;

            if (!id.endsWith('.vue'))
                return { code: rewrite(code), map: null };

            // skip <style> blocks of single file components
            const parts = code.split(/(<style[\s\S]*?<\/style>)/);
            return {
                code: parts.map(part => part.startsWith('<style') ? part : rewrite(part, true)).join(''),
                map: null,
            };
        },
    };
}

const HERO_PAGE_SUBPAGES = [
    'customize', 'estimates', 'planner', 'achievements', 'costumes'
];

const prerenderableHeroPages = Object.fromEntries(
    HERO_LIST.map(h =>[
            [
                `/heroes/${h.id}`,
                { ssr: true }
            ],
            ...HERO_PAGE_SUBPAGES.map(subpage => [
                `/heroes/${h.id}/${subpage}`,
                { ssr: true }
            ])
        ]
    ).flatMap(r => r)
);


// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
    compatibilityDate: '2026-03-03',
    devtools: { enabled: false },

    routeRules: {
        '/heroes': { ssr: true },
        '/heroes/new': { ssr: false },
        '/heroes/**': { ssr: false },
        ...prerenderableHeroPages,

        '/achievements': { ssr: true },
        ...(Object.fromEntries(
            ACHIEVEMENT_CATEGORIES.map(c => [`/achievements/${c.id}`, { ssr: true }]))
        ),

        '/costumes': { ssr: true },
        '/costumes/collections': { ssr: false },
        '/profile': { ssr: true },
        '/profile/**': { ssr: true },
        '/profile/share': { ssr: false },

        '/group': { ssr: false },
        '/group/**': { ssr: false },
        '/download': { ssr: false },
        '/import': { ssr: false },
    },

    nitro: {
        prerender: {
            failOnError: false,
            crawlLinks: true,
            routes: [
                '/',
                '/heroes',
                ...HERO_LIST.map(h => [
                        `/heroes/${h.id}`,
                        ...HERO_PAGE_SUBPAGES.map(subpage => `/heroes/${h.id}/${subpage}`)
                    ]
                ).flatMap(r => r),

                ...ACHIEVEMENT_CATEGORIES.map(c => `/achievements/${c.id}`)
            ]
        },
        hooks: {
            // design sources (Aseprite/Photoshop) live in public/ but aren't used by the site;
            // some are over Cloudflare Pages' 25 MiB file limit
            'compiled'(nitro) {
                const removeSources = (dir: string) => {
                    for (const entry of readdirSync(dir, { withFileTypes: true })) {
                        const path = join(dir, entry.name);
                        if (entry.isDirectory())
                            removeSources(path);
                        else if (/\.(ase|aseprite|psd)$/i.test(entry.name))
                            rmSync(path);
                    }
                };
                // also called for the prerenderer's own build, which has no output folder
                if (existsSync(nitro.options.output.publicDir))
                    removeSources(nitro.options.output.publicDir);
            },
        },
    },

    app: {
        baseURL: BASE_URL,

        head: {
            htmlAttrs: { lang: 'en' },
            title: 'Marvel Rivals Proficiency Calculator',
            link: [
                {
                    rel: 'icon', type: 'image/png',
                    href: `${BASE_URL}img/icons/favicon.ico`,
                },

                { rel: 'manifest', href: `${BASE_URL}manifest.webmanifest` }
            ],
            meta: [
                { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
                // { name: 'author', content: 'mrprof' },
                { name: 'robots', content: 'index, follow' },
                { property: 'og:type', content: 'website' },
                { property: 'og:site_name', content: 'Marvel Rivals Proficiency Calculator' },
                { name: 'twitter:card', content: 'summary_large_image' },
            ],
            script: [
                {
                    // Prerendered pages are in English and switch to the reader's language once
                    // hydrated (app/plugins/i18n.ts). Set <html lang> right away so the browser's
                    // own translator doesn't translate the page on top of ours.
                    tagPosition: 'head',
                    innerHTML: `(function(){try{var s=localStorage.getItem('locale');var pt=s?s==='pt-BR':(navigator.languages||[navigator.language]).some(function(l){return /^pt/i.test(l)});if(pt){var h=document.documentElement;h.lang='pt-BR';h.setAttribute('translate','no')}}catch(e){}})()`,
                },
                {
                    defer: true,
                    src: "https://cloud.umami.is/script.js",
                    'data-website-id': 'ba5a487f-a0b3-4f9c-b31b-a17a81e785ba',
                    'data-domains': config.domain
                },
                {
                    defer: true,
                    src: 'https://static.cloudflareinsights.com/beacon.min.js',
                    'data-cf-beacon': '{"token": "3d4cff31b5674c04a06e28fbaba162ed"}'
                }
            ]
        },
    },

    css: [
        '@/assets/style/main.sass',
        '@/assets/style/fonts.css'
    ],
    vite: {
        plugins: [publicPathsWithBase()],
        css: {
            preprocessorOptions: {
                sass: {
                    // Automatically add css vars and mixins to all sass/scss files
                    additionalData: '@use "@/assets/style/mixins.sass" as *\n@use "@/assets/style/vars.sass" as *\n',
                },
            },
        },
    },

    modules: [
        [
            '@pinia/nuxt',
            {
                autoImports: [
                    'defineStore', // import { defineStore } from 'pinia'
                    ['defineStore', 'definePiniaStore'], // import { defineStore as definePiniaStore } from 'pinia'
                ],
            },
        ],
        '@vite-pwa/nuxt',
        '@nuxtjs/sitemap',
        // gives the dev server the Cloudflare bindings (local D1 database) declared in wrangler.toml
        'nitro-cloudflare-dev',
    ],

    pwa: {
        devOptions: {
            enabled: true,
            type: 'module'
        },

        registerType: 'autoUpdate',
        manifest: {
            name: 'Marvel Rivals Proficiency Calculator',
            short_name: 'MR Proficiency',
            description: 'Calculate how long it takes to unlock every proficiency reward',
            theme_color: '#2b2b56',
            background_color: '#2b2b56',
            display: 'standalone',
            icons: [
                {
                    src: 'img/icons/icon-192.png',
                    sizes: '192x192',
                    type: 'image/png'
                },
                {
                    src: 'img/icons/icon-512.png',
                    sizes: '512x512',
                    type: 'image/png'
                }
            ],
            // file handler for .mrprof extension
            file_handlers: [
                {
                    action: `${BASE_URL}import`,
                    accept: {
                        'application/octet-stream': ['.mrprof']
                    }
                }
            ]
        },
        workbox: {
            globPatterns: ['**/*.{js,css,html,png,webp,svg,ico,json,ttf}'],
            globIgnores: ['img/heroes/data/**/*', 'img/cosmetics/items/**/*', 'img/seo/**/*', 'img/changelog/**/*'],
            navigateFallback: undefined, // to show the 404 page since this is not a SPA
            navigateFallbackDenylist: [/\/sitemap\.xml/, /\/robots\.txt/, /\/__sitemap__\/.*/]
        }
    },

    site: {
        url: config.domainHttp,
        trailingSlash: true,
    },

    sitemap: {
        xsl: false,
        discoverImages: false,
        strictNuxtContentPaths: false,
        urls: [
            ...HERO_LIST.map(h => ({
                loc: `/heroes/${h.id}/`,
                changefreq: 'monthly',
                priority: 0.7
            } as SitemapUrlInput)),

            ...ACHIEVEMENT_CATEGORIES.map(c => ({
                loc: `/achievements/${c.id}`,
                changefreq: 'monthly',
                priority: 0.7
            } as SitemapUrlInput))
        ],
        
        exclude: [
            '/download',
            '/import',
            '/heroes/new',
        ]
    },

    devServer: {
        port: 5500
    }
})
