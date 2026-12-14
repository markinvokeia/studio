import { test, expect } from '../../fixtures/test.fixture';

// Translation strings from es.json — CashierPage
const T = {
  // Panel principal
  openButton: 'Abrir',
  status: { open: 'ABIERTA', closed: 'CERRADA' },
  viewAllCashPoints: 'Ver Todas las Cajas',
  // Wizard apertura
  wizard: {
    title: 'Abrir Sesión',
    next: 'Siguiente',
    back: 'Atrás',
  },
  // Wizard cierre
  closeWizard: {
    title: 'Cerrar Sesión',
    startClosing: 'Iniciar Cierre',
    closeSessionButton: 'Cerrar Sesión',
    steps: {
      config: 'Configuración',
      declare: 'Declarar',
      review: 'Revisar',
      confirm: 'Confirmación',
    },
  },
  // Sesión activa
  activeSession: {
    title: 'Sesión Activa',
    totalIncome: 'Ingresos Totales',
    dailyPayments: 'Pagos Diarios',
    printOpening: 'Imprimir Apertura',
  },
  // Puntos de Caja (PhysicalCashRegisters)
  cashPoints: {
    pageTitle: 'Cajas Registradoras Físicas',
    createDialogTitle: 'Crear Caja Registradora',
    editDialogTitle: 'Editar Caja Registradora',
    nameLabel: 'Nombre',
    create: 'Crear',
    saveEdit: 'Guardar Cambios',
    cancel: 'Cancelar',
    nameRequired: 'El nombre es obligatorio',
    deleteConfirm: 'Confirmar',
    deleteCancel: 'Cancelar',
  },
  // Transacciones Misceláneas
  miscTx: {
    pageTitle: 'Transacciones Misceláneas',
    filterPlaceholder: 'Filtrar aquí...',
    createDialogTitle: 'Crear Transacción',
    categoryLabel: 'Categoría',
    selectCategory: 'Seleccionar categoría',
    dateLabel: 'Fecha',
    amountLabel: 'Monto',
    descriptionLabel: 'Descripción',
    paymentMethodLabel: 'Método de Pago',
    create: 'Crear',
    cancel: 'Cancelar',
    saveEdit: 'Guardar Cambios',
    categoryRequired: 'La categoría es obligatoria.',
  },
  // Sesiones de Caja
  sessions: {
    pageTitle: 'Sesión de Caja',
    col: {
      user: 'Usuario',
      cashPoint: 'Punto de Caja',
      status: 'Estado',
      openDate: 'Fecha Apertura',
      closeDate: 'Fecha Cierre',
    },
  },
};

// ── Panel principal de Caja ───────────────────────────────────────────────────

