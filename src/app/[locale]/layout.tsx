
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import '../globals.css';
import { Toaster } from '@/components/ui/toaster';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { locales } from '@/i18n';
import { AuthProvider } from '@/context/AuthContext';
import { AlertNotificationsProvider } from '@/context/alert-notifications-context';
import { TVDisplayProvider } from '@/context/tv-display-context';
import { PrivateRoute } from '@/components/auth/PrivateRoute';
import { NotificationsProvider } from '@/context/notifications-context';
import { EventStreamProvider } from '@/context/event-stream-context';
import { ClinicPreferencesInitializer } from '@/components/clinic/ClinicPreferencesInitializer';
import { LicenseInitializer } from '@/components/license/LicenseInitializer';
import { MissingIdentityDocumentDialog } from '@/components/appointments/MissingIdentityDocumentDialog';
import { ApiErrorTranslatorInitializer } from '@/components/i18n/api-error-translator-initializer';
import { getTestEnvironmentIndicator, type RuntimeConfig } from '@/lib/runtime-config';


const BASE_METADATA: Metadata = {
  title: 'InvokeAI Command Center',
  description: 'AI-powered command center for your business data.',
};

/**
 * En un ambiente de pruebas la pestaña del navegador lleva "[PRUEBAS]" adelante, para no confundirla
 * con la de producción cuando el cliente tiene las dos abiertas. Misma regla que la franja.
 */
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  if (!getTestEnvironmentIndicator()) return BASE_METADATA;
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'TestEnvironment' });
  return { ...BASE_METADATA, title: `[${t('tabPrefix')}] ${BASE_METADATA.title}` };
}

function serializeRuntimeConfig(config: RuntimeConfig): string {
  return JSON.stringify(config).replace(/</g, '\\u003c');
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!locales.includes(locale)) notFound();

  const messages = await getMessages();
  const runtimeConfig: RuntimeConfig = {
    apiUrl: process.env.NEXT_PUBLIC_API_URL ?? '',
    licenseKey: process.env.NEXT_PUBLIC_LICENSE_KEY ?? '',
    masterSec: process.env.NEXT_PUBLIC_MASTER_SEC ?? '',
    clientId: process.env.NEXT_PUBLIC_CLIENT_ID ?? '',
    eventPusherKey: process.env.NEXT_PUBLIC_EVENT_PUSHER_KEY ?? '',
    eventPusherUrl: process.env.NEXT_PUBLIC_EVENT_PUSHER_URL ?? '',
    studyOrderChatter: process.env.NEXT_PUBLIC_STUDY_ORDER_CHATTER ?? '',
    appEnv: process.env.NEXT_PUBLIC_APP_ENV ?? '',
    showTestEnvBanner: process.env.NEXT_PUBLIC_SHOW_TEST_ENV_BANNER ?? '',
  };

  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html: `window.__INVOKEIA_RUNTIME_CONFIG__=${serializeRuntimeConfig(runtimeConfig)};`,
        }}
      />
      <AuthProvider>
        <AlertNotificationsProvider>
          <NextIntlClientProvider locale={locale} messages={messages}>
          <script
            dangerouslySetInnerHTML={{
              __html: `
                const observerError = 'ResizeObserver loop completed with undelivered notifications.';
                window.addEventListener('error', (event) => {
                  if (event.message === observerError || event.message === 'ResizeObserver loop limit exceeded') {
                    event.stopImmediatePropagation();
                  }
                });
              `,
            }}
          />
          <ApiErrorTranslatorInitializer />
          <TVDisplayProvider>
            <EventStreamProvider>
              <NotificationsProvider>
                <PrivateRoute>
                  <LicenseInitializer />
                  <ClinicPreferencesInitializer />
                  <MissingIdentityDocumentDialog />
                  {children}
                </PrivateRoute>
              </NotificationsProvider>
            </EventStreamProvider>
          </TVDisplayProvider>
          </NextIntlClientProvider>
          <Toaster />
        </AlertNotificationsProvider>
      </AuthProvider>
    </>
  );
}
