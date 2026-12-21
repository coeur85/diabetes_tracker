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
  await expect(page.getByRole('heading', { name: 'Last', exact: true })).toBeVisible();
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

// The estimate-meal Edge Function is stubbed, so CI never calls Claude and does not need the
// Supabase edge runtime.
test('estimate meal nutrition, edit it by hand, and see it in the meals list', async ({ page }) => {
  const NUTRI_MANUAL = 'E2E nutrition manual pancakes';
  const NUTRI_ESTIMATED = 'E2E nutrition estimated waffles';
  const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
  const totals = { carbs_g: 47, protein_g: 23, fat_g: 13, kcal: 531 };
  const requestBodies: string[] = [];

  await page.route('**/functions/v1/estimate-meal', async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS });
      return;
    }
    requestBodies.push(request.postData() ?? '');
    await route.fulfill({
      status: 200,
      headers: { ...CORS, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ name: 'stub', carbs_g: 47, protein_g: 23, fat_g: 13, kcal: 531 }],
        totals,
      }),
    });
  });

  await logIn(page);
  const main = page.getByRole('main');
  const row = (description: string) => main.getByRole('link', { name: new RegExp(description) });

  async function openMeals() {
    await page.goto('/meals');
    await expect(page.getByRole('heading', { name: 'Meals', exact: true })).toBeVisible();
    // Wait for the list to finish loading before counting rows.
    await expect(
      main
        .getByRole('link', { name: / at / })
        .first()
        .or(page.getByText(/No meals yet/)),
    ).toBeVisible();
  }

  async function addMeal(description: string) {
    await page.goto('/meals/new');
    await page.getByLabel('What did you eat?').fill(description);
    await page.getByRole('button', { name: 'Estimate nutrition' }).click();
    await expect(page.getByLabel('Carbs (g)')).toHaveValue('47');
    await expect(page.getByLabel('Protein (g)')).toHaveValue('23');
    await expect(page.getByLabel('Fat (g)')).toHaveValue('13');
    await expect(page.getByLabel('Calories (kcal)')).toHaveValue('531');
    await expect(page.getByRole('button', { name: 'Estimate again' })).toBeVisible();
  }

  // Removes rows left behind by an earlier failed run, then (at the end) the ones created here.
  // Every page of the list is loaded before counting, so older leftovers are found too.
  async function purge() {
    const mine = row('E2E nutrition ');
    const showEarlier = main.getByRole('button', { name: 'Show earlier' });
    for (;;) {
      await openMeals();
      while (await showEarlier.isVisible()) {
        // The list first shows cached pages, then refetches them; the button can vanish once the
        // refetch finds no further page, so a click that finds nothing just re-checks.
        await showEarlier.click({ timeout: 2_000 }).catch(() => {});
        await expect(main.getByRole('button', { name: 'Loading…' })).toHaveCount(0);
      }
      if ((await mine.count()) === 0) return;
      await mine.first().click();
      await deleteRecord(page, 'Delete meal', 'Meal deleted');
      await expect(page).toHaveURL(/\/meals$/);
    }
  }

  await purge();

  // Estimate, then change one value by hand: the meal becomes manual (no "≈").
  await addMeal(NUTRI_MANUAL);
  expect(requestBodies).toHaveLength(1);
  expect(requestBodies[0]).toContain(NUTRI_MANUAL);
  await page.getByLabel('Carbs (g)').fill('48');
  await page.getByRole('button', { name: 'Save meal' }).click();
  await expect(page).toHaveURL(/\/meals$/);
  const manual = row(NUTRI_MANUAL);
  await expect(manual).toBeVisible();
  await expect(manual).toHaveAccessibleName(/carbs 48 g, protein 23 g, fat 13 g, 531 kcal/);
  await expect(manual).not.toHaveAccessibleName(/estimated/);
  await expect(manual.getByText('48 g', { exact: true })).toBeVisible();
  await expect(manual.getByText('531 kcal', { exact: true })).toBeVisible();
  await expect(manual.getByText(/≈/)).toHaveCount(0);

  // Saved straight after estimating: the values are marked as estimated.
  await addMeal(NUTRI_ESTIMATED);
  expect(requestBodies).toHaveLength(2);
  expect(requestBodies[1]).toContain(NUTRI_ESTIMATED);
  await page.getByRole('button', { name: 'Save meal' }).click();
  await expect(page).toHaveURL(/\/meals$/);
  const estimated = row(NUTRI_ESTIMATED);
  await expect(estimated).toBeVisible();
  await expect(estimated).toHaveAccessibleName(
    /estimated carbs 47 g, protein 23 g, fat 13 g, 531 kcal/,
  );
  await expect(estimated.getByText('≈47 g', { exact: true })).toBeVisible();
  await expect(estimated.getByText('≈531 kcal', { exact: true })).toBeVisible();

  // Clean up what this test created.
  await purge();
  await expect(row('E2E nutrition ')).toHaveCount(0);
});
