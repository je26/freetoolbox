import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
const site=(process.env.TEST_URL||'http://127.0.0.1:8765/freetoolbox/').replace(/\/?$/,'/');
const visit=(p,n)=>p.goto(site+'tools/'+n+'/');
test('home has eight links, search and theme toggle without overflow',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(site);await expect(page.locator('.card')).toHaveCount(8);
 await expect(page.locator('.card').first()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 const search=page.getByRole('textbox',{name:'Search tools'});
 await search.fill('password');await expect(page.locator('.card')).toHaveCount(1);await expect(page.locator('.card')).toContainText('Password Generator');await search.fill('');
 await page.getByRole('button',{name:'Media',exact:true}).click();await expect(page.locator('.card')).toHaveCount(2);
 await page.getByRole('button',{name:'All tools',exact:true}).click();
 const theme=page.locator('html');let prev=await theme.getAttribute('data-theme');
 await page.getByRole('button',{name:/Switch to .* mode/}).click();await expect(theme).toHaveAttribute('data-theme',prev==='dark'?'light':'dark');await page.reload();await expect(theme).toHaveAttribute('data-theme',prev==='dark'?'light':'dark');expect(errors).toEqual([]);
 if(process.env.SCREENSHOTS) await page.screenshot({path:'test-results/home-'+info.project.name+'.png',fullPage:true});
});
test('JSON validates, formats, and preserves integer precision',async({page})=>{
 await visit(page,'json-formatter');
 await page.getByLabel('Input JSON').fill('{"value":9007199254740993,"z":[1,2]}');
 await page.getByRole('button',{name:'Format JSON',exact:true}).click();
 await expect(page.getByLabel(/Output JSON|Formatted JSON/)).toHaveValue(/9007199254740993/);
 await page.getByLabel('Input JSON').fill('{"value":}');
 await page.getByRole('button',{name:'Format JSON',exact:true}).click();
 await expect(page.getByRole('alert').filter({hasText:'Invalid JSON'})).toBeVisible();
});
test('QR renders and downloads a real PNG locally',async({page})=>{
 await visit(page,'qr-code-generator');
 await page.getByLabel('URL or text').fill('https://example.com/free');
 await page.getByRole('button',{name:'Generate QR code'}).click();
 await expect(page.getByRole('img',{name:/generated QR code/i})).toBeVisible();
 const [x]=await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:'Download PNG'}).click()]);
 const b=await readFile(await x.path());
 expect(b.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
 expect(await page.getByRole('img',{name:/generated QR code/i}).evaluate(i=>i.naturalWidth)).toBeGreaterThan(100);
});
test('subtitles support timed SRT to VTT conversion and download',async({page})=>{
 await visit(page,'subtitle-converter');
 await page.getByLabel('Input subtitles').fill('1\n00:00:01,100 --> 00:00:02,500\nHello!\n');
 await page.getByRole('button',{name:'Convert subtitles'}).click();
 await expect(page.getByLabel('Converted subtitles')).toHaveValue(/WEBVTT[\s\S]*00:00:01\.100 --> 00:00:02\.500[\s\S]*Hello!/);
 const [x]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download subtitles'}).click()]);
 expect(x.suggestedFilename()).toMatch(/\.vtt$/);
});
test('password generator creates different strings on successive actions',async({page})=>{
 await visit(page,'password-generator');
 await page.getByRole('button',{name:'Generate password'}).click();
 const o=page.getByLabel('Generated password');const s=await o.inputValue();
 expect(s.length).toBeGreaterThanOrEqual(12);
 await page.getByRole('button',{name:'Generate password'}).click();expect(await o.inputValue()).not.toBe(s);
});
