import assert from 'node:assert/strict';
import { verify } from './browser.mjs';

await verify(async (page, checkPage) => {
  const runtime = await page.textContent('#runtime');
  assert.match(runtime, /^\.NET 11\./, `실행 중인 런타임: ${runtime}`);
  console.log(`✓ ${runtime} 런타임`);
  await page.click('#clear');
  const canvas = page.locator('canvas');
  const box = await canvas.boundingBox();
  await canvas.click({ position: { x: box.width / 2, y: box.height / 4 } });
  await page.waitForFunction(() => {
    const c = document.querySelector('canvas');
    const [r, g, b] = c.getContext('2d').getImageData(c.width / 2, c.height - 1, 1, 1).data;
    return r > 170 && g > 100 && b < g;
  });
  console.log('✓ 모래가 바닥까지 낙하');

  await page.click('[data-tool="2"]');
  await page.keyboard.press('Space');
  assert.ok(await page.isEnabled('#step'), '재료 선택 후 스페이스바로 정지할 수 없습니다.');
  await page.keyboard.press('Space');
  assert.ok(await page.isDisabled('#step'), '스페이스바로 재개할 수 없습니다.');
  await page.press('[data-tool="3"]', 'Space');
  assert.equal(await page.getAttribute('[data-tool="3"]', 'aria-pressed'), 'true');
  assert.ok(await page.isDisabled('#step'), '키보드로 재료를 선택할 때는 재생 상태가 유지되어야 합니다.');
  console.log('✓ 재료 클릭 후 정지·재개와 키보드로 버튼 선택');

  await page.click('#pause');
  await page.click('#clear');
  assert.ok(await canvas.evaluate(c => c.getContext('2d').getImageData(c.width / 2, c.height - 1, 1, 1).data[0] < 80));

  async function paintCenter(tool) {
    await page.click(`[data-tool="${tool}"]`);
    await canvas.click();
    return canvas.evaluate(c => new Promise(resolve => requestAnimationFrame(() => {
      resolve([...c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data]);
    })));
  }

  const water = await paintCenter(2);
  assert.ok(water[2] > 180 && water[0] < 80, '물을 그리지 못했습니다.');
  const sand = await paintCenter(1);
  assert.ok(sand[0] > 170 && sand[2] < sand[1], '물속에 모래를 그리지 못했습니다.');
  await page.click('#clear');
  await paintCenter(2);
  const stone = await paintCenter(3);
  assert.ok(stone[0] > 60 && stone[2] < 160 && stone[2] > stone[0], '물속에 돌을 그리지 못했습니다.');
  assert.deepEqual(await paintCenter(1), stone, '모래가 돌을 덮었습니다.');
  const before = await canvas.evaluate(c => c.toDataURL());
  await page.click('#step');
  assert.ok(await canvas.evaluate((c, start) => c.toDataURL() === start, before), '돌이 움직였습니다.');
  console.log('✓ 정지 중 비우기·물속 모래와 돌 그리기·한 단계 후 돌 고정');

  await page.press('#radius', 'End');
  const radius = await page.inputValue('#radius');
  assert.equal(await page.textContent('#size'), radius);
  await page.goto('about:blank');
  await page.goBack();
  await checkPage();
  assert.equal(await page.inputValue('#radius'), radius, '뒤로 가기 후 붓 크기가 복원되지 않았습니다.');
  assert.equal(await page.textContent('#size'), radius, '복원된 붓 크기와 표시가 다릅니다.');
  console.log('✓ 붓 조절 및 뒤로 가기 후 크기 표시');
});
