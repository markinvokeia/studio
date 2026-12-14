import { test as setup, expect } from '@playwright/test';
import path from 'path';
import { expectNotOnLogin } from '../utils/helpers';
import { dismissGlobalAlerts } from '../utils/global-alerts';

const AUTH_FILE = path.join(__dirname, '../.auth/user.json');

setup('authenticate', async ({ page }) => {
  const token = process.env.E2E_TOKEN;
  const email = process.env.E2E_USER;
  const password = process.env.E2E_PASS;

  if (token) {
    // Sesión con un token dado (E2E_TOKEN en .env.local): sin pasar por el formulario de login.
    // El front arma la sesión igual que después de un login: lee el token y pide /auth/me.
    await page.goto('/login');
    await page.evaluate((t) => localStorage.setItem('token', t), token);
    await page.goto('/');
    await expectNotOnLogin(page);
  } else {
    if (!email || !password) {
      throw new Error('Faltan E2E_TOKEN, o E2E_USER y E2E_PASS (en .env.local o .env)');
    }

    await page.goto('/login');

    // La página muestra un video de intro antes de mostrar el formulario.
    // Disparamos el evento 'ended' del video para saltar la espera.
    await page.waitForSelector('video', { timeout: 10_000 });
    await page.evaluate(() => {
      const video = document.querySelector('video');
      if (video) video.dispatchEvent(new Event('ended'));
    });

    // Esperar a que el formulario sea visible e interactivo
    await page.locator('#email').waitFor({ state: 'visible', timeout: 10_000 });

    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: /iniciar sesión|sign in|ingresar|entrar/i }).click();

    // Esperar redirect fuera de /login
    await expectNotOnLogin(page);
  }

  // Los avisos globales pendientes en DEV (por ejemplo «Solicitud de atención humana») se abren solos
  // al entrar y tapan los clics. Cerrarlos acá los deja como vistos en el localStorage que se guarda.
  await dismissGlobalAlerts(page, 8_000);

  // Guardar auth state (cookies + localStorage con el JWT)
  await page.context().storageState({ path: AUTH_FILE });
});