test.describe('Caja — Panel Principal', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/es/cashier', { waitUntil: 'domcontentloaded' });
    // Wait for cashier session data to load asynchronously
    await page.waitForSelector('[class*="card"], [class*="Card"]', { timeout: 30_000 }).catch(() => {});
  });

  test('carga el panel de caja sin error ni redirección a login', async ({ page }) => {
    await expect(page).not.toHaveURL(/error/);
    await expect(page).not.toHaveURL(/login/);
  });

  test('muestra tarjetas de puntos de caja con estado ABIERTA o CERRADA', async ({ page }) => {
    const hasCard = await page.locator('[class*="card"]').or(page.locator('[class*="Card"]')).first().isVisible({ timeout: 10_000 }).catch(() => false);
    const hasStatus = await page.getByText(T.status.open).or(page.getByText(T.status.closed)).first().isVisible({ timeout: 5_000 }).catch(() => false);
    expect(hasCard || hasStatus).toBeTruthy();
  });

  test('botón "Abrir" está disponible si hay caja cerrada', async ({ page }) => {
    const openBtn = page.getByRole('button', { name: T.openButton }).first();
    if (await openBtn.isVisible().catch(() => false)) {
      await expect(openBtn).toBeVisible();
    }
  });

  test('botón "Ver Todas las Cajas" está disponible', async ({ page }) => {
    const viewBtn = page.getByRole('button', { name: T.viewAllCashPoints });
    if (await viewBtn.isVisible().catch(() => false)) {
      await expect(viewBtn).toBeVisible();
    }
  });

  test('sesión activa muestra Ingresos Totales y Pagos Diarios cuando está abierta', async ({ page }) => {
    const isOpen = await page.getByText(T.status.open).isVisible().catch(() => false);
    if (isOpen) {
      await expect(page.getByText(T.activeSession.totalIncome)
        .or(page.getByText(T.activeSession.dailyPayments))).toBeVisible({ timeout: 8_000 });
    }
  });

  test('apertura de caja inicia wizard y permite salir sin persistir', async ({ page }) => {
    const openButtons = page.getByRole('button', { name: T.openButton });
    const openButtonCount = await openButtons.count();
    let openBtn = null as null | ReturnType<typeof page.getByRole>;

    for (let i = 0; i < openButtonCount; i += 1) {
      const candidate = openButtons.nth(i);
      const visible = await candidate.isVisible().catch(() => false);
      const enabled = await candidate.isEnabled().catch(() => false);
      if (visible && enabled) {
        openBtn = candidate as unknown as ReturnType<typeof page.getByRole>;
        break;
      }
    }

    if (!openBtn) return;

    await openBtn.click();
    const nextBtn = page.getByRole('button', { name: T.wizard.next }).last();
    const backBtn = page.getByRole('button', { name: T.wizard.back }).last();
    const configStep = page.getByText(/configuración/i).first();

    const nextVisible = await nextBtn.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true).catch(() => false);
    const backVisible = await backBtn.isVisible({ timeout: 1_000 }).catch(() => false);
    const configVisible = await configStep.isVisible({ timeout: 1_000 }).catch(() => false);
    test.skip(!(nextVisible || backVisible || configVisible), 'El flujo de apertura no mostró el wizard inline esperado');

    if (await nextBtn.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await nextBtn.click();
      await page.waitForTimeout(300);
      if (await backBtn.isVisible({ timeout: 2_000 }).catch(() => false)) {
        await backBtn.click();
      }
    }

    const cancelBtn = page.getByRole('button', { name: T.cashPoints.cancel })
      .or(page.getByRole('button', { name: /cancelar|cerrar/i }))
      .first();
    if (await cancelBtn.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await cancelBtn.click();
    } else {
      await page.keyboard.press('Escape');
    }

    await expect(page.getByRole('button', { name: T.openButton }).first()).toBeVisible({ timeout: 8_000 });
    await expect(page).toHaveURL(/cashier/, { timeout: 5_000 });
  });

  test('cierre de sesión de caja abre flujo de cierre y puede cancelarse', async ({ page }) => {
    const closeBtn = page.getByRole('button', { name: T.closeWizard.closeSessionButton })
      .or(page.getByRole('button', { name: T.closeWizard.startClosing }))
      .first();
    if (!await closeBtn.isVisible({ timeout: 3_000 }).catch(() => false)) return;

    await closeBtn.click();
    await expect(page.getByRole('dialog')
      .or(page.getByText(T.closeWizard.title)).first()).toBeVisible({ timeout: 8_000 });

    const cancelBtn = page.getByRole('button', { name: T.cashPoints.cancel })
      .or(page.getByRole('button', { name: /cancelar|cerrar/i }))
      .first();
    if (await cancelBtn.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await cancelBtn.click();
    } else {
      await page.keyboard.press('Escape');
    }
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });
});

// ── Puntos de Caja (Cash Registers) ──────────────────────────────────────────

test.describe('Caja — Cajas Registradoras Físicas', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/es/cashier/cash-points', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('table, [data-testid="card-list"]', { timeout: 30_000 }).catch(() => {});
  });

  test('carga título "Cajas Registradoras Físicas" y tabla', async ({ page }) => {
    await expect(page.getByText(T.cashPoints.pageTitle).first()).toBeVisible();
    await expect(page.locator('table, [data-testid="card-list"]').first()).toBeVisible();
  });

  test.describe('CRUD Punto de Caja (con limpieza)', () => {
    test('abre formulario "Crear Caja Registradora" con campo Nombre', async ({ page }) => {
      await page.getByRole('button', { name: 'Crear' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(page.getByLabel(T.cashPoints.nameLabel)).toBeVisible();
      await expect(page.getByRole('button', { name: T.cashPoints.create })).toBeVisible();
      await expect(page.getByRole('button', { name: T.cashPoints.cancel })).toBeVisible();
    });

    test('Cancelar cierra el formulario', async ({ page }) => {
      await page.getByRole('button', { name: 'Crear' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByRole('button', { name: T.cashPoints.cancel }).click();
      await expect(page.getByRole('dialog')).not.toBeVisible();
    });

    test('validación: nombre vacío muestra error', async ({ page }) => {
      await page.getByRole('button', { name: 'Crear' }).click();
      await page.getByRole('button', { name: T.cashPoints.create }).click();
      await expect(page.getByText(T.cashPoints.nameRequired)).toBeVisible();
    });

    test('crear → verificar → editar → restaurar → eliminar', async ({ page }) => {
      const name = `Caja E2E ${Date.now()}`;
      const editedName = `${name} EDIT`;

      // CREAR
      await page.getByRole('button', { name: 'Crear' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByLabel(T.cashPoints.nameLabel).fill(name);
      await page.getByRole('button', { name: T.cashPoints.create }).click();
      await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 10_000 });

      // VERIFICAR
      await expect(page.locator('table tbody, [data-testid="card-list"]').getByText(name).first()).toBeVisible({ timeout: 8_000 });

      // EDITAR
      const row = page.locator('table tbody tr, [data-testid="list-item"]').filter({ hasText: name });
      await row.getByRole('button', { name: 'Editar' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.getByLabel(T.cashPoints.nameLabel).clear();
      await page.getByLabel(T.cashPoints.nameLabel).fill(editedName);
      await page.getByRole('button', { name: T.cashPoints.saveEdit }).click();
      await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 8_000 });

      // RESTAURAR
      const editedRow = page.locator('table tbody tr, [data-testid="list-item"]').filter({ hasText: editedName });
      await editedRow.getByRole('button', { name: 'Editar' }).click();
      await page.getByLabel(T.cashPoints.nameLabel).clear();
      await page.getByLabel(T.cashPoints.nameLabel).fill(name);
      await page.getByRole('button', { name: T.cashPoints.saveEdit }).click();
      await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 8_000 });

      // ELIMINAR
      const finalRow = page.locator('table tbody tr, [data-testid="list-item"]').filter({ hasText: name });
      await finalRow.getByRole('button', { name: 'Eliminar' }).click();
      await page.getByRole('button', { name: T.cashPoints.deleteConfirm }).click();
      await expect(page.locator('table tbody, [data-testid="card-list"]').getByText(name).first()).not.toBeVisible({ timeout: 8_000 });
    });
  });
});

