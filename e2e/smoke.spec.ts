import { expect, test, type Page } from '@playwright/test';

// Seeded by supabase/seed.sql; exists only in the local and CI databases.
const EMAIL = 'e2e@example.test';
const PASSWORD = 'E2e-Local-Only-Passw0rd!';

// Distinctive values, so rows left behind by other data are never matched.
const GLUCOSE = '123';
const GLUCOSE_EDITED = '131';
const MEAL = 'E2E smoke test oatmeal';
const MEAL_SECOND = 'E2E smoke test banana';

async function logIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(EMAIL);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
}

/** On a record's edit page: delete it through the confirm dialog. */
async function deleteRecord(page: Page, button: string, toast: string) {
  await page.getByRole('button', { name: button }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText(toast).first()).toBeVisible();
}

/** Removes readings with the test's values left behind by an earlier failed run. */
async function purgeLeftovers(page: Page) {
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Glucose' }).click();
  await expect(page.getByRole('heading', { name: 'Glucose', exact: true })).toBeVisible();
  // Wait for the list to finish loading before counting rows.
  await expect(
    page
      .getByRole('link', { name: /mg\/dL|mmol\/L/ })
      .first()
      .or(page.getByText('No readings yet.')),
  ).toBeVisible();
  const leftover = page.getByRole('link', {
    name: new RegExp(`\\b(${GLUCOSE}|${GLUCOSE_EDITED}) mg/dL`),
  });
  const total = await leftover.count();
  for (let remaining = total; remaining > 0; remaining--) {
    await leftover.first().click();
    await deleteRecord(page, 'Delete reading', 'Reading deleted');
    await expect(leftover).toHaveCount(remaining - 1);
  }
  await nav.getByRole('link', { name: 'Today' }).click();
}

test('unauthenticated visit to the dashboard redirects to the login page', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
});

// Every record the test creates is deleted through the UI before it ends, so reruns are
// idempotent without resetting the database.
test('log in, track glucose, insulin and a meal, then log out', async ({ page }) => {
  await logIn(page);
  await purgeLeftovers(page);
  const main = page.getByRole('main');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const spineGlucose = (value: string) =>
    main.getByRole('link', { name: new RegExp(`^${value} mg/dL at `) }).first();
  const spineInsulin = main.getByRole('link', { name: /^Insulin (\d+ units? )?at / });
  const spineMeal = main.getByRole('link', { name: new RegExp(`${MEAL}, ${MEAL_SECOND} at `) });

  // Add a glucose reading (the unit defaults to mg/dL).
  await main.getByRole('link', { name: 'Glucose', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'mg/dL' })).toBeChecked();
  await page.getByLabel('Glucose in mg/dL').fill(GLUCOSE);
  await page.getByRole('button', { name: 'Save reading' }).click();

  // It shows up on the dashboard: latest reading and the Today spine.
  await expect(page).toHaveURL(/\/$/);
  await expect(spineGlucose(GLUCOSE)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Latest' })).toContainText(GLUCOSE);

  // Open it from the glucose list and edit the value.
  await nav.getByRole('link', { name: 'Glucose' }).click();
  await expect(page).toHaveURL(/\/glucose$/);
  await page
    .getByRole('link', { name: `${GLUCOSE} mg/dL` })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'Edit reading' })).toBeVisible();
  await page.getByLabel('Glucose in mg/dL').fill(GLUCOSE_EDITED);
  await page.getByRole('button', { name: 'Save reading' }).click();
  await expect(page.getByText('Reading updated')).toBeVisible();
  await expect(page).toHaveURL(/\/glucose$/);
  await expect(page.getByRole('link', { name: `${GLUCOSE_EDITED} mg/dL` }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: `${GLUCOSE} mg/dL` })).toHaveCount(0);

  // Add an insulin injection and a meal; both appear on the Today spine.
  await nav.getByRole('link', { name: 'Today' }).click();
  // count() doesn't wait, so first let today's log finish loading (entries or the empty state).
  await expect(
    main
      .getByText(/^\d+ (meals?|readings?|injections?)( ·|$)/)
      .or(main.getByText('Nothing logged today.')),
  ).toBeVisible();
  const injectionsBefore = await spineInsulin.count();
  await main.getByRole('link', { name: 'Insulin', exact: true }).click();
  await page.getByLabel('Units').fill('7');
  await page.getByRole('button', { name: 'Save injection' }).click();
  await expect(spineInsulin).toHaveCount(injectionsBefore + 1);

  await main.getByRole('link', { name: 'Meal', exact: true }).click();
  await page.getByRole('radio', { name: 'Breakfast' }).click();
  await page.getByLabel('What did you eat?').fill(`${MEAL}\n${MEAL_SECOND}`);
  await page.getByRole('button', { name: 'Save meal' }).click();
  await expect(spineMeal).toBeVisible();
  // One item per line on the spine.
  await expect(spineMeal.getByText(MEAL, { exact: true })).toBeVisible();
  await expect(spineMeal.getByText(MEAL_SECOND, { exact: true })).toBeVisible();
  await expect(spineGlucose(GLUCOSE_EDITED)).toBeVisible();

  // The report for the default range (last 7 days) includes today's records and downloads a PDF.
  await page.getByRole('link', { name: 'Report' }).click();
  await expect(page.getByRole('heading', { name: 'Report', exact: true })).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  expect((await downloadPromise).suggestedFilename()).toMatch(/^diabetes-report-.*\.pdf$/);
  await nav.getByRole('link', { name: 'Today' }).click();
  await expect(spineGlucose(GLUCOSE_EDITED)).toBeVisible();

  // Clean up: delete the meal, the injection and the reading.
  await spineMeal.click();
  await deleteRecord(page, 'Delete meal', 'Meal deleted');
  await expect(spineMeal).toHaveCount(0);

  await spineInsulin.first().click();
  await deleteRecord(page, 'Delete injection', 'Injection deleted');
  await expect(spineInsulin).toHaveCount(injectionsBefore);

  await nav.getByRole('link', { name: 'Glucose' }).click();
  await page
    .getByRole('link', { name: `${GLUCOSE_EDITED} mg/dL` })
    .first()
    .click();
  await deleteRecord(page, 'Delete reading', 'Reading deleted');
  await expect(page).toHaveURL(/\/glucose$/);
  await expect(page.getByRole('link', { name: `${GLUCOSE_EDITED} mg/dL` })).toHaveCount(0);

  // Log out from settings.
  await nav.getByRole('link', { name: 'Today' }).click();
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  // The session is gone: the dashboard is guarded again.
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
});
