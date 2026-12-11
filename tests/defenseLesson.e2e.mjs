import assert from 'node:assert/strict';

export async function playDefenseLesson(page, baseUrl, touch = false, screenshotPath) {
  await page.goto(`${baseUrl}?lesson=1#defense`, { waitUntil: 'domcontentloaded' });
  const vault = page.locator('#td-vault');
  await vault.filter({ hasText: '5/6' }).waitFor();
  const board = await page.locator('#td-canvas').boundingBox();
  assert.ok(board);
  if (screenshotPath) await page.screenshot({path: screenshotPath});
  const tap = (x, y) => touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  // The carrier first turns at 88%, then waits at 77%. The middle is within its hit area.
  await tap(board.x + board.width * .3, board.y + board.height * .2);
  assert.equal(await vault.textContent(), 'Vaky 5/6');
  await tap(board.x + board.width * .825, board.y + board.height * .82);
  await page.getByText('Cíl označen.', { exact: false }).waitFor();
  await page.getByRole('button', { name: 'Připravit obranu' }).waitFor();
  assert.equal(await vault.textContent(), 'Vaky 6/6');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ales_games_township_v1')).data);
  assert.equal(saved.defenseLessonComplete, true);
  assert.ok(!saved.defensePracticeRewardClaimed);
  await page.getByRole('button', { name: 'Připravit obranu' }).click();
  await page.locator('[data-td-kind="sling"]').waitFor();
  assert.equal(await page.locator('#td-gold').textContent(), 'Na stavbu 75');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Spustit nácvik' }).waitFor();
  assert.equal(await page.locator('#td-wave').textContent(), 'Vlna 1/4');
}
