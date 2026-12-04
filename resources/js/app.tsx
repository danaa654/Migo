import { createInertiaApp } from '@inertiajs/react';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import LoginSplash from '@/components/layout/login-splash';
import PageLoading from '@/components/layout/page-loading';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';

// Hides the boot skeleton from app.blade.php once React has mounted, so the
// first open cross-fades from skeleton to the real page.
function BootGate({ children }: { children: ReactNode }) {
    useEffect(() => {
        (
            window as unknown as { __bootProgress?: (n: number) => void }
        ).__bootProgress?.(100);

        const timer = window.setTimeout(() => {
            document.documentElement.classList.add('app-ready');
            const skeleton = document.getElementById('boot-skeleton');

            if (skeleton) {
                skeleton.classList.add('is-done');
                window.setTimeout(() => skeleton.remove(), 600);
            }
        }, 150); // let the bar visibly reach 100% first

        return () => window.clearTimeout(timer);
    }, []);

    return <>{children}</>;
}

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: (name) => {
        switch (true) {
            case name === 'welcome':
            case name === 'legal':
            case name === 'auth/login':
            case name === 'auth/admin-login':
            case name.startsWith('auth/register'):
            case name === 'auth/forgot-password':
            case name === 'auth/reset-password':
            case name.startsWith('admin/'):
            case name.startsWith('customer/'):
            case name.startsWith('biker/'):
            // Public live-trip link opened by family: no sidebar, no login. The page draws its own simple top bar.
            case name.startsWith('track/'):
                return null;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
            case name.startsWith('teams/'):
                return [AppLayout, SettingsLayout];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <BootGate>
                <TooltipProvider delayDuration={0}>
                    {app}
                    <Toaster />
                    <LoginSplash />
                    <PageLoading />
                </TooltipProvider>
            </BootGate>
        );
    },
    // The built-in bar is replaced by <PageLoading /> (top progress line + page skeleton).
    progress: false,
});

// This will set light / dark mode on load...
initializeTheme();