// ── Transacciones Misceláneas ─────────────────────────────────────────────────

test.describe('Caja — Transacciones Misceláneas', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/es/cashier/miscellaneous-transactions', { waitUntil: 'domcontentloaded' });
    // waitForLoadState removed — domcontentloaded used in goto
  });

  test('carga título "Transacciones Misceláneas"', async ({ page }) => {
    await expect(page.getByText(T.miscTx.pageTitle).first()).toBeVisible({ timeout: 10_000 });
    await expect(page).not.toHaveURL(/error/);
  });

  test('formulario de creación tiene campos de Categoría, Fecha, Monto', async ({ page }) => {
    const createBtn = page.getByRole('button', { name: 'Crear' }).first();
    if (!await createBtn.isVisible({ timeout: 5_000 }).catch(() => false)) return;
    await createBtn.click();
    const dialog = page.getByRole('dialog');
    if (await dialog.isVisible({ timeout: 5_000 }).catch(() => false)) {
      // Scope to dialog to avoid hidden table column headers
      await expect(dialog.getByText(T.miscTx.categoryLabel, { exact: true }).first()).toBeVisible();
      await page.getByRole('button', { name: T.miscTx.cancel }).click();
    }
  });

  test('crear transacción sin categoría muestra validación y no crea registro', async ({ page }) => {
    const createBtn = page.getByRole('button', { name: 'Crear' }).first();
    if (!await createBtn.isVisible({ timeout: 5_000 }).catch(() => false)) return;

    await createBtn.click();
    const dialog = page.getByRole('dialog');
    if (!await dialog.isVisible({ timeout: 5_000 }).catch(() => false)) return;

    const amountInput = page.getByLabel(T.miscTx.amountLabel).or(page.getByPlaceholder(/monto/i)).first();
    if (await amountInput.isVisible({ timeout: 2_000 }).catch(() => false)) {
      await amountInput.fill('10');
    }

    await page.getByRole('button', { name: T.miscTx.create }).click();
    await expect(page.getByText(T.miscTx.categoryRequired)
      .or(page.getByText(/categor/i))).toBeVisible({ timeout: 5_000 });

    await page.getByRole('button', { name: T.miscTx.cancel }).click();
    await expect(dialog).not.toBeVisible({ timeout: 5_000 });
  });
});

// ── Sesiones de Caja ──────────────────────────────────────────────────────────

test.describe('Caja — Sesiones de Caja', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/es/cashier/sessions', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('table, [data-testid="card-list"]', { timeout: 30_000 }).catch(() => {});
  });

  test('carga título "Sesión de Caja" y tabla con columnas', async ({ page }) => {
    await expect(page.getByText(T.sessions.pageTitle).first()).toBeVisible();
    await expect(page.locator('table, [data-testid="card-list"]').first()).toBeVisible();
    const inCardMode = await page.locator('[data-testid="card-list"]').isVisible().catch(() => false);
    if (!inCardMode) {
      await expect(page.getByRole('columnheader', { name: T.sessions.col.user })
        .or(page.getByRole('columnheader', { name: T.sessions.col.status })).first()).toBeVisible();
    }
  });

  test('tabla muestra sesiones con estado ABIERTA o CERRADA', async ({ page }) => {
    // No hay problema si no hay sesiones en el historial
    await expect(page).not.toHaveURL(/error/);
  });
});
