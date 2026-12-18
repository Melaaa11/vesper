const test=require('node:test');
const assert=require('node:assert/strict');
const {compose,officeText,matrix,extract}=require('../Core/documents.cjs');
const {unzipSync,strFromU8}=require('../Vendor/extras/fflate.cjs');
test('real Office archives roundtrip Unicode text, symbols and numeric columns',async()=>{
  for(const type of ['docx','xlsx','pptx']){
    const b=await compose(type,'Список & дела','Покупки;Стоимость\nГранат & <чай>;14.25\nМолоко;68');
    const text=officeText(b,type);
    assert.ok(text.includes('Гранат & <чай>')&&text.includes('14.25'));
    assert.equal(b.toString('utf8',0,2),'PK');
  }
});
test('tables keep quoted separators, zero prefixes and potentially active formulas as text',async()=>{
  const text='Число;Заметка\n006;"=SUM(10;20)"\n13;Проверка';
  assert.equal(matrix(text)[1][1],'=SUM(10;20)');
  const b=await compose('xlsx','Тест',text);
  const xml=strFromU8(unzipSync(b)['xl/worksheets/sheet1.xml']);
  assert.ok(!xml.includes('<f>'));
  assert.ok(officeText(b,'xlsx').includes('006\t=SUM(10;20)'));
});
test('excerpts include relevant passages and explicitly mark omissions',()=>{
  const note='Глава\n'+'...'.repeat(10000)+'Проверяется хвост кометы Персеиды'+'...'.repeat(8000);
  const result=extract(note,'Где хвост кометы?');
  assert.match(result,/Глава/);assert.match(result,/Персеиды/);
  assert.match(result,/Пропуски/);assert.ok(result.length<=6700);
});
