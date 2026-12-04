import inertia from '@inertiajs/vite';
import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { bunny } from 'laravel-vite-plugin/fonts';
import { networkInterfaces } from 'node:os';
import { defineConfig, lazyPlugins } from 'vite-plus';

/**
 * The address of this computer on the Wi-Fi / LAN (for example 192.168.1.14), found automatically every time
 * `npm run dev` starts, so it never has to be edited by hand when the network or the IP changes.
 * Virtual adapters (VirtualBox, WSL, Hyper-V, VPN...) are skipped.
 * To force one, set VITE_HMR_HOST in .env or in the terminal, e.g.  VITE_HMR_HOST=192.168.1.20
 * Falls back to "localhost" when no network is found (then only this PC can open the dev page).
 */
const virtualAdapter =
    /vethernet|virtualbox|vmware|wsl|hyper-v|loopback|bluetooth|docker|vpn|tailscale|zerotier/i;
const isPrivateIp = (ip: string) =>
    /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);

function lanAddress(): string {
    if (process.env.VITE_HMR_HOST) return process.env.VITE_HMR_HOST;

    for (const [name, addresses] of Object.entries(networkInterfaces())) {
        if (virtualAdapter.test(name)) continue;

        for (const a of addresses ?? []) {
            if (String(a.family).includes('4') && !a.internal && isPrivateIp(a.address)) {
                return a.address;
            }
        }
    }

    return 'localhost';
}

const devHost = lanAddress();

export default defineConfig({
    plugins: lazyPlugins(() => [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.tsx'],
            refresh: true,
            fonts: [
                bunny('Instrument Sans', {
                    weights: [400, 500, 600],
                }),
            ],
        }),
        inertia({ ssr: false }), // no SSR: skips the slow dev "SSR warm-up" that was timing out
        react(),
        babel({
            presets: [reactCompilerPreset()],
        }),
        tailwindcss(),
        wayfinder({
            formVariants: true,
        }),
    ]),

    server: {
        host: '0.0.0.0',
        port: 5173,
        strictPort: true,
        hmr: {
            host: devHost, // detected automatically (see lanAddress above)
        },
        watch: {
            ignored: [
                '**/.agents/**',
                '**/.claude/**',
                '**/.cursor/**',
                '**/.junie/**',
                '**/vendor/**',
            ],
        },
    },

    lint: {
        ignorePatterns: [
            'vendor/**',
            'node_modules/**',
            'public/**',
            'bootstrap/ssr/**',
            'tailwind.config.js',
            'resources/js/actions/**',
            'resources/js/components/ui/*',
            'resources/js/routes/**',
            'resources/js/wayfinder/**',
        ],
        options: {
            denyWarnings: true,
            typeAware: true,
        },
    },

    fmt: {
        printWidth: 80,
        tabWidth: 4,
        singleQuote: true,
        semi: true,
        singleAttributePerLine: false,
        htmlWhitespaceSensitivity: 'css',
        ignorePatterns: [
            '.github/**',
            'composer.json',
            'resources/js/components/ui/*',
            'resources/views/mail/*',
        ],
        sortTailwindcss: {
            functions: ['clsx', 'cn', 'cva'],
            stylesheet: 'resources/css/app.css',
        },
    },
});